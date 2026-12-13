import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import Database from 'better-sqlite3'
import { eq, getTableColumns, sql } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { getAllSites, getEnabledSites } from '../../electron/db/repositories/site/crud'
import { listAllSiteRows, listEnabledSiteRows } from '../../electron/db/repositories/site/lists'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { siteConfigs } from '../../src/main/db/schema'
import {
  createSiteListOracle,
  oldListAllSiteRows,
  oldListEnabledSiteRows,
} from './site-list-oracle'

const ROOT = path.resolve('tmp', 'site-list-native')
const RAW_KEYS = [
  'id',
  'name',
  'domains_json',
  'home_url',
  'enabled',
  'problem_url_patterns_json',
  'submit_url_patterns_json',
  'cookie_policy',
  'adapter',
  'is_builtin',
  'created_at',
  'updated_at',
  'deleted_at',
  'login_url_patterns_json',
  'login_username_selectors_json',
  'login_password_selectors_json',
] as const
const DTO_KEYS = [
  'id',
  'name',
  'domains',
  'homeUrl',
  'enabled',
  'problemUrlPatterns',
  'submitUrlPatterns',
  'loginUrlPatterns',
  'loginUsernameSelectors',
  'loginPasswordSelectors',
  'cookiePolicy',
  'adapter',
  'isBuiltin',
]
const JSON_KEYS = [
  'domains_json',
  'problem_url_patterns_json',
  'submit_url_patterns_json',
  'login_url_patterns_json',
  'login_username_selectors_json',
  'login_password_selectors_json',
] as const
const TIME_KEYS = ['created_at', 'updated_at', 'deleted_at'] as const
type Mode = 'all' | 'enabled'
type Row = Record<(typeof RAW_KEYS)[number], unknown>
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Fault = { stage: 'prepare' | 'all' | 'json'; error: unknown }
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
    id: 'site',
    name: 'Synthetic',
    domains_json: '["example.test"]',
    home_url: 'https://example.test',
    enabled: 1,
    problem_url_patterns_json: null,
    submit_url_patterns_json: null,
    cookie_policy: null,
    adapter: null,
    is_builtin: 0,
    created_at: 0,
    updated_at: 1,
    deleted_at: null,
    login_url_patterns_json: null,
    login_username_selectors_json: null,
    login_password_selectors_json: null,
    ...overrides,
  }
  handle
    .prepare(
      `INSERT INTO site_configs (${RAW_KEYS.join(',')}) VALUES (${RAW_KEYS.map(() => '?').join(',')})`,
    )
    .run(...RAW_KEYS.map((key) => row[key]))
  return row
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
    constructor: error.constructor.name,
    name: error.name,
    ...('code' in error ? { code: error.code } : {}),
    ...(damaged ? {} : { message: error.message }),
  }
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
    counters: handle.prepare('SELECT changes(), total_changes(), last_insert_rowid()').get(),
    pragmas: ['foreign_keys', 'query_only', 'journal_mode', 'schema_version', 'user_version'].map(
      (key) => [key, handle.pragma(key)],
    ),
    inTransaction: handle.inTransaction,
  }
}

