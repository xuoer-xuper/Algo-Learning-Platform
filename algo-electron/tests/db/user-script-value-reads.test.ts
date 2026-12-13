import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import {
  findUserScriptValueRow,
  listUserScriptValueRows,
  type UserScriptValueDatabaseRow,
} from '../../electron/db/repositories/userScript/value-reads'
import {
  getUserScriptValue,
  listUserScriptValues,
  type UserScriptValue,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScriptValues } from '../../src/main/db/schema'
import {
  createUserScriptValueReadsOracle,
  oldFindUserScriptValueRow,
  oldListUserScriptValueRows,
} from './user-script-value-reads-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const rawKeys = ['id', 'script_id', 'value_key', 'value_json', 'created_at', 'updated_at']
const mappedKeys = ['id', 'script_id', 'value_key', 'created_at', 'updated_at', 'value']
type Lookup = { kind: 'get'; scriptId: unknown; key: unknown } | { kind: 'list'; scriptId: unknown }
type Fault = { stage: 'prepare' | 'execute' | 'parse'; error: unknown }
let db: Database.Database
let current: Database.Database
let trace: string[]
let events: unknown[]
let off: () => void
const handles: Database.Database[] = []
const directories: string[] = []

beforeEach(() => {
  db = new Database(':memory:')
  db.exec(baseline)
  current = db
  trace = []
  events = []
  vi.spyOn(connection, 'getDb').mockImplementation(() => {
    trace.push('getDb')
    return current
  })
  vi.spyOn(Date, 'now').mockImplementation(() => {
    throw new Error('Unexpected value-read clock')
  })
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
    throw new Error('Unexpected value-read UUID')
  })
  off = subscribeDataChanges((event) => events.push(event))
})

afterEach(() => {
  off()
  expect(events).toEqual([])
  expect(Date.now).not.toHaveBeenCalled()
  expect(crypto.randomUUID).not.toHaveBeenCalled()
  vi.restoreAllMocks()
  for (const handle of new Set([db, current, ...handles.splice(0)])) if (handle.open) handle.close()
  for (const directory of directories.splice(0)) fs.rmSync(directory, { recursive: true })
})

function seedParent(handle = db, id = 'script', deletedAt: number | null = null) {
  handle
    .prepare(
      `INSERT INTO user_scripts
       (id,name,match_urls_json,code,created_at,updated_at,identity_name,deleted_at)
       VALUES (?,?,'[]','synthetic',0,1,?,?)`,
    )
    .run(id, id, id, deletedAt)
}

function seedValue(overrides: Record<string, unknown> = {}, handle = db) {
  const row: Record<string, unknown> = {
    id: 'value',
    script_id: 'script',
    value_key: 'key',
    value_json: '{"nested":[false,null,7]}',
    created_at: 0,
    updated_at: 1,
    ...overrides,
  }
  handle
    .prepare(`INSERT INTO user_script_values (${rawKeys.join(',')}) VALUES (?,?,?,?,?,?)`)
    .run(...rawKeys.map((key) => row[key]))
}

function snapshot(handle: Database.Database) {
  const tables = handle
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name",
    )
    .all()
  return {
    schema: handle.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    rows: tables.map(({ name }) =>
      handle.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}"`).all(),
    ),
    counters: handle.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    pragmas: ['foreign_keys', 'query_only', 'journal_mode', 'schema_version', 'user_version'].map(
      (key) => [key, handle.pragma(key)],
    ),
    inTransaction: handle.inTransaction,
  }
}

function outcome(
  read: () => unknown,
): { ok: true; value: unknown } | { ok: false; error: unknown } {
  try {
    return { ok: true, value: read() }
  } catch (error) {
    return { ok: false, error }
  }
}

function errorInfo(error: unknown) {
  return error instanceof Error
    ? {
        name: error.name,
        message: error.message,
        constructor: error.constructor.name,
        ...('code' in error ? { code: error.code } : {}),
      }
    : error
}

