import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { and, eq, getTableColumns, isNull, sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import * as detail from '../../electron/db/repositories/userScript/detail'
import * as mapper from '../../electron/db/repositories/userScript/rowMapper'
import {
  getScriptById,
  getScriptByIdentity,
  getLegacyScriptByIdentityName,
} from '../../electron/db/repositories/userScript/queries'
import type {
  UserScript,
  UserScriptRead,
  UserScriptReadRow,
  UserScriptRow,
} from '../../electron/db/repositories/userScript/types'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import {
  createUserScriptDetailOracle,
  oldFindUserScriptByIdRow,
  oldFindUserScriptByIdentityRow,
} from './user-script-detail-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const rawKeys = [
  'id',
  'name',
  'description',
  'version',
  'match_urls_json',
  'code',
  'enabled',
  'created_at',
  'updated_at',
  'file_path',
  'site_ids_json',
  'deleted_at',
  'namespace',
  'identity_name',
  'auto_update_enabled',
  'include_rules_json',
  'exclude_rules_json',
  'exclude_match_rules_json',
  'grant_json',
  'connect_json',
  'noframes',
  'run_at',
  'update_url',
  'download_url',
  'last_install_url',
  'antifeature_json',
  'icon_url',
] as const
const flagKeys = ['enabled', 'auto_update_enabled', 'noframes'] as const
const dtoKeys = [...rawKeys.filter((key) => !flagKeys.some((flag) => flag === key)), ...flagKeys]
const jsonKeys = [
  'match_urls_json',
  'site_ids_json',
  'include_rules_json',
  'exclude_rules_json',
  'exclude_match_rules_json',
  'grant_json',
  'connect_json',
  'antifeature_json',
] as const
type Lookup =
  | { kind: 'id'; id: unknown }
  | { kind: 'identity'; namespace: unknown; name: unknown }
  | { kind: 'legacy'; name: unknown }
type Fault = { stage: 'prepare' | 'get'; error: unknown }
let db: Database.Database
let currentDb: Database.Database
let trace: string[]
let events: unknown[]
let off: () => void
const extraHandles: Database.Database[] = []

beforeEach(() => {
  db = new Database(':memory:')
  db.exec(baseline)
  currentDb = db
  trace = []
  events = []
  vi.spyOn(connection, 'getDb').mockImplementation(() => {
    trace.push('getDb')
    return currentDb
  })
  vi.spyOn(Date, 'now').mockImplementation(() => {
    throw new Error('Unexpected read clock')
  })
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
    throw new Error('Unexpected read UUID')
  })
  off = subscribeDataChanges((event) => events.push(event))
})
afterEach(() => {
  off()
  vi.restoreAllMocks()
  for (const handle of new Set([db, currentDb, ...extraHandles.splice(0)]))
    if (handle.open) handle.close()
})