function observe(handle: Database.Database, read: () => unknown, fault?: Fault) {
  const trace: string[] = []
  const args: unknown[][] = []
  const queries: string[] = []
  const json: unknown[] = []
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
        throw new Error(`Unexpected read effect: ${method}`)
      },
    })
  }
  handle.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, values: unknown[]) {
      trace.push('prepare')
      assert.equal(typeof values[0], 'string')
      queries.push(String(values[0]))
      assert.match(String(values[0]), /^select /i)
      if (fault?.stage === 'prepare') throw fault.error
      const statement: Database.Statement = Reflect.apply(target, receiver, values)
      statement.all = new Proxy(statement.all, {
        apply(all, allReceiver, bindings: unknown[]) {
          trace.push('all')
          args.push(bindings)
          if (fault?.stage === 'all') throw fault.error
          const rows: unknown = Reflect.apply(all, allReceiver, bindings)
          trace.push('all-complete')
          return rows
        },
      })
      return statement
    },
  })
  JSON.parse = new Proxy(originalParse, {
    apply(target, receiver, values: unknown[]) {
      trace.push('json')
      json.push(values[0])
      if (fault?.stage === 'json') throw fault.error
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
  return { result, trace, args, queries, json }
}

function compare(mode: Mode, kind: 'raw' | 'dto', handle = db, fault?: Fault, damaged = false) {
  const previousRaw = mode === 'all' ? oldListAllSiteRows : oldListEnabledSiteRows
  const nextRaw = mode === 'all' ? listAllSiteRows : listEnabledSiteRows
  const oracle = createSiteListOracle({ getDb: () => handle })
  const previousDto = mode === 'all' ? oracle.getAllSites : oracle.getEnabledSites
  const nextDto = mode === 'all' ? getAllSites : getEnabledSites
  const before = handle.open ? snapshot(handle) : undefined
  const previous = observe(
    handle,
    () => (kind === 'raw' ? previousRaw(handle) : previousDto()),
    fault,
  )
  const candidate = observe(handle, () => (kind === 'raw' ? nextRaw(handle) : nextDto()), fault)
  assert.deepEqual(candidate.trace, previous.trace)
  assert.deepEqual(candidate.json, previous.json)
  assert.equal(candidate.result.ok, previous.result.ok)
  for (const observation of [previous, candidate]) {
    assert.equal(observation.queries.length, 1)
    assert.equal(observation.args.length, observation.trace.includes('all') ? 1 : 0)
    for (const args of observation.args)
      assert.deepEqual(args, [], 'Native all receives zero arguments')
    if (fault) {
      assert.ok(!observation.result.ok)
      assert.equal(observation.result.error, fault.error)
    }
  }
  if (candidate.result.ok && previous.result.ok) {
    assert.deepEqual(candidate.result.value, previous.result.value)
    assert.ok(Array.isArray(candidate.result.value) && Array.isArray(previous.result.value))
    for (let index = 0; index < candidate.result.value.length; index++) {
      const row: unknown = candidate.result.value[index]
      assert.ok(row && typeof row === 'object')
      assert.deepEqual(Reflect.ownKeys(row), kind === 'raw' ? RAW_KEYS : DTO_KEYS)
      assert.equal(Object.getPrototypeOf(row), Object.prototype)
      assert.deepEqual(
        Object.getOwnPropertyDescriptors(row),
        Object.getOwnPropertyDescriptors(previous.result.value[index]),
      )
    }
  } else if (!candidate.result.ok && !previous.result.ok) {
    assert.deepEqual(
      errorInfo(candidate.result.error, damaged),
      errorInfo(previous.result.error, damaged),
    )
  }
  if (before !== undefined) assert.deepEqual(snapshot(handle), before)
  return candidate
}

function both(): void {
  for (const mode of ['all', 'enabled'] as const) {
    compare(mode, 'raw')
    compare(mode, 'dto')
  }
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
  db.exec('DELETE FROM site_configs')
})

after(() => {
  closeDb()
  console.log(`[EVIDENCE] Fresh native site list fixtures retained: ${run}`)
})

test('native frozen030 indexes, nullable/empty/literal IDs, ties and tombstones', () => {
  both()
  assert.ok(
    db
      .prepare("SELECT name FROM sqlite_schema WHERE type='index' AND tbl_name='site_configs'")
      .all().length > 0,
  )
  for (const row of [
    { id: null, name: 'a', is_builtin: 2, deleted_at: 999 },
    { id: null, name: 'a', is_builtin: 1 },
    { id: '', name: 'a', is_builtin: 1, deleted_at: 0 },
    { id: 'null', name: 'a', is_builtin: 1 },
    { id: "quote'_%\\", name: 'A', is_builtin: 0 },
  ])
    insert(db, row)
  both()
  assert.deepEqual(
    getAllSites().map((row) => row.id),
    [null, null, '', 'null', "quote'_%\\"],
  )
  assert.deepEqual(
    getEnabledSites().map((row) => row.id),
    ["quote'_%\\", null, null, '', 'null'],
  )
})

test('native raw16/DTO13 optional own keys, all JSON alternatives and field precedence', () => {
  insert(db, { cookie_policy: '', adapter: '' })
  both()
  const mapped = getAllSites()[0]
  assert.ok(mapped)
  for (const key of DTO_KEYS.slice(5, 10))
    assert.deepEqual(Object.getOwnPropertyDescriptor(mapped, key), {
      value: undefined,
      writable: true,
      enumerable: true,
      configurable: true,
    })
  for (const field of JSON_KEYS) {
    for (const value of [
      '[]',
      '[""," ","same","same",1,false,null,{},[]]',
      'null',
      '{}',
      'true',
      '123',
      '"text"',
      '',
      '@bad',
      '{',
      Buffer.from('["blob"]'),
      0,
    ]) {
      db.exec('DELETE FROM site_configs')
      insert(db, { [field]: value })
      both()
    }
    db.exec('DELETE FROM site_configs')
    const index = JSON_KEYS.indexOf(field)
    const row = insert(
      db,
      Object.fromEntries(
        JSON_KEYS.map((key, position) => [
          key,
          position < index ? JSON.stringify([key]) : `@invalid-${key}`,
        ]),
      ),
    )
    for (const mode of ['all', 'enabled'] as const) {
      const observed = compare(mode, 'dto')
      assert.equal(observed.result.ok, false)
      assert.deepEqual(
        observed.json,
        JSON_KEYS.slice(0, index + 1).map((key) => row[key]),
      )
      assert.deepEqual(observed.trace.slice(0, 3), ['prepare', 'all', 'all-complete'])
    }
  }
})

test('native result materialization precedes sorted malformed-row mapping', () => {
  insert(db, { id: 'last', name: 'z', domains_json: '@last' })
  insert(db, { id: null, name: 'b', login_url_patterns_json: '@first-error' })
  insert(db, { id: 'first', name: 'a', domains_json: '["first"]' })
  for (const mode of ['all', 'enabled'] as const) {
    const observed = compare(mode, 'dto')
    assert.deepEqual(observed.json, ['["first"]', '["example.test"]', '@first-error'])
    assert.deepEqual(observed.trace.slice(0, 3), ['prepare', 'all', 'all-complete'])
  }
})

test('native three raw timestamps preserve numeric/TEXT/BLOB/bigint and out-of-Date values', () => {
  for (const value of [
    0,
    -1,
    0.25,
    Number.MAX_SAFE_INTEGER,
    8640000000000001,
    Number.MAX_VALUE,
    Infinity,
    -Infinity,
    '',
    'not-a-date',
    Buffer.from([0, 255]),
    9223372036854775807n,
  ]) {
    db.defaultSafeIntegers(false)
    db.exec('DELETE FROM site_configs')
    insert(db, { created_at: value, updated_at: value, deleted_at: value })
    both()
    db.defaultSafeIntegers(true)
    both()
  }
})

test('native enabled literal and strict flags retain safe-integer 1n selection with false DTO booleans', () => {
  for (const [index, enabled] of [0, 1, 2, -1, '1', 'one'].entries())
    insert(db, { id: String(index), enabled, is_builtin: enabled })
  both()
  assert.deepEqual(
    getEnabledSites().map((row) => row.id),
    ['1', '4'],
  )
  db.defaultSafeIntegers(true)
  both()
  assert.deepEqual(
    getEnabledSites().map((row) => [row.enabled, row.isBuiltin]),
    [
      [false, false],
      [false, false],
    ],
  )
})

test('native prepare/step/parse sentinels retain identity and ordering', () => {
  insert(db)
  for (const stage of ['prepare', 'all', 'json'] as const) {
    for (const mode of ['all', 'enabled'] as const)
      compare(mode, 'dto', db, { stage, error: { stage } })
  }
})

test('native transaction/savepoint snapshots, rollback and query_only have no read side effects', () => {
  db.exec('BEGIN')
  try {
    insert(db, { id: 'outer' })
    db.exec('SAVEPOINT nested')
    insert(db, { id: null })
    both()
    assert.equal(getAllSites().length, 2)
    db.exec('ROLLBACK TO nested; RELEASE nested')
    both()
    assert.equal(getAllSites().length, 1)
  } finally {
    db.exec('ROLLBACK')
  }
  both()
  assert.deepEqual(getAllSites(), [])
  insert(db)
  db.pragma('query_only=ON')
  both()
  db.pragma('query_only=OFF')
  const filename = path.join(run, 'readonly.sqlite')
  fs.writeFileSync(filename, db.serialize())
  const readonly = new Database(filename, { readonly: true })
  try {
    assert.throws(() => readonly.exec('DELETE FROM site_configs'))
    for (const mode of ['all', 'enabled'] as const) compare(mode, 'raw', readonly)
  } finally {
    readonly.close()
  }
})

test('native damaged-table/relevant-column failures and discarded-column projection qualification', () => {
  insert(db)
  for (const target of ['table', 'name', 'enabled', 'is_builtin', ...TIME_KEYS]) {
    // The live WAL snapshot needs a file-backed clone for schema mutations.
    const filename = path.join(run, `damaged-${target}.sqlite`)
    fs.writeFileSync(filename, db.serialize(), { flag: 'wx' })
    const damaged = new Database(filename)
    try {
      if (target === 'table') damaged.exec('DROP TABLE site_configs')
      else damaged.exec(`ALTER TABLE site_configs RENAME COLUMN ${target} TO missing_column`)
      if (TIME_KEYS.some((key) => key === target)) {
        const old = createSiteListOracle({ getDb: () => damaged })
        assert.equal(old.getAllSites()[0]?.id, 'site')
        assert.equal(old.getEnabledSites()[0]?.id, 'site')
        for (const read of [listAllSiteRows, listEnabledSiteRows]) {
          const observed = observe(damaged, () => read(damaged))
          assert.deepEqual(observed.trace, ['prepare'])
          assert.ok(!observed.result.ok)
          assert.ok(observed.result.error instanceof Error && 'code' in observed.result.error)
          assert.equal(observed.result.error.code, 'SQLITE_ERROR')
        }
      } else {
        const modes: Mode[] =
          target === 'enabled'
            ? ['enabled']
            : target === 'is_builtin'
              ? ['all']
              : ['all', 'enabled']
        for (const mode of modes) {
          const observed = compare(mode, 'raw', damaged, undefined, true)
          assert.deepEqual(observed.trace, ['prepare'])
          assert.ok(!observed.result.ok)
        }
      }
    } finally {
      damaged.close()
    }
  }
})

test('native controls reject discarded Date decoding, extra binds and NULL filtering', () => {
  insert(db, { id: null, deleted_at: 2 })
  insert(db, { id: 'null', deleted_at: 2 })
  db.defaultSafeIntegers(true)
  both()
  for (const column of TIME_KEYS) {
    const columns = {
      ...getTableColumns(siteConfigs),
      created_at: sql`${siteConfigs.created_at}`,
      updated_at: sql`${siteConfigs.updated_at}`,
      deleted_at: sql`${siteConfigs.deleted_at}`,
      [column]: siteConfigs[column],
    }
    assert.throws(
      () => createDrizzleClient(db).select(columns).from(siteConfigs).prepare().all(),
      TypeError,
    )
  }
  const extra = observe(db, () =>
    createDrizzleClient(db)
      .select({ id: siteConfigs.id })
      .from(siteConfigs)
      .where(eq(siteConfigs.enabled, 1))
      .prepare()
      .all(),
  )
  assert.deepEqual(extra.args, [[1]])
  assert.notDeepEqual(
    getEnabledSites().filter((row) => row.id !== null),
    createSiteListOracle({ getDb }).getEnabledSites(),
  )
})

test('native closed handle failures and new current connection are observed without caching', () => {
  insert(db)
  const old = db
  closeDb()
  for (const mode of ['all', 'enabled'] as const) compare(mode, 'raw', old)
  assert.throws(getAllSites)
  assert.throws(getEnabledSites)
  db = initDbAtPath(path.join(run, 'replacement.sqlite'))
  db.exec('DELETE FROM site_configs')
  insert(db, { name: 'Replacement' })
  assert.equal(getDb(), db)
  both()
  assert.equal(getAllSites()[0]?.name, 'Replacement')
})