function observe(handle: Database.Database, read: () => unknown, fault?: Fault) {
  trace.length = 0
  const queries: string[] = []
  const bindings: unknown[][] = []
  const parsed: string[] = []
  const originalPrepare = handle.prepare.bind(handle)
  const originalParse = JSON.parse
  const prepare = vi.spyOn(handle, 'prepare').mockImplementation((query) => {
    trace.push('prepare')
    queries.push(query)
    if (fault?.stage === 'prepare') throw fault.error
    const statement = originalPrepare(query)
    for (const method of ['get', 'all'] as const) {
      const execute = statement[method].bind(statement)
      vi.spyOn(statement, method).mockImplementation((...args: unknown[]) => {
        trace.push(method)
        bindings.push(args)
        if (fault?.stage === 'execute') throw fault.error
        return execute(...args)
      })
    }
    vi.spyOn(statement, 'run').mockImplementation(() => {
      throw new Error('Unexpected value-read write')
    })
    return statement
  })
  const parse = vi.spyOn(JSON, 'parse').mockImplementation((value: string) => {
    trace.push('parse')
    parsed.push(value)
    if (fault?.stage === 'parse') throw fault.error
    return originalParse(value) as unknown
  })
  const guards = (
    ['exec', 'pragma', 'close', 'transaction', 'backup', 'defaultSafeIntegers'] as const
  ).map((method) =>
    vi.spyOn(handle, method).mockImplementation(() => {
      throw new Error(`Unexpected value-read ${method}`)
    }),
  )
  try {
    return { result: outcome(read), trace: [...trace], queries, bindings, parsed }
  } finally {
    prepare.mockRestore()
    parse.mockRestore()
    for (const guard of guards) guard.mockRestore()
  }
}

function read(lookup: Lookup, raw: boolean, candidate: boolean): unknown {
  const oracle = createUserScriptValueReadsOracle({ getDb: connection.getDb })
  if (lookup.kind === 'get') {
    return raw
      ? Reflect.apply(candidate ? findUserScriptValueRow : oldFindUserScriptValueRow, undefined, [
          current,
          lookup.scriptId,
          lookup.key,
        ])
      : Reflect.apply(candidate ? getUserScriptValue : oracle.getUserScriptValue, undefined, [
          lookup.scriptId,
          lookup.key,
        ])
  }
  return raw
    ? Reflect.apply(candidate ? listUserScriptValueRows : oldListUserScriptValueRows, undefined, [
        current,
        lookup.scriptId,
      ])
    : Reflect.apply(candidate ? listUserScriptValues : oracle.listUserScriptValues, undefined, [
        lookup.scriptId,
      ])
}

function parity(lookup: Lookup, raw = false, fault?: Fault) {
  const before = current.open ? snapshot(current) : undefined
  const observations = [false, true].map((candidate) => {
    const observed = observe(current, () => read(lookup, raw, candidate), fault)
    expect(observed.queries).toHaveLength(1)
    const expectedBindings =
      lookup.kind === 'get' ? [lookup.scriptId, lookup.key] : [lookup.scriptId]
    const executed = observed.trace.includes(lookup.kind === 'get' ? 'get' : 'all')
    expect(observed.bindings).toHaveLength(executed ? 1 : 0)
    for (const args of observed.bindings) {
      expect(args).toHaveLength(expectedBindings.length)
      args.forEach((value, index) => expect(Object.is(value, expectedBindings[index])).toBe(true))
    }
    if (fault) {
      assert.ok(!observed.result.ok)
      expect(observed.result.error).toBe(fault.error)
    }
    if (before !== undefined) expect(snapshot(current)).toEqual(before)
    return observed
  })
  const [old, next] = observations
  assert.ok(old && next)
  const predicate = lookup.kind === 'get' ? 'script_id = ? AND value_key = ?' : 'script_id = ?'
  const order = lookup.kind === 'list' ? ' ORDER BY value_key ASC' : ''
  expect(old.queries[0]?.replace(/\s+/g, ' ').trim()).toBe(
    `SELECT * FROM user_script_values WHERE ${predicate}${order}`,
  )
  const nextSql = next.queries[0]?.replaceAll('"user_script_values".', '').replaceAll('"', '')
  expect(nextSql).toBe(
    `select ${rawKeys.join(', ')} from user_script_values where ${
      lookup.kind === 'get' ? `(${predicate.toLowerCase()})` : predicate
    }${order.toLowerCase()}`,
  )
  expect(next.trace).toEqual(old.trace)
  expect(next.parsed).toEqual(old.parsed)
  expect(next.result.ok).toBe(old.result.ok)
  if (old.result.ok && next.result.ok) {
    assert.deepStrictEqual(next.result.value, old.result.value)
    const rows: unknown[] =
      lookup.kind === 'list' ? (next.result.value as unknown[]) : [next.result.value]
    for (const row of rows) {
      if (row === undefined || row === null) continue
      assert.ok(typeof row === 'object')
      expect(Reflect.ownKeys(row)).toEqual(raw ? rawKeys : mappedKeys)
      expect(Object.getPrototypeOf(row)).toBe(Object.prototype)
      expect(
        Object.values(Object.getOwnPropertyDescriptors(row)).every(
          (descriptor) => descriptor.enumerable && descriptor.configurable && descriptor.writable,
        ),
      ).toBe(true)
    }
  } else if (!old.result.ok && !next.result.ok) {
    expect(errorInfo(next.result.error)).toEqual(errorInfo(old.result.error))
  }
  return next
}

