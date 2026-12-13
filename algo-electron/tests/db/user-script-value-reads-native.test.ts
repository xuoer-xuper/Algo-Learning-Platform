import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  findUserScriptValueRow,
  listUserScriptValueRows,
} from '../../electron/db/repositories/userScript/value-reads'
import {
  getUserScriptValue,
  listUserScriptValues,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScriptValues } from '../../src/main/db/schema'
import {
  createUserScriptValueReadsOracle,
  oldFindUserScriptValueRow,
  oldListUserScriptValueRows,
} from './user-script-value-reads-oracle'

const ROOT = path.resolve('tmp', 'user-script-value-reads-native')
const RAW_KEYS = ['id', 'script_id', 'value_key', 'value_json', 'created_at', 'updated_at'] as const
const DTO_KEYS = ['id', 'script_id', 'value_key', 'created_at', 'updated_at', 'value'] as const
type Row = Record<(typeof RAW_KEYS)[number], unknown>
type Lookup = { kind: 'get'; scriptId: unknown; key: unknown } | { kind: 'list'; scriptId: unknown }
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Fault = { stage: 'prepare' | 'get' | 'all' | 'parse'; error: unknown }
const handles: Database.Database[] = []
let run: string
let directory: string
let db: Database.Database

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}
function tracked(handle: Database.Database): Database.Database {
  handles.push(handle)
  return handle
}
function insert(overrides: Partial<Row> = {}, handle = db): void {
  const row: Row = {
    id: 'value',
    script_id: 'script',
    value_key: 'key',
    value_json: '{"answer":42}',
    created_at: 0,
    updated_at: 1,
    ...overrides,
  }
  handle
    .prepare(`INSERT INTO user_script_values (${RAW_KEYS.join(',')}) VALUES (?,?,?,?,?,?)`)
    .run(...RAW_KEYS.map((key) => row[key]))
}
function seedParents(handle = db): void {
  for (const [id, deleted] of [
    ['script', null],
    ['sibling', null],
    ['deleted', 0],
  ] as const) {
    handle
      .prepare(
        `INSERT INTO user_scripts (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at,deleted_at) VALUES (?,?,'value-native',?,'[]','',0,1,?)`,
      )
      .run(id, id, id, deleted)
  }
}
function outcome(read: () => unknown): Outcome {
  try {
    return { ok: true, value: read() }
  } catch (error) {
    return { ok: false, error }
  }
}
function errorInfo(error: unknown): unknown {
  return error instanceof Error
    ? { name: error.name, message: error.message, ...('code' in error ? { code: error.code } : {}) }
    : error
}
function snapshot(handle: Database.Database): unknown {
  return {
    schema: handle.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    values: handle.prepare('SELECT * FROM user_script_values ORDER BY rowid').all(),
    parents: handle.prepare('SELECT * FROM user_scripts ORDER BY rowid').all(),
    counters: handle.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    inTransaction: handle.inTransaction,
    pragmas: ['foreign_keys', 'query_only', 'schema_version', 'user_version'].map((key) =>
      handle.pragma(key),
    ),
  }
}
function observe(handle: Database.Database, read: () => unknown, fault?: Fault) {
  const trace: string[] = []
  const args: unknown[][] = []
  const queries: string[] = []
  const parsed: unknown[] = []
  const effects: unknown[] = []
  const originalPrepare = handle.prepare
  const originalParse = JSON.parse
  const originalNow = Date.now
  const descriptors = new Map<string, PropertyDescriptor | undefined>()
  const off = subscribeDataChanges((event) => effects.push(event))
  for (const method of [
    'exec',
    'pragma',
    'transaction',
    'close',
    'backup',
    'defaultSafeIntegers',
  ]) {
    descriptors.set(method, Object.getOwnPropertyDescriptor(handle, method))
    Object.defineProperty(handle, method, {
      configurable: true,
      writable: true,
      value() {
        effects.push(method)
        throw new Error(`Unexpected read effect: ${method}`)
      },
    })
  }
  handle.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, values: unknown[]) {
      trace.push('prepare')
      assert.equal(typeof values[0], 'string')
      queries.push(String(values[0]))
      assert.match(String(values[0]), /^\s*select /i)
      if (fault?.stage === 'prepare') throw fault.error
      const statement: Database.Statement = Reflect.apply(target, receiver, values)
      const observeExecute = <T extends typeof statement.get | typeof statement.all>(
        method: 'get' | 'all',
        execute: T,
      ): T =>
        new Proxy(execute, {
          apply(execute, executionReceiver, bindings: unknown[]) {
            trace.push(method)
            args.push(bindings)
            if (fault?.stage === method) throw fault.error
            return Reflect.apply(execute, executionReceiver, bindings)
          },
        })
      statement.get = observeExecute('get', statement.get)
      statement.all = observeExecute('all', statement.all)
      return statement
    },
  })
  JSON.parse = new Proxy(originalParse, {
    apply(target, receiver, values: unknown[]) {
      trace.push('parse')
      parsed.push(values[0])
      if (fault?.stage === 'parse') throw fault.error
      return Reflect.apply(target, receiver, values)
    },
  })
  Date.now = () => {
    effects.push('clock')
    throw new Error('Unexpected read clock')
  }
  let result: Outcome
  try {
    result = outcome(read)
  } finally {
    handle.prepare = originalPrepare
    JSON.parse = originalParse
    Date.now = originalNow
    for (const [method, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(handle, method, descriptor)
      else Reflect.deleteProperty(handle, method)
    }
    off()
  }
  assert.deepEqual(effects, [])
  return { result, trace, args, queries, parsed }
}
function rawRead(handle: Database.Database, lookup: Lookup, candidate: boolean): unknown {
  return lookup.kind === 'get'
    ? Reflect.apply(candidate ? findUserScriptValueRow : oldFindUserScriptValueRow, undefined, [
        handle,
        lookup.scriptId,
        lookup.key,
      ])
    : Reflect.apply(candidate ? listUserScriptValueRows : oldListUserScriptValueRows, undefined, [
        handle,
        lookup.scriptId,
      ])
}
function dtoRead(lookup: Lookup, candidate: boolean): unknown {
  const old = createUserScriptValueReadsOracle({ getDb })
  return lookup.kind === 'get'
    ? Reflect.apply(candidate ? getUserScriptValue : old.getUserScriptValue, undefined, [
        lookup.scriptId,
        lookup.key,
      ])
    : Reflect.apply(candidate ? listUserScriptValues : old.listUserScriptValues, undefined, [
        lookup.scriptId,
      ])
}
function compare(lookup: Lookup, kind: 'raw' | 'dto', handle = db, fault?: Fault) {
  const beforeRead = handle.open ? snapshot(handle) : undefined
  const old = observe(
    handle,
    () => (kind === 'raw' ? rawRead(handle, lookup, false) : dtoRead(lookup, false)),
    fault,
  )
  const actual = observe(
    handle,
    () => (kind === 'raw' ? rawRead(handle, lookup, true) : dtoRead(lookup, true)),
    fault,
  )
  assert.equal(actual.result.ok, old.result.ok)
  assert.deepEqual(actual.trace, old.trace)
  assert.deepEqual(actual.parsed, old.parsed)
  for (const observation of [old, actual]) {
    assert.equal(observation.queries.length, 1)
    const expected = lookup.kind === 'get' ? [lookup.scriptId, lookup.key] : [lookup.scriptId]
    assert.equal(
      observation.args.length,
      observation.trace.includes(lookup.kind === 'get' ? 'get' : 'all') ? 1 : 0,
    )
    for (const bindings of observation.args) {
      assert.equal(bindings.length, expected.length)
      bindings.forEach((value, index) => assert.equal(Object.is(value, expected[index]), true))
    }
    if (fault) {
      assert.ok(!observation.result.ok)
      assert.equal(observation.result.error, fault.error)
    }
  }
  assert.doesNotMatch(actual.queries[0], /\blimit\b/i)
  if (lookup.kind === 'list') assert.match(actual.queries[0], /order by.+value_key.+asc/is)
  if (actual.result.ok && old.result.ok) {
    assert.deepEqual(actual.result.value, old.result.value)
    const rows = Array.isArray(actual.result.value) ? actual.result.value : [actual.result.value]
    for (const row of rows)
      if (row !== undefined && row !== null) {
        assert.deepEqual(Reflect.ownKeys(row), kind === 'raw' ? RAW_KEYS : DTO_KEYS)
        assert.equal(Object.getPrototypeOf(row), Object.prototype)
      }
  } else if (!actual.result.ok && !old.result.ok)
    assert.deepEqual(errorInfo(actual.result.error), errorInfo(old.result.error))
  if (beforeRead !== undefined) assert.deepEqual(snapshot(handle), beforeRead)
  return actual
}
function both(lookup: Lookup): void {
  compare(lookup, 'raw')
  compare(lookup, 'dto')
}