function seed(handle: Database.Database, overrides: Record<string, unknown> = {}) {
  const row: Record<string, unknown> = {
    id: 'script',
    name: 'Display',
    description: null,
    version: null,
    match_urls_json: '@unparsed',
    code: 'synthetic source',
    enabled: 1,
    created_at: 0,
    updated_at: 1,
    file_path: null,
    site_ids_json: null,
    deleted_at: null,
    namespace: 'namespace',
    identity_name: 'Identity',
    auto_update_enabled: 1,
    include_rules_json: '[]',
    exclude_rules_json: '[]',
    exclude_match_rules_json: '[]',
    grant_json: '[]',
    connect_json: '[]',
    noframes: 0,
    run_at: 'document-idle',
    update_url: null,
    download_url: null,
    last_install_url: null,
    antifeature_json: '[]',
    icon_url: null,
    ...overrides,
  }
  handle
    .prepare(
      `INSERT INTO user_scripts (${rawKeys.join(',')}) VALUES (${rawKeys.map(() => '?').join(',')})`,
    )
    .run(...rawKeys.map((key) => row[key]))
  return row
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
function errorInfo(error: unknown, damaged: boolean) {
  if (!(error instanceof Error)) return error
  return {
    name: error.name,
    constructor: error.constructor.name,
    ...('code' in error ? { code: error.code } : {}),
    ...(damaged ? {} : { message: error.message }),
  }
}

function observe(handle: Database.Database, read: () => unknown, fault?: Fault) {
  trace.length = 0
  const queries: string[] = []
  const args: unknown[][] = []
  const originalPrepare = handle.prepare.bind(handle)
  const prepare = vi.spyOn(handle, 'prepare').mockImplementation((query) => {
    trace.push('prepare')
    queries.push(query)
    if (fault?.stage === 'prepare') throw fault.error
    const statement = originalPrepare(query)
    const get = statement.get.bind(statement)
    vi.spyOn(statement, 'get').mockImplementation((...bindings: unknown[]) => {
      trace.push('get')
      args.push(bindings)
      if (fault?.stage === 'get') throw fault.error
      return get(...bindings)
    })
    return statement
  })
  const guards = (
    ['exec', 'pragma', 'close', 'transaction', 'backup', 'defaultSafeIntegers'] as const
  ).map((method) =>
    vi.spyOn(handle, method).mockImplementation(() => {
      throw new Error(`Unexpected read ${method}`)
    }),
  )
  const parse = vi.spyOn(JSON, 'parse').mockImplementation(() => {
    throw new Error('Unexpected JSON parse')
  })
  try {
    return { result: outcome(read), trace: [...trace], queries, args }
  } finally {
    prepare.mockRestore()
    parse.mockRestore()
    for (const guard of guards) guard.mockRestore()
  }
}

function argsFor(lookup: Lookup): unknown[] {
  return lookup.kind === 'id'
    ? [lookup.id]
    : lookup.kind === 'legacy' || lookup.namespace === null
      ? [lookup.name]
      : [lookup.namespace, lookup.name]
}
function rawRead(handle: Database.Database, lookup: Lookup, candidate: boolean): unknown {
  if (lookup.kind === 'id')
    return Reflect.apply(
      candidate ? detail.findUserScriptByIdRow : oldFindUserScriptByIdRow,
      undefined,
      [handle, lookup.id],
    )
  return Reflect.apply(
    candidate ? detail.findUserScriptByIdentityRow : oldFindUserScriptByIdentityRow,
    undefined,
    [handle, lookup.kind === 'legacy' ? null : lookup.namespace, lookup.name],
  )
}
function dtoRead(lookup: Lookup, candidate: boolean): unknown {
  const oracle = createUserScriptDetailOracle({ getDb: connection.getDb })
  if (lookup.kind === 'id')
    return Reflect.apply(candidate ? getScriptById : oracle.getScriptById, undefined, [lookup.id])
  if (lookup.kind === 'legacy')
    return Reflect.apply(
      candidate ? getLegacyScriptByIdentityName : oracle.getLegacyScriptByIdentityName,
      undefined,
      [lookup.name],
    )
  return Reflect.apply(candidate ? getScriptByIdentity : oracle.getScriptByIdentity, undefined, [
    lookup.namespace,
    lookup.name,
  ])
}

function parity(
  lookup: Lookup,
  kind: 'raw' | 'dto',
  handle = currentDb,
  fault?: Fault,
  damaged = false,
) {
  const before = handle.open ? snapshot(handle) : undefined
  const observations = [false, true].map((candidate) => {
    const observed = observe(
      handle,
      () => (kind === 'raw' ? rawRead(handle, lookup, candidate) : dtoRead(lookup, candidate)),
      fault,
    )
    expect(observed.queries).toHaveLength(1)
    expect(observed.args).toHaveLength(observed.trace.includes('get') ? 1 : 0)
    for (const bindings of observed.args) {
      const expected = argsFor(lookup)
      expect(bindings).toHaveLength(expected.length)
      bindings.forEach((value, index) => expect(Object.is(value, expected[index])).toBe(true))
    }
    if (fault) {
      assert.ok(!observed.result.ok)
      expect(observed.result.error).toBe(fault.error)
    }
    if (before !== undefined) expect(snapshot(handle)).toEqual(before)
    return observed
  })
  const [old, next] = observations
  assert.ok(old && next)
  const predicate =
    lookup.kind === 'id'
      ? 'id = ? AND deleted_at IS NULL'
      : lookup.kind === 'legacy' || lookup.namespace === null
        ? 'namespace IS NULL AND identity_name = ? AND deleted_at IS NULL'
        : 'namespace = ? AND identity_name = ? AND deleted_at IS NULL'
  expect(old.queries[0]?.replace(/\s+/g, ' ').trim()).toBe(
    `SELECT * FROM user_scripts WHERE ${predicate}`,
  )
  const projectedPredicate = predicate
    .toLowerCase()
    .replace(/\b(id|namespace|identity_name|deleted_at)\b/g, '"user_scripts"."$1"')
  expect(next.queries[0]).toBe(
    `select ${rawKeys.map((key) => `"${key}"`).join(', ')} from "user_scripts" where (${projectedPredicate})`,
  )
  expect(next.trace).toEqual(old.trace)
  expect(next.result.ok).toBe(old.result.ok)
  if (old.result.ok && next.result.ok) {
    assert.deepStrictEqual(next.result.value, old.result.value)
    if (next.result.value && typeof next.result.value === 'object') {
      assert.ok(old.result.value && typeof old.result.value === 'object')
      expect(Reflect.ownKeys(next.result.value)).toEqual(kind === 'raw' ? rawKeys : dtoKeys)
      expect(Object.getPrototypeOf(next.result.value)).toBe(Object.prototype)
      assert.deepStrictEqual(
        Object.getOwnPropertyDescriptors(next.result.value),
        Object.getOwnPropertyDescriptors(old.result.value),
      )
    }
  } else if (!old.result.ok && !next.result.ok)
    expect(errorInfo(next.result.error, damaged)).toEqual(errorInfo(old.result.error, damaged))
  expect(events).toEqual([])
  expect(Date.now).not.toHaveBeenCalled()
  expect(crypto.randomUUID).not.toHaveBeenCalled()
  return next
}
function both(lookup: Lookup) {
  parity(lookup, 'raw')
  return parity(lookup, 'dto')
}
function allPoints() {
  both({ kind: 'id', id: 'script' })
  both({ kind: 'identity', namespace: 'namespace', name: 'Identity' })
  both({ kind: 'identity', namespace: null, name: 'Identity' })
  both({ kind: 'legacy', name: 'Identity' })
}

describe('user script point rows and namespace contracts', () => {
  it('keeps missing results, separate legacy/canonical/local identities and stable display names', () => {
    allPoints()
    for (const [index, namespace] of [null, '', 'namespace', 'Namespace', 'local:copy'].entries()) {
      seed(db, { id: String(index), namespace, name: 'Edited display' })
      both({ kind: 'identity', namespace, name: 'Identity' })
      expect(getScriptByIdentity(namespace, 'Identity')?.id).toBe(String(index))
      expect(getScriptByIdentity(namespace, 'Edited display')).toBeNull()
    }
    both({ kind: 'legacy', name: 'Identity' })
    expect(getLegacyScriptByIdentityName('Identity')?.id).toBe('0')
    both({ kind: 'identity', namespace: undefined, name: 'Identity' })
    expect(Reflect.apply(getScriptByIdentity, undefined, [undefined, 'Identity'])).toBeNull()
  })

  it('keeps repeated null IDs with distinct active identities and never equates null by ID', () => {
    for (const namespace of [null, '', 'namespace']) {
      seed(db, { id: null, namespace })
      both({ kind: 'identity', namespace, name: 'Identity' })
      expect(getScriptByIdentity(namespace, 'Identity')?.id).toBeNull()
    }
    seed(db, { id: null, namespace: null, identity_name: 'Other' })
    both({ kind: 'legacy', name: 'Other' })
    both({ kind: 'id', id: null })
    both({ kind: 'id', id: undefined })
  })

  it.each([
    '',
    ' ',
    "quote'_%\\",
    "' OR 1=1 --",
    '中文😀',
    'with\0nul',
    'high\ud800',
    'low\udfff',
    'null',
  ])('preserves native stored ID and identity strings %#', (value) => {
    seed(db, { id: value, namespace: value, identity_name: value })
    both({ kind: 'id', id: value })
    both({ kind: 'identity', namespace: value, name: value })
    const raw = detail.findUserScriptByIdRow(db, value)
    expect(getScriptById(value)?.id).toBe(raw?.id)
    expect(getScriptById(` ${value} `)).toBeNull()
  })

  it.each([
    0,
    -1,
    0.25,
    Number.MAX_SAFE_INTEGER,
    8640000000000001,
    Number.MAX_VALUE,
    Infinity,
    -Infinity,
    '',
    'text-time',
    Buffer.from([0, 255]),
    9223372036854775807n,
  ])('preserves raw active created/updated times and excludes non-null deleted_at %#', (time) => {
    seed(db, { created_at: time, updated_at: time })
    allPoints()
    db.defaultSafeIntegers(true)
    allPoints()
    db.defaultSafeIntegers(false)
    db.prepare('UPDATE user_scripts SET deleted_at=?').run(time)
    allPoints()
    expect(getScriptById('script')).toBeNull()
    expect(getScriptByIdentity('namespace', 'Identity')).toBeNull()
  })

  it('retains indexed active identities despite tombstone duplicates', () => {
    for (const namespace of [null, 'namespace']) {
      seed(db, { id: `deleted-${namespace}`, namespace, deleted_at: 0 })
      seed(db, { id: `active-${namespace}`, namespace })
      seed(db, { id: `later-deleted-${namespace}`, namespace, deleted_at: -1 })
      both({ kind: 'identity', namespace, name: 'Identity' })
      expect(getScriptByIdentity(namespace, 'Identity')?.id).toBe(`active-${namespace}`)
      expect(() => seed(db, { id: `conflict-${namespace}`, namespace })).toThrow()
    }
  })

  it.each(jsonKeys)('returns JSON column %s as stored without parsing', (column) => {
    const samples =
      column === 'match_urls_json' || column === 'site_ids_json'
        ? ['', '@invalid', '{', 'null', '{}', 'true', '1', Buffer.from('blob'), 0]
        : ['[]', '["",1,false,null,{},["nested"],"same","same"]']
    for (const value of samples) {
      db.exec('DELETE FROM user_scripts')
      seed(db, { [column]: value })
      allPoints()
    }
  })

  it('maps only the three strict flags and retains every nullable metadata key', () => {
    seed(db, { enabled: 2, auto_update_enabled: 0, noframes: 1 })
    allPoints()
    expect(getScriptById('script')).toMatchObject({
      enabled: false,
      auto_update_enabled: false,
      noframes: true,
      version: null,
      description: null,
      file_path: null,
      site_ids_json: null,
      deleted_at: null,
      update_url: null,
      download_url: null,
      last_install_url: null,
      icon_url: null,
    })
    db.defaultSafeIntegers(true)
    allPoints()
    expect(getScriptById('script')).toMatchObject({
      enabled: false,
      auto_update_enabled: false,
      noframes: false,
    })
  })

  it('keeps inferred nullable raw/read types and direct string mapper overloads', () => {
    expectTypeOf<detail.UserScriptDetailDatabaseRow['id']>().toEqualTypeOf<string | null>()
    expectTypeOf<ReturnType<typeof getScriptById>>().toEqualTypeOf<UserScript | null>()
    expectTypeOf<ReturnType<typeof getScriptByIdentity>>().toEqualTypeOf<UserScriptRead | null>()
    expectTypeOf<
      ReturnType<typeof getLegacyScriptByIdentityName>
    >().toEqualTypeOf<UserScriptRead | null>()
    seed(db)
    const raw = detail.findUserScriptByIdRow(db, 'script')
    assert.ok(raw)
    const nullable: UserScriptReadRow = raw
    const string: UserScriptRow = { ...raw, id: 'script' }
    expectTypeOf(mapper.normalizeUserScriptRow(nullable)).toEqualTypeOf<UserScriptRead>()
    expectTypeOf(mapper.normalizeUserScriptRow(string)).toEqualTypeOf<UserScript>()
  })
})

describe('native binding, errors and ownership', () => {
  it('preserves raw diagnostic parameters and exact namespace branch/argument order', () => {
    seed(db)
    seed(db, { id: 'legacy', namespace: null })
    const values: unknown[] = [
      undefined,
      null,
      0,
      1.25,
      NaN,
      Infinity,
      -Infinity,
      1n,
      9223372036854775807n,
      -9223372036854775808n,
      9223372036854775808n,
      -9223372036854775809n,
      true,
      false,
      [],
      ['script'],
      ['script', 'extra'],
      [null],
      [undefined],
      [['script']],
      {},
      { id: 'script' },
      Buffer.from('script'),
      new Uint8Array(1),
      new ArrayBuffer(0),
      new Date(0),
      Symbol('script'),
      () => 'script',
    ]
    for (const value of values) {
      both({ kind: 'id', id: value })
      both({ kind: 'identity', namespace: null, name: value })
      both({ kind: 'identity', namespace: 'namespace', name: value })
      both({ kind: 'identity', namespace: value, name: 'Identity' })
      both({ kind: 'legacy', name: value })
    }
  })

  it.each(['prepare', 'get'] as const)('preserves %s error identity and failure order', (stage) => {
    seed(db)
    for (const lookup of [
      { kind: 'id', id: 'script' },
      { kind: 'identity', namespace: null, name: 'Identity' },
      { kind: 'identity', namespace: 'namespace', name: 'Identity' },
      { kind: 'legacy', name: 'Identity' },
    ] satisfies Lookup[]) {
      for (const kind of ['raw', 'dto'] as const)
        parity(lookup, kind, db, { stage, error: { stage } })
    }
  })

  it('keeps acquisition failure identity and impossible-null invariant before mapping', () => {
    seed(db)
    const row = detail.findUserScriptByIdRow(db, 'script')
    assert.ok(row)
    const normalize = vi.spyOn(mapper, 'normalizeUserScriptRow')
    const find = vi.spyOn(detail, 'findUserScriptByIdRow').mockReturnValue({ ...row, id: null })
    expect(() => getScriptById('script')).toThrowError(
      'User script detail equality query returned a null id',
    )
    expect(normalize).not.toHaveBeenCalled()
    find.mockRestore()
    const failure = { provider: 'failure' }
    vi.mocked(connection.getDb).mockImplementation(() => {
      throw failure
    })
    const prepare = vi.spyOn(db, 'prepare')
    for (const read of [
      () => getScriptById('script'),
      () => getScriptByIdentity(null, 'Identity'),
      () => getScriptByIdentity('', 'Identity'),
      () => getLegacyScriptByIdentityName('Identity'),
    ]) {
      expect(outcome(read)).toEqual({ ok: false, error: failure })
    }
    expect(prepare).not.toHaveBeenCalled()
    expect(events).toEqual([])
  })

  it('preserves query_only/readonly, savepoint visibility and rollback', () => {
    db.exec('BEGIN')
    seed(db)
    allPoints()
    db.exec('SAVEPOINT nested')
    seed(db, { id: null, namespace: null })
    allPoints()
    expect(getLegacyScriptByIdentityName('Identity')?.id).toBeNull()
    db.exec('ROLLBACK TO nested; RELEASE nested')
    allPoints()
    expect(getLegacyScriptByIdentityName('Identity')).toBeNull()
    db.exec('ROLLBACK')
    expect(getScriptById('script')).toBeNull()
    seed(db)
    db.pragma('query_only=ON')
    allPoints()
    const readonly = new Database(db.serialize(), { readonly: true })
    extraHandles.push(readonly)
    expect(() => readonly.exec('DELETE FROM user_scripts')).toThrow()
    currentDb = readonly
    allPoints()
  })

  it('uses explicit/current handle after close and replacement without caching', () => {
    seed(db)
    const other = new Database(':memory:')
    extraHandles.push(other)
    other.exec(baseline)
    seed(other, { name: 'Replacement' })
    parity({ kind: 'id', id: 'script' }, 'raw', other)
    db.close()
    allPoints()
    currentDb = other
    allPoints()
    expect(getScriptById('script')?.name).toBe('Replacement')
  })

  it.each(['table', 'id', 'namespace', 'identity_name', 'deleted_at'])(
    'retains common missing-%s preparation failure',
    (column) => {
      seed(db)
      db.exec(
        column === 'table'
          ? 'DROP TABLE user_scripts'
          : `ALTER TABLE user_scripts RENAME COLUMN ${column} TO missing_column`,
      )
      const lookups: Lookup[] =
        column === 'id'
          ? [{ kind: 'id', id: 'script' }]
          : column === 'namespace' || column === 'identity_name'
            ? [
                { kind: 'identity', namespace: null, name: 'Identity' },
                { kind: 'identity', namespace: 'namespace', name: 'Identity' },
              ]
            : [
                { kind: 'id', id: 'script' },
                { kind: 'identity', namespace: null, name: 'Identity' },
                { kind: 'identity', namespace: 'namespace', name: 'Identity' },
              ]
      for (const lookup of lookups) {
        const observed = parity(lookup, 'dto', db, undefined, true)
        expect(observed.trace).toEqual(['getDb', 'prepare'])
        assert.ok(!observed.result.ok)
        expect(observed.result.error).toMatchObject({ code: 'SQLITE_ERROR' })
      }
    },
  )

  it('discloses added-column shape and missing non-predicate column non-equivalence', () => {
    seed(db)
    db.exec('ALTER TABLE user_scripts ADD COLUMN external_extra TEXT')
    db.exec("UPDATE user_scripts SET external_extra='retained-by-old-rest'")
    const old = createUserScriptDetailOracle({ getDb: connection.getDb })
    expect(old.getScriptById('script')).toHaveProperty('external_extra', 'retained-by-old-rest')
    expect(getScriptById('script')).not.toHaveProperty('external_extra')
    db.exec('ALTER TABLE user_scripts RENAME COLUMN description TO external_description')
    expect(old.getScriptById('script')).toHaveProperty('external_description', null)
    const observed = observe(db, () => getScriptById('script'))
    expect(observed.trace).toEqual(['getDb', 'prepare'])
    assert.ok(!observed.result.ok)
    expect(observed.result.error).toMatchObject({ code: 'SQLITE_ERROR' })
  })
})

describe('realistic unsafe conversion controls', () => {
  it.each(['created_at', 'updated_at'] as const)(
    'rejects Date decoding for reachable %s',
    (column) => {
      seed(db)
      db.defaultSafeIntegers(true)
      allPoints()
      const columns = {
        ...getTableColumns(userScripts),
        created_at: sql`${userScripts.created_at}`,
        updated_at: sql`${userScripts.updated_at}`,
        deleted_at: sql`${userScripts.deleted_at}`,
        [column]: userScripts[column],
      }
      expect(() =>
        createDrizzleClient(db)
          .select(columns)
          .from(userScripts)
          .where(isNull(userScripts.deleted_at))
          .prepare()
          .get(),
      ).toThrow(TypeError)
    },
  )

  it('uses a controlled materialization seam only to test the unreachable third timestamp decoder', () => {
    seed(db)
    const stored = oldFindUserScriptByIdRow(db, 'script')
    assert.ok(stored)
    const nativePrepare = db.prepare.bind(db)
    const prepare = vi.spyOn(db, 'prepare').mockImplementation((query) => {
      const statement = nativePrepare(query)
      vi.spyOn(statement, 'get').mockReturnValue(
        rawKeys.map((key) => (key === 'deleted_at' ? 2n : stored[key])),
      )
      return statement
    })
    // This injected materialized row is not reachable under deleted_at IS NULL.
    expect(detail.findUserScriptByIdRow(db, 'script')?.deleted_at).toBe(2n)
    const columns = {
      ...getTableColumns(userScripts),
      created_at: sql`${userScripts.created_at}`,
      updated_at: sql`${userScripts.updated_at}`,
    }
    expect(() =>
      createDrizzleClient(db)
        .select(columns)
        .from(userScripts)
        .where(and(eq(userScripts.id, sql.placeholder('id')), isNull(userScripts.deleted_at)))
        .prepare()
        .get({ id: 'script' }),
    ).toThrow(TypeError)
    prepare.mockRestore()
    expect(getScriptById('script')?.deleted_at).toBeNull()
  })

  it('detects Boolean coercion, caller-ID substitution, extra ID binding and nullable identity suppression', () => {
    const id = 'high\ud800'
    seed(db, { id, noframes: 1 })
    seed(db, { id: null, namespace: null })
    db.defaultSafeIntegers(true)
    const row = getScriptById(id)
    const raw = detail.findUserScriptByIdRow(db, id)
    assert.ok(row && raw)
    expect(row.id).toBe(raw.id)
    expect(row.id).not.toBe(id)
    expect(row.enabled).toBe(false)
    expect(Boolean(raw.enabled)).toBe(true)
    const unsafe = observe(db, () =>
      createDrizzleClient(db)
        .select({ id: sql`${sql.placeholder('id')}` })
        .from(userScripts)
        .where(and(eq(userScripts.id, sql.placeholder('id')), isNull(userScripts.deleted_at)))
        .prepare()
        .get({ id }),
    )
    expect(unsafe.args).toEqual([[id, id]])
    const nullable = getLegacyScriptByIdentityName('Identity')
    assert.ok(nullable)
    expect(nullable.id).toBeNull()
    expect(nullable.id ? nullable : null).not.toEqual(nullable)
    expect(getScriptByIdentity('', 'Identity')).not.toEqual(nullable)
  })
})