function both(scriptId = 'script', key = 'key') {
  for (const raw of [true, false]) {
    parity({ kind: 'get', scriptId, key }, raw)
    parity({ kind: 'list', scriptId }, raw)
  }
}

describe('frozen six-column value rows and JSON mapping', () => {
  it('keeps missing/empty results, nullable read types and no parse before a row exists', () => {
    both()
    expect(getUserScriptValue('script', 'key')).toBeNull()
    expect(listUserScriptValues('script')).toEqual([])
    const observed = parity({ kind: 'get', scriptId: 'script', key: 'key' })
    expect(observed.trace).toEqual(['getDb', 'prepare', 'get'])
    expectTypeOf<UserScriptValueDatabaseRow['id']>().toEqualTypeOf<string | null>()
    expectTypeOf<UserScriptValue['id']>().toEqualTypeOf<string | null>()
    expectTypeOf<UserScriptValue['created_at']>().toEqualTypeOf<number>()
    expectTypeOf<UserScriptValue['updated_at']>().toEqualTypeOf<number>()
    expectTypeOf<ReturnType<typeof getUserScriptValue>>().toEqualTypeOf<UserScriptValue | null>()
    expectTypeOf<ReturnType<typeof listUserScriptValues>>().toEqualTypeOf<UserScriptValue[]>()
  })

  it.each([
    { kind: 'object', json: '{"nested":[false,null,7]}', value: { nested: [false, null, 7] } },
    { kind: 'array', json: '[1,"two",null]', value: [1, 'two', null] },
    { kind: 'string', json: '"中文😀"', value: '中文😀' },
    { kind: 'number', json: '-0.25', value: -0.25 },
    { kind: 'boolean', json: 'false', value: false },
    { kind: 'null', json: 'null', value: null },
  ])('preserves complete raw/mapped rows for $kind JSON', ({ json, value }) => {
    seedParent()
    seedValue({ value_json: json })
    both()
    expect(getUserScriptValue('script', 'key')?.value).toEqual(value)
    const observed = parity({ kind: 'get', scriptId: 'script', key: 'key' })
    expect(observed.trace).toEqual(['getDb', 'prepare', 'get', 'parse'])
    expect(observed.parsed).toEqual([json])
  })

  it('retains nullable/empty child IDs, deleted parents, separate scripts and exact key ordering', () => {
    seedParent()
    seedParent(db, 'other', 0)
    for (const [index, key] of ['z', '中文😀', "' OR 1=1 --", 'A', 'a', 'é', 'e\u0301'].entries()) {
      seedValue({ id: index < 2 ? null : index === 2 ? '' : `v${index}`, value_key: key })
    }
    seedValue({ id: 'other-value', script_id: 'other', value_key: 'a', value_json: '42' })
    both('script', 'z')
    both('other', 'a')
    expect(listUserScriptValues('script').map((row) => row.value_key)).toEqual([
      "' OR 1=1 --",
      'A',
      'a',
      'e\u0301',
      'z',
      'é',
      '中文😀',
    ])
    expect(getUserScriptValue('script', 'z')?.id).toBeNull()
    expect(getUserScriptValue('script', "' OR 1=1 --")?.id).toBe('')
    expect(getUserScriptValue('other', 'a')?.value).toBe(42)
    expect(getUserScriptValue('script', ' a ')).toBeNull()
  })

  it.each([0, -1, 0.25, 8640000000000001])('preserves native numeric timestamps %s', (time) => {
    seedParent()
    seedValue({ created_at: time, updated_at: time })
    both()
    expect(getUserScriptValue('script', 'key')).toMatchObject({
      created_at: time,
      updated_at: time,
    })
  })

  it.each([
    { label: 'TEXT', value: 'diagnostic-time' },
    { label: 'BLOB', value: Buffer.from([0, 255]) },
    { label: 'bigint', value: 9223372036854775807n },
  ])('diagnostic storage only: raw $label times do not widen the number API', ({ value }) => {
    seedParent()
    seedValue({ created_at: value, updated_at: value })
    both()
    db.defaultSafeIntegers(true)
    both()
  })
})

