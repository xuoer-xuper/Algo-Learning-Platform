import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import NativeDatabase from 'better-sqlite3'
import { eq, getTableColumns, sql } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { findSiteDetailRow } from '../../electron/db/repositories/site/detail'
import { getSiteById } from '../../electron/db/repositories/site/crud'
import { confirmImportSites } from '../../electron/db/repositories/site/importExport'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { siteConfigs } from '../../src/main/db/schema'
import { oldFindSiteDetailRow, createSiteDetailOracle } from './site-detail-oracle'

const ROOT = path.resolve('tmp', 'site-detail-native')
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
type Row = Record<(typeof RAW_KEYS)[number], unknown>
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Fault = { stage: 'prepare' | 'get' | 'parse'; error: unknown }
let run: string
let databasePath: string
let db: NativeDatabase.Database

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}

function row(overrides: Partial<Row> = {}): Row {
  return {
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
}

function insert(database: NativeDatabase.Database, overrides: Partial<Row> = {}): void {
  const values = row(overrides)
  database
    .prepare(
      `INSERT INTO site_configs (${RAW_KEYS.join(',')}) VALUES (${RAW_KEYS.map(() => '?').join(',')})`,
    )
    .run(...RAW_KEYS.map((key) => values[key]))
}

function outcome(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
  } catch (error) {
    return { ok: false, error }
  }
}

function errorInfo(error: unknown, omitMessage = false) {
  if (!(error instanceof Error)) return { primitive: error }
  return {
    constructor: error.constructor.name,
    name: error.name,
    code: 'code' in error ? error.code : undefined,
    ...(omitMessage ? {} : { message: error.message }),
  }
}

function state(database: NativeDatabase.Database) {
  return {
    rows: database.prepare('SELECT * FROM site_configs').all(),
    schema: database.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    ledger: database.prepare('SELECT * FROM schema_migrations ORDER BY version').all(),
    counters: database.prepare('SELECT changes(), total_changes(), last_insert_rowid()').get(),
    pragmas: [
      'query_only',
      'foreign_keys',
      'journal_mode',
      'user_version',
      'schema_version',
      'data_version',
    ].map((name) => [name, database.pragma(name)]),
    inTransaction: database.inTransaction,
    open: database.open,
  }
}

function observe(database: NativeDatabase.Database, read: () => unknown, fault?: Fault) {
  const trace: string[] = []
  const calls: unknown[][] = []
  const json: unknown[] = []
  const queries: string[] = []
  const effects: unknown[] = []
  const originalPrepare = database.prepare
  const originalParse = JSON.parse
  const originalNow = Date.now
  const originals = new Map<string, PropertyDescriptor | undefined>()
  const off = subscribeDataChanges((event) => effects.push(event))
  for (const key of ['exec', 'pragma', 'close', 'transaction', 'backup', 'defaultSafeIntegers']) {
    originals.set(key, Object.getOwnPropertyDescriptor(database, key))
    Object.defineProperty(database, key, {
      configurable: true,
      writable: true,
      value() {
        effects.push(key)
        throw new Error(`Unexpected read effect: ${key}`)
      },
    })
  }
  database.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, args: unknown[]) {
      trace.push('prepare')
      assert.equal(typeof args[0], 'string')
      const query = String(args[0])
      queries.push(query)
      assert.match(query, /^\s*select\s/i)
      if (fault?.stage === 'prepare') throw fault.error
      const statement: NativeDatabase.Statement = Reflect.apply(target, receiver, args)
      statement.get = new Proxy(statement.get, {
        apply(get, getReceiver, values: unknown[]) {
          trace.push('get')
          calls.push(values)
          if (fault?.stage === 'get') throw fault.error
          return Reflect.apply(get, getReceiver, values)
        },
      })
      return statement
    },
  })
  JSON.parse = new Proxy(originalParse, {
    apply(target, receiver, args: unknown[]) {
      trace.push('parse')
      json.push(args[0])
      if (fault?.stage === 'parse') throw fault.error
      return Reflect.apply(target, receiver, args)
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
    database.prepare = originalPrepare
    JSON.parse = originalParse
    Date.now = originalNow
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(database, key, descriptor)
      else Reflect.deleteProperty(database, key)
    }
    off()
  }
  assert.deepEqual(effects, [])
  return { result, trace, calls, json, queries }
}