before(() => {
  assert.ok(process.versions.electron, 'Requires actual project Electron RUN_AS_NODE')
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(path.basename(process.cwd()), 'algo-electron')
  noLinks(ROOT)
  fs.mkdirSync(ROOT, { recursive: true })
  run = fs.mkdtempSync(path.join(ROOT, 'run-'))
  noLinks(run)
  assert.equal(path.dirname(fs.realpathSync.native(run)), fs.realpathSync.native(ROOT))
})
beforeEach(() => {
  directory = fs.mkdtempSync(path.join(run, 'case-'))
  db = tracked(initDbAtPath(path.join(directory, 'service.sqlite')))
  seedParents()
})
afterEach(() => {
  closeDb()
  for (const handle of handles) if (handle.open) handle.close()
  assert.ok(handles.every((handle) => !handle.open))
})
after(() => {
  console.log(
    JSON.stringify({
      evidence: run,
      electron: process.versions.electron,
      node: process.versions.node,
      modules: process.versions.modules,
      handles: handles.length,
      closed: handles.filter((handle) => !handle.open).length,
    }),
  )
})

test('native complete raw/mapped six-column rows, missing/multiple scripts, JSON values and key order', () => {
  both({ kind: 'get', scriptId: 'script', key: 'missing' })
  both({ kind: 'list', scriptId: 'script' })
  const cases = [
    ['z-object', '{"nested":[1,false,null]}'],
    ['a-null', 'null'],
    ['y-string', '"中文😀"'],
    ['b-bool', 'false'],
    ['c-number', '-1.25'],
    ['x-array', '[1,"x"]'],
  ] as const
  for (const [key, value] of cases) insert({ id: key, value_key: key, value_json: value })
  insert({ id: 'sibling-value', script_id: 'sibling', value_key: 'a-null', value_json: '17' })
  for (const scriptId of ['script', 'sibling', 'absent']) {
    both({ kind: 'list', scriptId })
    for (const [key] of cases) both({ kind: 'get', scriptId, key })
  }
  assert.deepEqual(
    listUserScriptValues('script').map((row) => row.value_key),
    ['a-null', 'b-bool', 'c-number', 'x-array', 'y-string', 'z-object'],
  )
  assert.equal(getUserScriptValue('missing', 'a-null'), null)
})