describe('binding, failure order and read ownership', () => {
  it('keeps the original two/one binding slots even for diagnostic invalid inputs', () => {
    seedParent()
    seedValue()
    for (const value of [
      null,
      undefined,
      true,
      Buffer.from('script'),
      ['script'],
      { id: 'script' },
    ]) {
      parity({ kind: 'get', scriptId: value, key: 'key' })
      parity({ kind: 'get', scriptId: 'script', key: value })
      parity({ kind: 'list', scriptId: value })
    }
  })

  it.each(['prepare', 'execute', 'parse'] as const)(
    'preserves exact %s thrown objects and stops later work',
    (stage) => {
      seedParent()
      seedValue()
      const fault = { stage, error: { sentinel: stage } }
      for (const lookup of [
        { kind: 'get', scriptId: 'script', key: 'key' },
        { kind: 'list', scriptId: 'script' },
      ] satisfies Lookup[]) {
        const observed = parity(lookup, false, fault)
        expect(observed.trace).toEqual([
          'getDb',
          'prepare',
          ...(stage === 'prepare' ? [] : [lookup.kind === 'get' ? 'get' : 'all']),
          ...(stage === 'parse' ? ['parse'] : []),
        ])
      }
    },
  )

  it('preserves getDb failure identity before preparation', () => {
    const error = { stage: 'getDb' }
    vi.mocked(connection.getDb).mockImplementation(() => {
      trace.push('getDb')
      throw error
    })
    for (const candidate of [false, true]) {
      for (const lookup of [
        { kind: 'get', scriptId: 'script', key: 'key' },
        { kind: 'list', scriptId: 'script' },
      ] satisfies Lookup[]) {
        const observed = observe(db, () => read(lookup, false, candidate))
        expect(observed.result).toEqual({ ok: false, error })
        assert.ok(!observed.result.ok)
        expect(observed.result.error).toBe(error)
        expect(observed.trace).toEqual(['getDb'])
      }
    }
  })

  it('diagnostic malformed JSON preserves the first failure in returned order after all executes', () => {
    seedParent()
    expect(() => seedValue({ value_json: '@invalid' })).toThrow()
    db.pragma('ignore_check_constraints = ON')
    seedValue({ id: 'last', value_key: 'z', value_json: '@second' })
    seedValue({ id: 'first', value_key: 'a', value_json: '1' })
    seedValue({ id: 'middle', value_key: 'm', value_json: '@first' })
    db.pragma('ignore_check_constraints = OFF')
    parity({ kind: 'list', scriptId: 'script' }, true)
    const observed = parity({ kind: 'list', scriptId: 'script' })
    expect(observed.trace).toEqual(['getDb', 'prepare', 'all', 'parse', 'parse'])
    expect(observed.parsed).toEqual(['1', '@first'])
    assert.ok(!observed.result.ok)
    expect(observed.result.error).toBeInstanceOf(SyntaxError)
    parity({ kind: 'get', scriptId: 'script', key: 'm' })
    expect(getUserScriptValue('script', 'a')?.value).toBe(1)
  })

  it('reads query_only and the current transaction without committing or changing its state', () => {
    seedParent()
    seedValue()
    db.exec('BEGIN')
    db.prepare('UPDATE user_script_values SET value_json=?').run('17')
    both()
    expect(getUserScriptValue('script', 'key')?.value).toBe(17)
    expect(db.inTransaction).toBe(true)
    db.exec('ROLLBACK')
    expect(getUserScriptValue('script', 'key')?.value).toEqual({ nested: [false, null, 7] })
    db.pragma('query_only = ON')
    both()
  })

  it('uses only the supplied or current readonly/reopened/replaced handle and preserves closed-handle errors', () => {
    fs.mkdirSync(path.resolve('tmp'), { recursive: true })
    const directory = fs.mkdtempSync(path.resolve('tmp/a7h-value-focused-'))
    directories.push(directory)
    const file = path.join(directory, 'values.sqlite')
    const writer = new Database(file)
    handles.push(writer)
    writer.exec(baseline)
    seedParent(writer)
    seedValue({ value_json: '11' }, writer)
    writer.close()
    current = new Database(file, { readonly: true, fileMustExist: true })
    handles.push(current)
    both()
    expect(getUserScriptValue('script', 'key')?.value).toBe(11)
    current.close()
    parity({ kind: 'get', scriptId: 'script', key: 'key' })
    parity({ kind: 'list', scriptId: 'script' })
    current = new Database(file, { readonly: true, fileMustExist: true })
    handles.push(current)
    both()
    seedParent()
    seedValue({ value_json: '22' })
    current = db
    both()
    expect(getUserScriptValue('script', 'key')?.value).toBe(22)
  })
})

