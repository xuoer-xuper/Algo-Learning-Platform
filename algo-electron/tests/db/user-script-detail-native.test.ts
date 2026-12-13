import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import Database from 'better-sqlite3'
import { and, eq, getTableColumns, isNull, sql } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  findUserScriptByIdRow,
  findUserScriptByIdentityRow,
} from '../../electron/db/repositories/userScript/detail'
import {
  getScriptById,
  getScriptByIdentity,
  getLegacyScriptByIdentityName,
} from '../../electron/db/repositories/userScript/queries'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import {
  createUserScriptDetailOracle,
  oldFindUserScriptByIdRow,
  oldFindUserScriptByIdentityRow,
} from './user-script-detail-oracle'

const ROOT = path.resolve('tmp', 'user-script-detail-native')
const RAW_KEYS = [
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
const FLAGS = ['enabled', 'auto_update_enabled', 'noframes'] as const
const DTO_KEYS = [...RAW_KEYS.filter((key) => !FLAGS.some((flag) => flag === key)), ...FLAGS]
const JSON_KEYS = [
  'match_urls_json',
  'site_ids_json',
  'include_rules_json',
  'exclude_rules_json',
  'exclude_match_rules_json',
  'grant_json',
  'connect_json',
  'antifeature_json',
] as const
type Row = Record<(typeof RAW_KEYS)[number], unknown>
type Lookup =
  | { kind: 'id'; id: unknown }
  | { kind: 'identity'; namespace: unknown; name: unknown }
  | { kind: 'legacy'; name: unknown }
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Fault = { stage: 'prepare' | 'get'; error: unknown }
let run: string
let db: Database.Database

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}
function insert(handle: Database.Database, overrides: Partial<Row> = {}): Row {
  const row: Row = {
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
      `INSERT INTO user_scripts (${RAW_KEYS.join(',')}) VALUES (${RAW_KEYS.map(() => '?').join(',')})`,
    )
    .run(...RAW_KEYS.map((key) => row[key]))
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
function outcome(read: () => unknown): Outcome {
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
  const trace: string[] = []
  const queries: string[] = []
  const args: unknown[][] = []
  const effects: unknown[] = []
  const originalPrepare = handle.prepare
  const originalParse = JSON.parse
  const originalNow = Date.now
  const descriptors = new Map<string, PropertyDescriptor | undefined>()
  const off = subscribeDataChanges((event) => effects.push(event))
  for (const method of [
    'exec',
    'pragma',
    'close',
    'transaction',
    'backup',
    'defaultSafeIntegers',
  ]) {
    descriptors.set(method, Object.getOwnPropertyDescriptor(handle, method))
    Object.defineProperty(handle, method, {
      configurable: true,
      writable: true,
      value() {
        effects.push(method)
        throw new Error(`Unexpected read ${method}`)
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
      statement.get = new Proxy(statement.get, {
        apply(get, getReceiver, bindings: unknown[]) {
          trace.push('get')
          args.push(bindings)
          if (fault?.stage === 'get') throw fault.error
          return Reflect.apply(get, getReceiver, bindings)
        },
      })
      return statement
    },
  })
  JSON.parse = () => {
    effects.push('json')
    throw new Error('Unexpected JSON parse')
  }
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
  return { result, trace, queries, args }
}

function rawRead(handle: Database.Database, lookup: Lookup, candidate: boolean): unknown {
  if (lookup.kind === 'id')
    return Reflect.apply(candidate ? findUserScriptByIdRow : oldFindUserScriptByIdRow, undefined, [
      handle,
      lookup.id,
    ])
  return Reflect.apply(
    candidate ? findUserScriptByIdentityRow : oldFindUserScriptByIdentityRow,
    undefined,
    [handle, lookup.kind === 'legacy' ? null : lookup.namespace, lookup.name],
  )
}
function dtoRead(lookup: Lookup, candidate: boolean): unknown {
  const oracle = createUserScriptDetailOracle({ getDb })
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
function compare(lookup: Lookup, kind: 'raw' | 'dto', handle = db, fault?: Fault, damaged = false) {
  const before = handle.open ? snapshot(handle) : undefined
  const previous = observe(
    handle,
    () => (kind === 'raw' ? rawRead(handle, lookup, false) : dtoRead(lookup, false)),
    fault,
  )
  const candidate = observe(
    handle,
    () => (kind === 'raw' ? rawRead(handle, lookup, true) : dtoRead(lookup, true)),
    fault,
  )
  assert.deepEqual(candidate.trace, previous.trace)
  assert.equal(candidate.result.ok, previous.result.ok)
  for (const observation of [previous, candidate]) {
    assert.equal(observation.queries.length, 1)
    assert.equal(observation.args.length, observation.trace.includes('get') ? 1 : 0)
    const expected =
      lookup.kind === 'id'
        ? [lookup.id]
        : lookup.kind === 'legacy' || lookup.namespace === null
          ? [lookup.name]
          : [lookup.namespace, lookup.name]
    for (const bindings of observation.args) {
      assert.equal(bindings.length, expected.length)
      bindings.forEach((value, index) => assert.equal(Object.is(value, expected[index]), true))
    }
    if (fault) {
      assert.ok(!observation.result.ok)
      assert.equal(observation.result.error, fault.error)
    }
  }
  assert.doesNotMatch(candidate.queries[0] ?? '', /\b(limit|order by)\b/i)
  if (candidate.result.ok && previous.result.ok) {
    assert.deepEqual(candidate.result.value, previous.result.value)
    if (candidate.result.value && typeof candidate.result.value === 'object') {
      assert.ok(previous.result.value && typeof previous.result.value === 'object')
      assert.deepEqual(
        Reflect.ownKeys(candidate.result.value),
        kind === 'raw' ? RAW_KEYS : DTO_KEYS,
      )
      assert.equal(Object.getPrototypeOf(candidate.result.value), Object.prototype)
      assert.deepEqual(
        Object.getOwnPropertyDescriptors(candidate.result.value),
        Object.getOwnPropertyDescriptors(previous.result.value),
      )
    }
  } else if (!candidate.result.ok && !previous.result.ok)
    assert.deepEqual(
      errorInfo(candidate.result.error, damaged),
      errorInfo(previous.result.error, damaged),
    )
  if (before !== undefined) assert.deepEqual(snapshot(handle), before)
  return candidate
}
function both(lookup: Lookup): void {
  compare(lookup, 'raw')
  compare(lookup, 'dto')
}
function allPoints(): void {
  both({ kind: 'id', id: 'script' })
  both({ kind: 'identity', namespace: 'namespace', name: 'Identity' })
  both({ kind: 'identity', namespace: null, name: 'Identity' })
  both({ kind: 'legacy', name: 'Identity' })
}

before(() => {
  assert.ok(process.versions.electron, 'Requires actual project Electron RUN_AS_NODE')
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(path.basename(process.cwd()), 'algo-electron')
  noLinks(ROOT)
  fs.mkdirSync(ROOT, { recursive: true })
  run = fs.mkdtempSync(path.join(ROOT, 'case-'))
  noLinks(run)
  assert.equal(path.dirname(fs.realpathSync.native(run)), fs.realpathSync.native(ROOT))
  db = initDbAtPath(path.join(run, 'service.sqlite'))
  assert.equal(getDb(), db)
  console.log(
    JSON.stringify({
      electron: process.versions.electron,
      node: process.versions.node,
      modules: process.versions.modules,
      sqlite: db.prepare('SELECT sqlite_version() AS version').get(),
      run,
    }),
  )
})
beforeEach(() => {
  db.defaultSafeIntegers(false)
  db.pragma('query_only=OFF')
  db.exec('DELETE FROM user_scripts')
})
after(() => {
  closeDb()
  console.log(`[EVIDENCE] Fresh native user-script point fixtures retained: ${run}`)
})

test('native raw27/mapped27 values, own descriptors and unparsed JSON', () => {
  allPoints()
  insert(db)
  allPoints()
  const script = getScriptById('script')
  assert.ok(script)
  assert.deepEqual(Object.keys(script), DTO_KEYS)
  assert.equal(script.match_urls_json, '@unparsed')
  for (const column of JSON_KEYS) {
    const values =
      column === 'match_urls_json' || column === 'site_ids_json'
        ? ['', '@bad', '{', 'null', '{}', '1', Buffer.from('blob'), 0]
        : ['[]', '["",1,false,null,{},[],"same","same"]']
    for (const value of values) {
      db.exec('DELETE FROM user_scripts')
      insert(db, { [column]: value })
      allPoints()
    }
  }
})

test('native indexed exact namespace distinctions, display rename, null IDs and tombstone duplicates', () => {
  assert.equal(
    db
      .prepare(
        "SELECT name FROM sqlite_schema WHERE name IN ('user_scripts_active_identity_unique','user_scripts_active_legacy_identity_unique')",
      )
      .all().length,
    2,
  )
  for (const [index, namespace] of [null, '', 'namespace', 'Namespace', 'local:copy'].entries()) {
    insert(db, { id: null, namespace, name: `Renamed-${index}` })
    insert(db, { id: `deleted-${index}`, namespace, deleted_at: 0 })
    both({ kind: 'identity', namespace, name: 'Identity' })
    assert.equal(getScriptByIdentity(namespace, 'Identity')?.id, null)
    assert.equal(getScriptByIdentity(namespace, `Renamed-${index}`), null)
    assert.throws(() => insert(db, { id: `duplicate-${index}`, namespace }))
  }
  both({ kind: 'legacy', name: 'Identity' })
  both({ kind: 'id', id: null })
  both({ kind: 'identity', namespace: undefined, name: 'Identity' })
  assert.equal(Reflect.apply(getScriptByIdentity, undefined, [undefined, 'Identity']), null)
})

test('native empty/literal/Unicode identities retain returned stored text', () => {
  for (const value of [
    '',
    ' ',
    "quote'_%\\",
    "' OR 1=1 --",
    '中文😀',
    'with\0nul',
    'high\ud800',
    'low\udfff',
    'null',
  ]) {
    db.exec('DELETE FROM user_scripts')
    insert(db, { id: value, namespace: value, identity_name: value })
    both({ kind: 'id', id: value })
    both({ kind: 'identity', namespace: value, name: value })
    assert.equal(getScriptById(value)?.id, findUserScriptByIdRow(db, value)?.id)
  }
})

test('native active time scalars remain raw; non-null deleted_at always excludes the row', () => {
  for (const time of [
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
  ]) {
    db.defaultSafeIntegers(false)
    db.exec('DELETE FROM user_scripts')
    insert(db, { created_at: time, updated_at: time })
    insert(db, { id: 'legacy', namespace: null, created_at: time, updated_at: time })
    allPoints()
    db.defaultSafeIntegers(true)
    allPoints()
    db.defaultSafeIntegers(false)
    db.prepare('UPDATE user_scripts SET deleted_at=?').run(time)
    allPoints()
    assert.equal(getScriptById('script'), null)
    assert.equal(getScriptByIdentity('namespace', 'Identity'), null)
    assert.equal(getLegacyScriptByIdentityName('Identity'), null)
  }
})

test('native strict numeric flag mapping retains safe-integer false booleans', () => {
  for (const enabled of [-1, 0, 1, 2, '1', 'text']) {
    db.defaultSafeIntegers(false)
    db.exec('DELETE FROM user_scripts')
    insert(db, { enabled, auto_update_enabled: 1, noframes: 1 })
    allPoints()
    db.defaultSafeIntegers(true)
    allPoints()
    const row = getScriptById('script')
    assert.ok(row)
    assert.equal(row.enabled, false)
    assert.equal(row.auto_update_enabled, false)
    assert.equal(row.noframes, false)
  }
})

test('native diagnostic bindings keep one/two parameters in original order and namespace branch', () => {
  insert(db)
  insert(db, { id: 'legacy', namespace: null })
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

test('native prepare/get sentinels retain identity and error ordering', () => {
  insert(db)
  for (const stage of ['prepare', 'get'] as const) {
    for (const lookup of [
      { kind: 'id', id: 'script' },
      { kind: 'identity', namespace: null, name: 'Identity' },
      { kind: 'identity', namespace: 'namespace', name: 'Identity' },
      { kind: 'legacy', name: 'Identity' },
    ] satisfies Lookup[]) {
      for (const kind of ['raw', 'dto'] as const)
        compare(lookup, kind, db, { stage, error: { stage } })
    }
  }
})

test('native query_only/readonly, transaction/savepoint visibility and rollback have no read effects', () => {
  db.exec('BEGIN')
  try {
    insert(db)
    allPoints()
    db.exec('SAVEPOINT nested')
    insert(db, { id: null, namespace: null })
    allPoints()
    assert.equal(getLegacyScriptByIdentityName('Identity')?.id, null)
    db.exec('ROLLBACK TO nested; RELEASE nested')
    allPoints()
    assert.equal(getLegacyScriptByIdentityName('Identity'), null)
  } finally {
    db.exec('ROLLBACK')
  }
  assert.equal(getScriptById('script'), null)
  insert(db)
  db.pragma('query_only=ON')
  allPoints()
  db.pragma('query_only=OFF')
  const filename = path.join(run, 'readonly.sqlite')
  fs.writeFileSync(filename, db.serialize(), { flag: 'wx' })
  const readonly = new Database(filename, { readonly: true })
  try {
    assert.throws(() => readonly.exec('DELETE FROM user_scripts'))
    compare({ kind: 'id', id: 'script' }, 'raw', readonly)
    compare({ kind: 'identity', namespace: null, name: 'Identity' }, 'raw', readonly)
    compare({ kind: 'identity', namespace: 'namespace', name: 'Identity' }, 'raw', readonly)
  } finally {
    readonly.close()
  }
})

test('native per-case file clones preserve common damaged-DDL errors and disclose shape qualification', () => {
  insert(db)
  for (const target of [
    'table',
    'id',
    'namespace',
    'identity_name',
    'deleted_at',
    'description',
    'extra',
  ]) {
    const filename = path.join(run, `damaged-${target}.sqlite`)
    fs.writeFileSync(filename, db.serialize(), { flag: 'wx' })
    const damaged = new Database(filename)
    try {
      if (target === 'table') damaged.exec('DROP TABLE user_scripts')
      else if (target === 'extra')
        damaged.exec(
          "ALTER TABLE user_scripts ADD COLUMN external_extra TEXT DEFAULT 'old-rest-keeps-this'",
        )
      else damaged.exec(`ALTER TABLE user_scripts RENAME COLUMN ${target} TO missing_column`)
      if (target === 'extra') {
        assert.ok(
          Object.hasOwn(oldFindUserScriptByIdRow(damaged, 'script') ?? {}, 'external_extra'),
        )
        assert.equal(
          Object.hasOwn(findUserScriptByIdRow(damaged, 'script') ?? {}, 'external_extra'),
          false,
        )
        const old = createUserScriptDetailOracle({ getDb: () => damaged })
        assert.ok(Object.hasOwn(old.getScriptById('script') ?? {}, 'external_extra'))
      } else if (target === 'description') {
        assert.ok(oldFindUserScriptByIdRow(damaged, 'script'))
        const observed = observe(damaged, () => findUserScriptByIdRow(damaged, 'script'))
        assert.deepEqual(observed.trace, ['prepare'])
        assert.ok(!observed.result.ok)
        assert.ok(observed.result.error instanceof Error && 'code' in observed.result.error)
        assert.equal(observed.result.error.code, 'SQLITE_ERROR')
      } else {
        const lookups: Lookup[] =
          target === 'id'
            ? [{ kind: 'id', id: 'script' }]
            : target === 'namespace' || target === 'identity_name'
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
          const observed = compare(lookup, 'raw', damaged, undefined, true)
          assert.deepEqual(observed.trace, ['prepare'])
          assert.ok(!observed.result.ok)
        }
      }
    } finally {
      damaged.close()
    }
  }
})

test('native negative controls detect Date/Boolean conversions, second ID binds, input substitution and null loss', () => {
  const id = 'high\ud800'
  insert(db, { id, noframes: 1 })
  insert(db, { id: null, namespace: null })
  db.defaultSafeIntegers(true)
  for (const column of ['created_at', 'updated_at'] as const) {
    const columns = {
      ...getTableColumns(userScripts),
      created_at: sql`${userScripts.created_at}`,
      updated_at: sql`${userScripts.updated_at}`,
      deleted_at: sql`${userScripts.deleted_at}`,
      [column]: userScripts[column],
    }
    assert.throws(
      () =>
        createDrizzleClient(db)
          .select(columns)
          .from(userScripts)
          .where(isNull(userScripts.deleted_at))
          .prepare()
          .get(),
      TypeError,
    )
  }
  const row = getScriptById(id)
  const raw = findUserScriptByIdRow(db, id)
  assert.ok(row && raw)
  assert.equal(row.id, raw.id)
  assert.notEqual(row.id, id)
  assert.equal(row.enabled, false)
  assert.equal(Boolean(raw.enabled), true)
  const extra = observe(db, () =>
    createDrizzleClient(db)
      .select({ id: sql`${sql.placeholder('id')}` })
      .from(userScripts)
      .where(and(eq(userScripts.id, sql.placeholder('id')), isNull(userScripts.deleted_at)))
      .prepare()
      .get({ id }),
  )
  assert.deepEqual(extra.args, [[id, id]])
  const nullable = getLegacyScriptByIdentityName('Identity')
  assert.ok(nullable)
  assert.equal(nullable.id, null)
  assert.notDeepEqual(nullable.id ? nullable : null, nullable)
  assert.notDeepEqual(getScriptByIdentity('', 'Identity'), nullable)
})

test('controlled native materialization seams separately prove the deleted_at decoder and impossible ID invariant', () => {
  insert(db)
  const stored = oldFindUserScriptByIdRow(db, 'script')
  assert.ok(stored)
  const originalPrepare = db.prepare
  let nullId = false
  db.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, args: unknown[]) {
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      statement.get = new Proxy(statement.get, {
        apply() {
          // Not a reachable active SQL row: inject only after real preparation.
          return RAW_KEYS.map((key) =>
            key === 'deleted_at' ? 2n : key === 'id' && nullId ? null : stored[key],
          )
        },
      })
      return statement
    },
  })
  try {
    assert.equal(findUserScriptByIdRow(db, 'script')?.deleted_at, 2n)
    const columns = {
      ...getTableColumns(userScripts),
      created_at: sql`${userScripts.created_at}`,
      updated_at: sql`${userScripts.updated_at}`,
    }
    assert.throws(
      () =>
        createDrizzleClient(db)
          .select(columns)
          .from(userScripts)
          .where(and(eq(userScripts.id, sql.placeholder('id')), isNull(userScripts.deleted_at)))
          .prepare()
          .get({ id: 'script' }),
      TypeError,
    )
    nullId = true
    assert.throws(() => getScriptById('script'), {
      message: 'User script detail equality query returned a null id',
    })
  } finally {
    db.prepare = originalPrepare
  }
  assert.equal(getScriptById('script')?.deleted_at, null)
})

test('native closed and reinitialized handles preserve lifecycle ownership', () => {
  insert(db)
  const old = db
  closeDb()
  compare({ kind: 'id', id: 'script' }, 'raw', old)
  compare({ kind: 'identity', namespace: null, name: 'Identity' }, 'raw', old)
  compare({ kind: 'identity', namespace: 'namespace', name: 'Identity' }, 'raw', old)
  assert.throws(() => getScriptById('script'))
  assert.throws(() => getLegacyScriptByIdentityName('Identity'))
  db = initDbAtPath(path.join(run, 'replacement.sqlite'))
  insert(db, { name: 'Replacement' })
  assert.equal(getDb(), db)
  allPoints()
  assert.equal(getScriptById('script')?.name, 'Replacement')
})