test('native NULL and empty child IDs, deleted parents and literal/Unicode keys remain readable', () => {
  insert({ id: null, value_key: 'nullable' })
  insert({ id: '', value_key: 'empty-id' })
  insert({ id: 'deleted-value', script_id: 'deleted', value_key: 'tombstone' })
  for (const [index, key] of [
    ' ',
    "' OR 1=1 --",
    "quote'_%\\",
    '中文😀',
    'with\0nul',
    'high\ud800',
  ].entries())
    insert({ id: `literal-${index}`, value_key: key })
  for (const row of oldListUserScriptValueRows(db, 'script'))
    both({ kind: 'get', scriptId: 'script', key: row.value_key })
  both({ kind: 'get', scriptId: 'script', key: '' })
  both({ kind: 'list', scriptId: 'script' })
  both({ kind: 'get', scriptId: 'deleted', key: 'tombstone' })
  both({ kind: 'list', scriptId: 'deleted' })
  assert.equal(getUserScriptValue('script', 'nullable')?.id, null)
  assert.equal(getUserScriptValue('script', 'empty-id')?.id, '')
  assert.equal(listUserScriptValues('deleted').length, 1)
})

test('native timestamp numbers retain zero, negative, fractional and out-of-Date-range values', () => {
  for (const [index, time] of [0, -1, 0.25, 8640000000000001, Number.MAX_SAFE_INTEGER].entries()) {
    const key = `time-${index}`
    insert({ id: key, value_key: key, created_at: time, updated_at: -time })
    both({ kind: 'get', scriptId: 'script', key })
    assert.equal(getUserScriptValue('script', key)?.created_at, time)
    assert.equal(getUserScriptValue('script', key)?.updated_at, -time || 0)
  }
  both({ kind: 'list', scriptId: 'script' })
})