describe('finite causal controls and schema scope', () => {
  it('rejects Date decoding and nullable-ID/parent-active filtering with observable counterexamples', () => {
    seedParent(db, 'script', 0)
    seedValue({ id: null, created_at: 0.25, updated_at: 8640000000000001 })
    both()
    const decoded = createDrizzleClient(db)
      .select()
      .from(userScriptValues)
      .where(eq(userScriptValues.script_id, 'script'))
      .get()
    const actual = getUserScriptValue('script', 'key')
    assert.ok(decoded && actual)
    expect(decoded.created_at).toBeInstanceOf(Date)
    expect(decoded.created_at).not.toEqual(actual.created_at)
    expect(decoded.updated_at.getTime()).toBeNaN()
    expect(listUserScriptValues('script').filter((row) => row.id !== null)).not.toEqual([actual])
    const parentFiltered = db
      .prepare(
        `SELECT v.* FROM user_script_values v JOIN user_scripts s ON s.id=v.script_id
       WHERE v.script_id=? AND s.deleted_at IS NULL ORDER BY v.value_key ASC`,
      )
      .all('script')
    expect(parentFiltered).toEqual([])
    expect(listUserScriptValues('script')).toHaveLength(1)
  })

  it('detects missing ORDER BY even when the ordinary index would incidentally sort the rows', () => {
    seedParent()
    for (const key of ['b', 'c', 'a']) seedValue({ id: key, value_key: key })
    db.pragma('reverse_unordered_selects = ON')
    both('script', 'a')
    const unordered = db
      .prepare<[string], { value_key: string }>(
        'SELECT * FROM user_script_values WHERE script_id = ?',
      )
      .all('script')
      .map((row) => row.value_key)
    expect(unordered).not.toEqual(['a', 'b', 'c'])
    expect(listUserScriptValues('script').map((row) => row.value_key)).toEqual(['a', 'b', 'c'])
  })

  it('detects swallowed or early JSON failures through result and preparation order', () => {
    seedParent()
    seedValue()
    const error = { stage: 'parse-control' }
    const correct = observe(db, () => listUserScriptValues('script'), { stage: 'parse', error })
    const swallowed = observe(
      db,
      () => {
        try {
          return listUserScriptValues('script')
        } catch {
          return []
        }
      },
      { stage: 'parse', error },
    )
    const early = observe(
      db,
      () => {
        JSON.parse('null')
        return listUserScriptValues('script')
      },
      { stage: 'parse', error },
    )
    expect(correct.result).toEqual({ ok: false, error })
    expect(swallowed.result).toEqual({ ok: true, value: [] })
    expect(early.trace).toEqual(['parse'])
    expect(correct.trace).toEqual(['getDb', 'prepare', 'all', 'parse'])
    expect(early.trace).not.toEqual(correct.trace)
  })

  it('diagnostic added-column DDL remains outside the frozen six-column compatibility promise', () => {
    seedParent()
    seedValue()
    db.exec("ALTER TABLE user_script_values ADD COLUMN external_column TEXT DEFAULT 'extra'")
    const oracle = createUserScriptValueReadsOracle({ getDb: connection.getDb })
    const old = oracle.getUserScriptValue('script', 'key')
    const next = getUserScriptValue('script', 'key')
    assert.ok(old && next)
    expect(Reflect.get(old, 'external_column')).toBe('extra')
    expect(Reflect.has(next, 'external_column')).toBe(false)
    expect(next).not.toEqual(old)
  })
})
