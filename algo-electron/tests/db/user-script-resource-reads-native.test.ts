import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  listUserScriptResourceRows,
  listUserScriptResourceRowsByKind,
} from '../../electron/db/repositories/userScript/resource-reads'
import { listUserScriptResources } from '../../electron/db/repositories/userScriptRuntimeRepository'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScriptResources } from '../../src/main/db/schema'
import {
  createUserScriptResourceReadsOracle,
  oldListUserScriptResourceRows,
  oldListUserScriptResourceRowsByKind,
} from './user-script-resource-reads-oracle'

const ROOT = path.resolve('tmp', 'user-script-resource-reads-native')
// Independently frozen physical order from the accepted A7j thirteen-column table.
const KEYS = [
  'id',
  'script_id',
  'resource_kind',
  'resource_key',
  'declaration_order',
  'source_url',
  'content_blob',
  'content_encoding',
  'content_type',
  'integrity',
  'fetched_at',
  'created_at',
  'updated_at',
] as const
type Row = Record<(typeof KEYS)[number], unknown>
type Lookup = { scriptId: unknown; kind?: unknown }
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Fault = { stage: 'prepare' | 'all'; error: unknown }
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
    id: 'resource',
    script_id: 'script',
    resource_kind: 'require',
    resource_key: 'require-0',
    declaration_order: 0,
    source_url: 'https://synthetic.invalid/dependency.js',
    content_blob: Buffer.from('globalThis.synthetic = true'),
    content_encoding: 'utf8',
    content_type: 'text/javascript',
    integrity: null,
    fetched_at: 0,
    created_at: 0,
    updated_at: 1,
    ...overrides,
  }
  handle
    .prepare(
      `INSERT INTO user_script_resources (${KEYS.join(',')}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(...KEYS.map((key) => row[key]))
}
function seedParents(handle = db): void {
  for (const [id, deleted] of [
    ['script', null],
    ['sibling', null],
    ['deleted', 0],
    [' script ', null],
    ["' OR 1=1 --", null],
    ['中文😀', null],
  ] as const)
    handle
      .prepare(
        `INSERT INTO user_scripts
        (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at,deleted_at)
        VALUES (?,?,'resource-native',?,'[]','',0,1,?)`,
      )
      .run(id, id, id, deleted)
}
function attempt(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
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
    resources: handle.prepare('SELECT * FROM user_script_resources ORDER BY rowid').all(),
    parents: handle.prepare('SELECT * FROM user_scripts ORDER BY rowid').all(),
    values: handle.prepare('SELECT * FROM user_script_values ORDER BY rowid').all(),
    schema: handle.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    counters: handle.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    transaction: handle.inTransaction,
    pragmas: ['foreign_keys', 'query_only', 'schema_version', 'user_version'].map((key) =>
      handle.pragma(key),
    ),
  }
}
function observe(handle: Database.Database, operation: () => unknown, fault?: Fault) {
  const trace: string[] = []
  const queries: string[] = []
  const bindings: unknown[][] = []
  const nativeRows: unknown[] = []
  const effects: unknown[] = []
  const originalPrepare = handle.prepare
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
        throw new Error(`Unexpected resource read effect: ${method}`)
      },
    })
  }
  handle.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, values: unknown[]) {
      trace.push('prepare')
      queries.push(String(values[0]))
      assert.match(String(values[0]), /^\s*select /i)
      if (fault?.stage === 'prepare') throw fault.error
      const statement: Database.Statement = Reflect.apply(target, receiver, values)
      statement.raw = new Proxy(statement.raw, {
        apply(raw, rawReceiver, rawArgs: unknown[]) {
          trace.push('raw')
          return Reflect.apply(raw, rawReceiver, rawArgs)
        },
      })
      statement.all = new Proxy(statement.all, {
        apply(all, allReceiver, args: unknown[]) {
          trace.push('all')
          bindings.push(args)
          if (fault?.stage === 'all') throw fault.error
          const result: unknown = Reflect.apply(all, allReceiver, args)
          assert.ok(Array.isArray(result))
          nativeRows.push(...result)
          return result
        },
      })
      return statement
    },
  })
  Date.now = () => {
    effects.push('clock')
    throw new Error('Unexpected resource read clock')
  }
  let result: Outcome
  try {
    result = attempt(operation)
  } finally {
    handle.prepare = originalPrepare
    Date.now = originalNow
    for (const [method, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(handle, method, descriptor)
      else Reflect.deleteProperty(handle, method)
    }
    off()
  }
  assert.deepEqual(effects, [])
  return { result, trace, queries, bindings, nativeRows }
}
function rawRead(handle: Database.Database, lookup: Lookup, candidate: boolean): unknown {
  return lookup.kind
    ? Reflect.apply(
        candidate ? listUserScriptResourceRowsByKind : oldListUserScriptResourceRowsByKind,
        undefined,
        [handle, lookup.scriptId, lookup.kind],
      )
    : Reflect.apply(
        candidate ? listUserScriptResourceRows : oldListUserScriptResourceRows,
        undefined,
        [handle, lookup.scriptId],
      )
}
function wrapperRead(lookup: Lookup, candidate: boolean): unknown {
  const old = createUserScriptResourceReadsOracle({ getDb })
  return Reflect.apply(
    candidate ? listUserScriptResources : old.listUserScriptResources,
    undefined,
    [lookup.scriptId, lookup.kind],
  )
}
function compare(lookup: Lookup, kind: 'raw' | 'wrapper', handle = db, fault?: Fault) {
  const previous = handle.open ? snapshot(handle) : undefined
  const observations = [false, true].map((candidate) =>
    observe(
      handle,
      () => (kind === 'raw' ? rawRead(handle, lookup, candidate) : wrapperRead(lookup, candidate)),
      fault,
    ),
  )
  const [old, actual] = observations
  assert.equal(actual.result.ok, old.result.ok)
  assert.deepEqual(
    actual.trace.filter((stage) => stage !== 'raw'),
    old.trace,
  )
  assert.equal(
    actual.trace.filter((stage) => stage === 'raw').length,
    old.trace.includes('all') ? 1 : 0,
  )
  for (const observed of observations) {
    assert.equal(observed.queries.length, 1)
    const expected = lookup.kind ? [lookup.scriptId, lookup.kind] : [lookup.scriptId]
    assert.equal(observed.bindings.length, observed.trace.includes('all') ? 1 : 0)
    for (const args of observed.bindings) {
      assert.equal(args.length, expected.length)
      args.forEach((value, index) => assert.ok(Object.is(value, expected[index])))
    }
    if (fault) {
      assert.ok(!observed.result.ok)
      assert.equal(observed.result.error, fault.error)
    }
  }
  const query = actual.queries[0].replaceAll('"', '').replaceAll('user_script_resources.', '')
  assert.doesNotMatch(query, /\b(limit|join|returning)\b/i)
  assert.match(
    query,
    lookup.kind
      ? /order by declaration_order asc, id asc$/i
      : /order by resource_kind asc, declaration_order asc, id asc$/i,
  )
  if (actual.result.ok && old.result.ok) {
    assert.deepEqual(actual.result.value, old.result.value)
    assert.ok(Array.isArray(actual.result.value))
    for (const [index, row] of actual.result.value.entries()) {
      assert.deepEqual(Reflect.ownKeys(row), KEYS)
      assert.equal(Object.getPrototypeOf(row), Object.prototype)
      const cells = actual.nativeRows[index]
      assert.ok(Array.isArray(cells))
      // The mapper preserves the Buffer returned by this very native query.
      assert.equal(Reflect.get(row, 'content_blob'), cells[6])
    }
  } else if (!actual.result.ok && !old.result.ok)
    assert.deepEqual(errorInfo(actual.result.error), errorInfo(old.result.error))
  if (previous !== undefined) assert.deepEqual(snapshot(handle), previous)
  return actual
}
function both(lookup: Lookup): void {
  compare(lookup, 'raw')
  compare(lookup, 'wrapper')
}

before(() => {
  assert.ok(process.versions.electron, 'Requires the installed Electron RUN_AS_NODE runtime')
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
  const columns = db
    .prepare<[], { name: string; type: string; notnull: number; pk: number }>(
      'PRAGMA table_info(user_script_resources)',
    )
    .all()
  assert.deepEqual(
    columns.map((column) => column.name),
    KEYS,
  )
  assert.deepEqual(
    columns.map((column) => column.type.toLowerCase()),
    [
      'text',
      'text',
      'text',
      'text',
      'integer',
      'text',
      'blob',
      'text',
      'text',
      'text',
      'integer',
      'integer',
      'integer',
    ],
  )
  assert.deepEqual(
    columns.map((column) => column.notnull),
    [0, 1, 1, 1, 1, 1, 0, 1, 0, 0, 0, 1, 1],
  )
  assert.deepEqual(
    columns.map((column) => column.pk),
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  )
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

test('native frozen thirteen-column rows retain both ordering sequences and sibling isolation', () => {
  both({ scriptId: 'script' })
  for (const [id, kind, order] of [
    ['z-resource', 'resource', 1],
    ['z-require', 'require', 1],
    ['a-resource', 'resource', 0],
    ['a-require', 'require', 0],
  ] as const)
    insert({ id, resource_kind: kind, resource_key: id, declaration_order: order })
  insert({ id: 'sibling-resource', script_id: 'sibling' })
  for (const scriptId of ['script', 'sibling', 'missing'])
    for (const kind of [undefined, 'require', 'resource']) both({ scriptId, kind })
  assert.deepEqual(
    listUserScriptResources('script').map((row) => row.id),
    ['a-require', 'z-require', 'a-resource', 'z-resource'],
  )
  assert.deepEqual(
    listUserScriptResources('script', 'resource').map((row) => row.id),
    ['a-resource', 'z-resource'],
  )
  assert.throws(() => insert({ id: 'duplicate-order', resource_key: 'different' }))
  assert.throws(() =>
    insert({ id: 'duplicate-key', resource_key: 'a-require', declaration_order: 99 }),
  )
  assert.deepEqual(listUserScriptResources('missing'), [])
})

test('native NULL and empty child IDs and tombstoned/literal script identifiers remain readable', () => {
  insert({ id: null })
  insert({ id: '', resource_kind: 'resource', resource_key: 'empty' })
  for (const [index, scriptId] of ['deleted', ' script ', "' OR 1=1 --", '中文😀'].entries()) {
    insert({ id: `literal-${index}`, script_id: scriptId })
    both({ scriptId })
    both({ scriptId, kind: 'require' })
  }
  both({ scriptId: 'script' })
  assert.deepEqual(
    listUserScriptResources('script').map((row) => row.id),
    [null, ''],
  )
  assert.equal(listUserScriptResources('deleted').length, 1)
  assert.equal(listUserScriptResources(' script ')[0].script_id, ' script ')
})

test('native NULL, empty and arbitrary BLOB bytes and optional metadata retain raw time values', () => {
  for (const [index, content] of [
    null,
    Buffer.alloc(0),
    Buffer.from([0, 255, 128, 13, 10]),
  ].entries())
    insert({
      id: `blob-${index}`,
      resource_key: `blob-${index}`,
      declaration_order: index,
      content_blob: content,
      content_type: index === 0 ? null : '',
      integrity: index === 0 ? null : '',
      fetched_at: index === 0 ? null : 0,
      created_at: -1,
      updated_at: 0.25,
    })
  for (const [index, time] of [0, -1, 0.25, 8640000000000001, Number.MAX_SAFE_INTEGER].entries())
    insert({
      id: `time-${index}`,
      resource_kind: 'resource',
      resource_key: `time-${index}`,
      declaration_order: index,
      fetched_at: time,
      created_at: time,
      updated_at: time,
    })
  both({ scriptId: 'script' })
  both({ scriptId: 'script', kind: 'require' })
  const resources = listUserScriptResources('script', 'resource')
  assert.deepEqual(
    resources.map((row) => [row.fetched_at, row.created_at, row.updated_at]),
    [0, -1, 0.25, 8640000000000001, Number.MAX_SAFE_INTEGER].map((time) => [time, time, time]),
  )
  const requires = listUserScriptResources('script', 'require')
  assert.equal(requires[0].content_blob, null)
  assert.deepEqual(requires[1].content_blob, Buffer.alloc(0))
  assert.deepEqual(requires[2].content_blob, Buffer.from([0, 255, 128, 13, 10]))
})

test('diagnostic same-layout TEXT/numeric BLOB cells and non-Date times are not eagerly decoded', () => {
  for (const [index, content] of ['text-content', 7, -0.25].entries())
    insert({
      id: `content-${index}`,
      resource_key: `content-${index}`,
      declaration_order: index,
      content_blob: content,
    })
  for (const [index, time] of ['text-time', Buffer.from([0, 255]), 9223372036854775807n].entries())
    insert({
      id: `time-${index}`,
      resource_kind: 'resource',
      resource_key: `time-${index}`,
      declaration_order: index,
      fetched_at: time,
      created_at: time,
      updated_at: time,
    })
  both({ scriptId: 'script' })
  for (const kind of ['require', 'resource']) both({ scriptId: 'script', kind })
  assert.deepEqual(
    listUserScriptResources('script', 'require').map((row) => row.content_blob),
    ['text-content', 7, -0.25],
  )
  db.defaultSafeIntegers(true)
  try {
    both({ scriptId: 'script' })
    assert.equal(listUserScriptResources('script', 'resource')[2].fetched_at, 9223372036854775807n)
  } finally {
    db.defaultSafeIntegers(false)
  }
})

test('native kind truthiness, raw bindings and prepare/all failures preserve their boundary', () => {
  insert()
  for (const kind of [
    undefined,
    null,
    '',
    false,
    0,
    'require',
    'resource',
    ' require ',
    'unsupported',
    7,
  ])
    both({ scriptId: 'script', kind })
  for (const scriptId of [
    undefined,
    null,
    1,
    true,
    ['script'],
    Buffer.from('script'),
    { bad: true },
    Symbol('id'),
  ])
    both({ scriptId, kind: 'require' })
  for (const kind of [true, ['require'], { bad: true }, Symbol('kind')])
    both({ scriptId: 'script', kind })
  for (const lookup of [{ scriptId: 'script' }, { scriptId: 'script', kind: 'require' }])
    for (const mode of ['raw', 'wrapper'] as const)
      for (const stage of ['prepare', 'all'] as const)
        compare(lookup, mode, db, { stage, error: { sentinel: stage } })
})

test('native transaction/savepoint visibility, rollback, query_only and readonly reads have no effects', () => {
  db.exec('BEGIN')
  try {
    insert()
    both({ scriptId: 'script' })
    db.exec('SAVEPOINT nested')
    insert({ id: null, resource_key: 'nested', declaration_order: 1 })
    both({ scriptId: 'script', kind: 'require' })
    assert.equal(listUserScriptResources('script').length, 2)
    db.exec('ROLLBACK TO nested; RELEASE nested')
    assert.equal(listUserScriptResources('script').length, 1)
  } finally {
    db.exec('ROLLBACK')
  }
  assert.deepEqual(listUserScriptResources('script'), [])
  insert()
  db.pragma('query_only=ON')
  try {
    both({ scriptId: 'script' })
    both({ scriptId: 'script', kind: 'require' })
  } finally {
    db.pragma('query_only=OFF')
  }
  const filename = path.join(directory, 'readonly.sqlite')
  fs.writeFileSync(filename, db.serialize(), { flag: 'wx' })
  const readonly = tracked(new Database(filename, { readonly: true, fileMustExist: true }))
  try {
    assert.throws(() => readonly.exec('DELETE FROM user_script_resources'))
    compare({ scriptId: 'script' }, 'raw', readonly)
    compare({ scriptId: 'script', kind: 'require' }, 'raw', readonly)
  } finally {
    readonly.close()
  }
})

test('native closed/reopened/replaced handles and current getDb failures are preserved', () => {
  insert()
  const previous = db
  const filename = path.join(directory, 'service.sqlite')
  closeDb()
  compare({ scriptId: 'script' }, 'raw', previous)
  compare({ scriptId: 'script', kind: 'require' }, 'raw', previous)
  for (const kind of [undefined, 'require']) {
    const old = attempt(() => wrapperRead({ scriptId: 'script', kind }, false))
    const actual = attempt(() => wrapperRead({ scriptId: 'script', kind }, true))
    assert.ok(!old.ok && !actual.ok)
    assert.deepEqual(errorInfo(actual.error), errorInfo(old.error))
  }
  db = tracked(initDbAtPath(filename))
  assert.notEqual(db, previous)
  both({ scriptId: 'script' })
  closeDb()
  db = tracked(initDbAtPath(path.join(directory, 'replacement.sqlite')))
  seedParents()
  insert({ content_blob: Buffer.from('replacement') })
  both({ scriptId: 'script', kind: 'require' })
  assert.deepEqual(listUserScriptResources('script')[0].content_blob, Buffer.from('replacement'))
})

test('causal native controls reject stock BLOB/time decoding, identity/parent filters and reversed order', () => {
  insert({ id: null, content_blob: 'text-content', created_at: 0.25 })
  insert({ id: 'last', resource_key: 'last', declaration_order: 1 })
  insert({ id: 'deleted-resource', script_id: 'deleted' })
  const correct = listUserScriptResourceRows(db, 'script')
  const decoded = createDrizzleClient(db)
    .select()
    .from(userScriptResources)
    .where(eq(userScriptResources.script_id, 'script'))
    .all()
  assert.ok(Buffer.isBuffer(decoded[0].content_blob))
  assert.ok(decoded[0].created_at instanceof Date)
  assert.notDeepEqual(decoded, correct)
  assert.notDeepEqual(
    db
      .prepare(
        'SELECT * FROM user_script_resources WHERE script_id=? AND id IS NOT NULL ORDER BY resource_kind,declaration_order,id',
      )
      .all('script'),
    correct,
  )
  assert.notDeepEqual(
    db
      .prepare(
        'SELECT r.* FROM user_script_resources r JOIN user_scripts s ON r.script_id=s.id WHERE r.script_id=? AND s.deleted_at IS NULL',
      )
      .all('deleted'),
    listUserScriptResources('deleted'),
  )
  assert.notDeepEqual(
    db
      .prepare(
        'SELECT * FROM user_script_resources WHERE script_id=? ORDER BY resource_kind DESC,declaration_order DESC,id DESC',
      )
      .all('script'),
    correct,
  )
  db.prepare('UPDATE user_script_resources SET content_blob=7 WHERE id IS NULL').run()
  assert.doesNotThrow(() => listUserScriptResourceRows(db, 'script'))
  assert.throws(
    () =>
      createDrizzleClient(db)
        .select()
        .from(userScriptResources)
        .where(eq(userScriptResources.script_id, 'script'))
        .all(),
    TypeError,
  )
})

test('the frozen thirteen-column qualification does not claim externally added column equivalence', () => {
  insert()
  db.exec(
    "ALTER TABLE user_script_resources ADD COLUMN external_extra TEXT DEFAULT 'diagnostic-only'",
  )
  const old = createUserScriptResourceReadsOracle({ getDb })
  for (const rows of [
    oldListUserScriptResourceRows(db, 'script'),
    old.listUserScriptResources('script'),
  ])
    assert.equal(Reflect.get(rows[0], 'external_extra'), 'diagnostic-only')
  for (const rows of [
    listUserScriptResourceRows(db, 'script'),
    listUserScriptResources('script'),
  ]) {
    assert.deepEqual(Object.keys(rows[0]), KEYS)
    assert.equal(Object.hasOwn(rows[0], 'external_extra'), false)
  }
})