test('diagnostic native TEXT/BLOB/bigint timestamp storage preserves raw driver results', () => {
  for (const [index, time] of [
    'text-time',
    Buffer.from([0, 255]),
    9223372036854775807n,
  ].entries()) {
    const key = `diagnostic-${index}`
    insert({ id: key, value_key: key, created_at: time, updated_at: time })
    both({ kind: 'get', scriptId: 'script', key })
  }
  both({ kind: 'list', scriptId: 'script' })
  db.defaultSafeIntegers(true)
  try {
    both({ kind: 'list', scriptId: 'script' })
    both({ kind: 'get', scriptId: 'script', key: 'diagnostic-2' })
  } finally {
    db.defaultSafeIntegers(false)
  }
})

test('native exact two/one raw bindings and prepare/execution/parse sentinel identity', () => {
  insert()
  for (const value of [
    undefined,
    null,
    1,
    0.25,
    true,
    ['script'],
    Buffer.from('script'),
    { unexpected: true },
    Symbol('key'),
  ]) {
    both({ kind: 'get', scriptId: value, key: 'key' })
    both({ kind: 'get', scriptId: 'script', key: value })
    both({ kind: 'list', scriptId: value })
  }
  for (const lookup of [
    { kind: 'get', scriptId: 'script', key: 'key' },
    { kind: 'list', scriptId: 'script' },
  ] satisfies Lookup[]) {
    for (const kind of ['raw', 'dto'] as const)
      for (const stage of ['prepare', lookup.kind === 'get' ? 'get' : 'all'] as const)
        compare(lookup, kind, db, { stage, error: { sentinel: stage } })
    compare(lookup, 'dto', db, { stage: 'parse', error: { sentinel: 'parse' } })
  }
})

test('diagnostic malformed JSON maps in sorted order and stops at the first parse failure', () => {
  assert.throws(() => insert({ value_json: '{' }))
  insert({ id: 'valid', value_key: 'a-valid', value_json: '0' })
  db.pragma('ignore_check_constraints=ON')
  try {
    insert({ id: 'second', value_key: 'c-invalid', value_json: '[' })
    insert({ id: 'first', value_key: 'b-invalid', value_json: '{' })
  } finally {
    db.pragma('ignore_check_constraints=OFF')
  }
  compare({ kind: 'list', scriptId: 'script' }, 'raw')
  const observed = compare({ kind: 'list', scriptId: 'script' }, 'dto')
  assert.deepEqual(observed.trace, ['prepare', 'all', 'parse', 'parse'])
  assert.deepEqual(observed.parsed, ['0', '{'])
  assert.ok(!observed.result.ok)
  assert.ok(observed.result.error instanceof SyntaxError)
  compare({ kind: 'get', scriptId: 'script', key: 'c-invalid' }, 'dto')
  const missing = compare({ kind: 'get', scriptId: 'missing', key: 'b-invalid' }, 'dto')
  assert.deepEqual(missing.trace, ['prepare', 'get'])
  assert.equal(db.pragma('ignore_check_constraints', { simple: true }), 0)
})

test('native current transaction/savepoint visibility, query_only and readonly reads have no effects', () => {
  db.exec('BEGIN')
  try {
    insert()
    both({ kind: 'get', scriptId: 'script', key: 'key' })
    both({ kind: 'list', scriptId: 'script' })
    db.exec('SAVEPOINT nested')
    insert({ id: null, value_key: 'nested' })
    both({ kind: 'list', scriptId: 'script' })
    assert.equal(getUserScriptValue('script', 'nested')?.id, null)
    db.exec('ROLLBACK TO nested; RELEASE nested')
    assert.equal(getUserScriptValue('script', 'nested'), null)
  } finally {
    db.exec('ROLLBACK')
  }
  assert.deepEqual(listUserScriptValues('script'), [])
  insert()
  db.pragma('query_only=ON')
  try {
    both({ kind: 'get', scriptId: 'script', key: 'key' })
    both({ kind: 'list', scriptId: 'script' })
  } finally {
    db.pragma('query_only=OFF')
  }
  const filename = path.join(directory, 'readonly.sqlite')
  fs.writeFileSync(filename, db.serialize(), { flag: 'wx' })
  const readonly = tracked(new Database(filename, { readonly: true }))
  try {
    assert.throws(() => readonly.exec('DELETE FROM user_script_values'))
    compare({ kind: 'get', scriptId: 'script', key: 'key' }, 'raw', readonly)
    compare({ kind: 'list', scriptId: 'script' }, 'raw', readonly)
  } finally {
    readonly.close()
  }
})