function compare(
  database: NativeDatabase.Database,
  input: unknown,
  kind: 'raw' | 'service',
  fault?: Fault,
) {
  const before = database.open ? state(database) : null
  const id = input as string // Diagnostic native inputs deliberately bypass the unchanged public TS contract.
  const oracle = createSiteDetailOracle({ getDb: () => database })
  const previous = observe(
    database,
    () => (kind === 'raw' ? oldFindSiteDetailRow(database, id) : oracle.getSiteById(id)),
    fault,
  )
  const candidate = observe(
    database,
    () => (kind === 'raw' ? findSiteDetailRow(database, id) : getSiteById(id)),
    fault,
  )
  assert.equal(candidate.result.ok, previous.result.ok)
  assert.deepEqual(candidate.trace, previous.trace)
  assert.deepEqual(candidate.json, previous.json)
  for (const observation of [previous, candidate]) {
    assert.equal(observation.queries.length, 1, 'Every read must prepare exactly once')
    const expectedGets = fault?.stage === 'prepare' || !database.open ? 0 : 1
    assert.equal(
      observation.calls.length,
      expectedGets,
      'Every prepared read must execute get exactly once',
    )
    for (const args of observation.calls) {
      assert.equal(args.length, 1, 'Every native get must receive exactly one original argument')
      assert.equal(Object.is(args[0], input), true, 'Native argument identity must not change')
    }
  }
  if (candidate.result.ok && previous.result.ok) {
    assert.deepEqual(candidate.result.value, previous.result.value)
    if (candidate.result.value !== undefined && candidate.result.value !== null) {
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
  } else if (!candidate.result.ok && !previous.result.ok) {
    assert.deepEqual(errorInfo(candidate.result.error), errorInfo(previous.result.error))
    if (fault) {
      assert.equal(candidate.result.error, fault.error)
      assert.equal(previous.result.error, fault.error)
    }
  }
  if (before) assert.deepEqual(state(database), before)
  return candidate
}

before(() => {
  assert.ok(process.versions.electron, 'Requires the actual Electron RUN_AS_NODE runner')
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(path.basename(process.cwd()), 'algo-electron')
  noLinks(ROOT)
  fs.mkdirSync(ROOT, { recursive: true })
  run = fs.mkdtempSync(path.join(ROOT, 'case-'))
  noLinks(run)
  assert.equal(path.dirname(fs.realpathSync.native(run)), fs.realpathSync.native(ROOT))
  databasePath = path.join(run, 'service.sqlite')
  db = initDbAtPath(databasePath)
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
  db.pragma('query_only = OFF')
  db.exec('DELETE FROM site_configs')
})

after(() => {
  closeDb()
  console.log(`[EVIDENCE] Fresh native site fixtures retained: ${run}`)
})

test('native raw16/DTO13 values, descriptors, JSON evaluation and optional own keys', () => {
  const stored = row({
    domains_json: '["", "same", 1, "same", null]',
    problem_url_patterns_json: '["p"]',
    submit_url_patterns_json: '["s"]',
    login_url_patterns_json: '["l"]',
    login_username_selectors_json: '["u"]',
    login_password_selectors_json: '["w"]',
    cookie_policy: '',
    adapter: '',
    deleted_at: 99,
  })
  insert(db, stored)
  compare(db, 'site', 'raw')
  assert.deepEqual(
    compare(db, 'site', 'service').json,
    JSON_KEYS.map((key) => stored[key]),
  )
  assert.deepEqual(getSiteById('site')?.domains, ['', 'same', 'same'])
  db.prepare(
    'UPDATE site_configs SET problem_url_patterns_json=NULL, submit_url_patterns_json=?, cookie_policy=NULL, adapter=NULL',
  ).run('')
  compare(db, 'site', 'service')
  const dto = getSiteById('site')
  assert.ok(dto)
  assert.ok(Object.hasOwn(dto, 'problemUrlPatterns'))
  assert.equal(dto.problemUrlPatterns, undefined)
  assert.equal(dto.submitUrlPatterns, undefined)
  assert.equal(dto.cookiePolicy, undefined)
})

test('native one-bind missing, NULL, undefined, containers, Unicode and signed64 boundaries', () => {
  const ids: unknown[] = [
    'site',
    '',
    ' ',
    'MixedCASE',
    'a\0b',
    '\ud800',
    '\udfff',
    '\u{1f600}',
    "x' OR 1=1--",
    'é',
    'e\u0301',
    0,
    -1,
    -9223372036854775808n,
    9223372036854775807n,
    Buffer.from('blob-id'),
  ]
  for (const id of ids) {
    db.exec('DELETE FROM site_configs')
    insert(db, { id })
    compare(db, id, 'raw')
    compare(db, id, 'service')
  }
  db.exec('DELETE FROM site_configs')
  insert(db)
  insert(db, { id: null })
  insert(db, { id: null })
  const inputs: unknown[] = [
    'missing',
    null,
    undefined,
    [],
    ['site'],
    ['site', 'other'],
    {},
    { id: 'site' },
    { 1: 'site' },
    false,
    true,
    NaN,
    Infinity,
    -Infinity,
    1.5,
    9223372036854775808n,
    -9223372036854775809n,
    new ArrayBuffer(8),
    new Uint8Array([1]),
    Symbol('site'),
    () => 'site',
    new Date(0),
  ]
  for (const input of inputs) {
    compare(db, input, 'raw')
    compare(db, input, 'service')
  }
})

test('all three timestamps retain native storage classes including discarded safe-integer bigint', () => {
  for (const key of TIME_KEYS) {
    for (const value of [
      0,
      -1,
      1.25,
      8640000000000001,
      Number.MAX_VALUE,
      'raw-time',
      Buffer.from([0, 255]),
      9223372036854775807n,
    ]) {
      db.exec('DELETE FROM site_configs')
      insert(db, { [key]: value })
      compare(db, 'site', 'raw')
      compare(db, 'site', 'service')
      db.defaultSafeIntegers(true)
      try {
        compare(db, 'site', 'raw')
        compare(db, 'site', 'service')
      } finally {
        db.defaultSafeIntegers(false)
      }
    }
  }
})

test('strict numeric flags and every JSON field preserve old parse/error order', () => {
  for (const value of [0, 1, -1, 2, 1.25, 'raw', Buffer.from('1')]) {
    db.exec('DELETE FROM site_configs')
    insert(db, { enabled: value, is_builtin: value })
    compare(db, 'site', 'service')
  }
  db.exec('DELETE FROM site_configs')
  insert(db, { enabled: 1, is_builtin: 1 })
  db.defaultSafeIntegers(true)
  assert.equal(getSiteById('site')?.enabled, false)
  assert.equal(getSiteById('site')?.isBuiltin, false)
  compare(db, 'site', 'service')
  db.defaultSafeIntegers(false)
  for (const key of JSON_KEYS) {
    for (const value of [
      '["",1,"duplicate","duplicate"]',
      'null',
      'true',
      '7',
      '{}',
      '',
      '{malformed',
      Buffer.from('["binary"]'),
      0,
    ]) {
      db.exec('DELETE FROM site_configs')
      insert(db, { [key]: value })
      compare(db, 'site', 'raw')
      compare(db, 'site', 'service')
    }
  }
  for (let first = 0; first < JSON_KEYS.length; first += 1) {
    db.exec('DELETE FROM site_configs')
    const stored = row()
    JSON_KEYS.forEach((key, index) => {
      stored[key] = index < first ? `["valid-${index}"]` : `{invalid-${index}`
    })
    insert(db, stored)
    const result = compare(db, 'site', 'service')
    assert.equal(result.result.ok, false)
    assert.deepEqual(
      result.json,
      JSON_KEYS.slice(0, first + 1).map((key) => stored[key]),
    )
  }
})

test('prepare, step and JSON sentinels preserve exact identity and synchronous stages', () => {
  insert(db)
  for (const stage of ['prepare', 'get', 'parse'] as const) {
    for (const error of [new Error(`sentinel-${stage}`), { sentinel: stage }, undefined]) {
      if (stage !== 'parse') compare(db, 'site', 'raw', { stage, error })
      compare(db, 'site', 'service', { stage, error })
    }
  }
})

test('query_only, readonly and caller transaction/savepoint visibility stay read-only', () => {
  insert(db)
  db.pragma('query_only = ON')
  try {
    compare(db, 'site', 'raw')
    compare(db, 'site', 'service')
  } finally {
    db.pragma('query_only = OFF')
  }
  const readonly = new NativeDatabase(databasePath, { readonly: true, fileMustExist: true })
  try {
    compare(readonly, 'site', 'raw')
  } finally {
    readonly.close()
  }
  db.exec('BEGIN')
  try {
    db.prepare('UPDATE site_configs SET name=? WHERE id=?').run('outer', 'site')
    compare(db, 'site', 'service')
    db.exec('SAVEPOINT inner_read')
    db.prepare('UPDATE site_configs SET name=? WHERE id=?').run('inner', 'site')
    compare(db, 'site', 'service')
    db.exec('ROLLBACK TO inner_read; RELEASE inner_read')
    assert.equal(getSiteById('site')?.name, 'outer')
  } finally {
    db.exec('ROLLBACK')
  }
  assert.equal(getSiteById('site')?.name, 'Synthetic')
})

test('closed and reopened lifecycle handles are not cached', () => {
  insert(db)
  const closed = db
  closeDb()
  compare(closed, 'site', 'raw')
  assert.throws(() => getSiteById('site'), /not initialized/i)
  db = initDbAtPath(path.join(run, 'replacement.sqlite'))
  insert(db, { name: 'Replacement' })
  assert.equal(getSiteById('site')?.name, 'Replacement')
  compare(db, 'site', 'service')
  closeDb()
  db = initDbAtPath(databasePath)
  assert.equal(getSiteById('site')?.name, 'Synthetic')
  compare(db, 'site', 'service')
})

test('missing table/id fail at preparation; discarded-column absence is explicitly not equivalent', () => {
  const baseline = fs.readFileSync(path.resolve('drizzle', '0000_baseline.sql'), 'utf8')
  for (const removed of ['table', 'id', ...TIME_KEYS]) {
    const altered = new NativeDatabase(':memory:')
    try {
      altered.exec(baseline)
      insert(altered)
      if (removed === 'table') altered.exec('DROP TABLE site_configs')
      else if (removed === 'id') {
        altered.exec(
          'ALTER TABLE site_configs RENAME TO original_sites; CREATE TABLE site_configs AS SELECT name FROM original_sites',
        )
      } else altered.exec(`ALTER TABLE site_configs DROP COLUMN ${removed}`)
      const old = observe(altered, () => oldFindSiteDetailRow(altered, 'site'))
      const next = observe(altered, () => findSiteDetailRow(altered, 'site'))
      assert.equal(next.result.ok, false)
      assert.deepEqual(next.trace, ['prepare'])
      if (removed === 'table' || removed === 'id') {
        assert.equal(old.result.ok, false)
        assert.deepEqual(old.trace, ['prepare'])
        if (!old.result.ok && !next.result.ok)
          assert.deepEqual(errorInfo(next.result.error, true), errorInfo(old.result.error, true))
      } else {
        assert.equal(old.result.ok, true, 'SELECT-star can succeed without a discarded timestamp')
        const original = createSiteDetailOracle({ getDb: () => altered }).getSiteById('site')
        assert.equal(original?.id, 'site')
        console.log(
          `[QUALIFIED] Removing ${removed}: old SELECT-star succeeds; full projection fails at prepare`,
        )
      }
    } finally {
      altered.close()
    }
  }
})

test('unsafe Date/boolean/input-ID/extra-bind alternatives are discriminated by native data', () => {
  insert(db, { enabled: 1, is_builtin: 1, created_at: 7, updated_at: 8, deleted_at: 9 })
  const columns = {
    ...getTableColumns(siteConfigs),
    created_at: sql`${siteConfigs.created_at}`,
    updated_at: sql`${siteConfigs.updated_at}`,
    deleted_at: sql`${siteConfigs.deleted_at}`,
  }
  for (const key of TIME_KEYS) {
    const unsafe = createDrizzleClient(db)
      .select({ ...columns, [key]: siteConfigs[key] })
      .from(siteConfigs)
      .where(eq(siteConfigs.id, sql.placeholder('id')))
      .prepare()
      .get({ id: 'site' })
    assert.ok(unsafe)
    assert.notDeepEqual(unsafe, findSiteDetailRow(db, 'site'))
  }
  db.defaultSafeIntegers(true)
  assert.equal(Number(findSiteDetailRow(db, 'site')?.enabled) === 1, true)
  assert.equal(getSiteById('site')?.enabled, false)
  db.defaultSafeIntegers(false)
  insert(db, { id: '\ud800' })
  assert.notEqual(getSiteById('\ud800')?.id, '\ud800')
  const unsafeBind = observe(db, () =>
    createDrizzleClient(db)
      .select({ ...columns, echoed: sql`${sql.placeholder('id')}` })
      .from(siteConfigs)
      .where(eq(siteConfigs.id, sql.placeholder('id')))
      .prepare()
      .get({ id: 'site' }),
  )
  assert.equal(unsafeBind.calls[0].length, 2)
  assert.equal(compare(db, 'site', 'raw').calls[0].length, 1)
})

test('schema-valid forged built-in overwrite cannot redirect stored credential domains', () => {
  insert(db, {
    id: 'builtin',
    name: 'Built in',
    domains_json: '["trusted.test"]',
    home_url: 'https://trusted.test',
    login_url_patterns_json: '["^https://trusted\\\\.test/login$"]',
    is_builtin: 1,
  })
  const before = state(db)
  const events: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  try {
    assert.deepEqual(
      confirmImportSites(
        [
          {
            id: 'builtin',
            name: 'Forged',
            domains: ['evil.test'],
            homeUrl: 'https://evil.test',
            enabled: true,
            loginUrlPatterns: ['^https://evil\\.test/login$'],
            isBuiltin: false,
          },
        ],
        ['builtin'],
      ),
      { imported: 0, overwritten: 0 },
    )
    assert.deepEqual(state(db), before)
    assert.deepEqual(events, [])
    assert.deepEqual(getSiteById('builtin')?.domains, ['trusted.test'])
  } finally {
    off()
  }
})