test('native closed/reopened/replaced connections are resolved afresh without a cached handle', () => {
  insert()
  const filename = path.join(directory, 'service.sqlite')
  const previous = db
  closeDb()
  compare({ kind: 'get', scriptId: 'script', key: 'key' }, 'raw', previous)
  compare({ kind: 'list', scriptId: 'script' }, 'raw', previous)
  const old = createUserScriptValueReadsOracle({ getDb })
  assert.deepEqual(
    outcome(() => listUserScriptValues('script')),
    outcome(() => old.listUserScriptValues('script')),
  )
  db = tracked(initDbAtPath(filename))
  assert.notEqual(db, previous)
  both({ kind: 'get', scriptId: 'script', key: 'key' })
  closeDb()
  db = tracked(initDbAtPath(path.join(directory, 'replacement.sqlite')))
  seedParents()
  insert({ value_json: '99' })
  both({ kind: 'get', scriptId: 'script', key: 'key' })
  assert.equal(getUserScriptValue('script', 'key')?.value, 99)
  assert.equal(previous.open, false)
})

test('frozen-six-column qualification honestly exposes externally added column divergence', () => {
  insert()
  db.exec(
    "ALTER TABLE user_script_values ADD COLUMN external_extra TEXT DEFAULT 'old-spread-keeps-this'",
  )
  const old = createUserScriptValueReadsOracle({ getDb })
  for (const row of [
    oldFindUserScriptValueRow(db, 'script', 'key'),
    ...oldListUserScriptValueRows(db, 'script'),
    old.getUserScriptValue('script', 'key'),
    ...old.listUserScriptValues('script'),
  ]) {
    assert.ok(row)
    assert.equal(Reflect.get(row, 'external_extra'), 'old-spread-keeps-this')
  }
  for (const row of [
    findUserScriptValueRow(db, 'script', 'key'),
    ...listUserScriptValueRows(db, 'script'),
    getUserScriptValue('script', 'key'),
    ...listUserScriptValues('script'),
  ]) {
    assert.ok(row)
    assert.equal(Object.hasOwn(row, 'external_extra'), false)
  }
})

test('causal controls detect Date decoding, NULL-ID/parent filters and removed ordering', () => {
  insert({ id: null, value_key: 'a-null', created_at: 0.25 })
  insert({ id: 'z', value_key: 'z-last' })
  insert({ id: 'deleted-value', script_id: 'deleted' })
  const correct = listUserScriptValueRows(db, 'script')
  const decoded = createDrizzleClient(db)
    .select()
    .from(userScriptValues)
    .where(eq(userScriptValues.script_id, 'script'))
    .all()
  assert.notDeepEqual(decoded, correct)
  assert.ok(decoded[0].created_at instanceof Date)
  assert.notDeepEqual(
    correct.filter((row) => row.id !== null),
    correct,
  )
  const activeOnly = db
    .prepare(
      'SELECT v.* FROM user_script_values v JOIN user_scripts s ON s.id=v.script_id WHERE v.script_id=? AND s.deleted_at IS NULL',
    )
    .all('deleted')
  assert.notDeepEqual(activeOnly, listUserScriptValueRows(db, 'deleted'))
  db.pragma('reverse_unordered_selects=ON')
  try {
    const unordered = db.prepare('SELECT * FROM user_script_values WHERE script_id=?').all('script')
    assert.notDeepEqual(unordered, oldListUserScriptValueRows(db, 'script'))
    both({ kind: 'list', scriptId: 'script' })
  } finally {
    db.pragma('reverse_unordered_selects=OFF')
  }
})
