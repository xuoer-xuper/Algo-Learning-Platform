import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { eq, getTableColumns, sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { getSiteById } from '../../electron/db/repositories/site/crud'
import * as detail from '../../electron/db/repositories/site/detail'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { siteConfigs } from '../../src/main/db/schema'
import type { DataChangedPayload } from '../../src/shared/types/data'
import { createSiteDetailOracle, oldFindSiteDetailRow } from './site-detail-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const rawKeys = [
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
]
const dtoKeys = [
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
const jsonKeys = [
  'domains_json',
  'problem_url_patterns_json',
  'submit_url_patterns_json',
  'login_url_patterns_json',
  'login_username_selectors_json',
  'login_password_selectors_json',
]
const generatedSql =
  'select "id", "name", "domains_json", "home_url", "enabled", "problem_url_patterns_json", "submit_url_patterns_json", "cookie_policy", "adapter", "is_builtin", "created_at", "updated_at", "deleted_at", "login_url_patterns_json", "login_username_selectors_json", "login_password_selectors_json" from "site_configs" where "site_configs"."id" = ?'
type Fault = { stage: 'prepare' | 'get' | 'json'; error: unknown; call?: number }
type Mode = 'raw' | 'dto'
let db: Database.Database
let currentDb: Database.Database
let events: DataChangedPayload[]
let trace: string[]
let off: () => void
const extraHandles: Database.Database[] = []

beforeEach(() => {
  db = new Database(':memory:')
  db.exec(baseline)
  db.exec("INSERT INTO schema_migrations VALUES(30,'synthetic-frozen030',0)")
  db.exec(
    'CREATE TABLE __drizzle_migrations(id INTEGER PRIMARY KEY, hash TEXT, created_at NUMERIC)',
  )
  db.exec("INSERT INTO __drizzle_migrations VALUES(1,'synthetic-ledger',0)")
  currentDb = db
  events = []
  trace = []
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
  off = subscribeDataChanges((payload) => events.push(payload))
})

afterEach(() => {
  off()
  vi.restoreAllMocks()
  for (const handle of new Set([db, currentDb, ...extraHandles.splice(0)])) {
    if (handle.open) handle.close()
  }
})

function seed(handle: Database.Database, overrides: Record<string, unknown>) {
  const row: Record<string, unknown> = {
    id: 'site',
    name: 'Example',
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
      `INSERT INTO site_configs (${rawKeys.join(',')}) VALUES (${rawKeys.map(() => '?').join(',')})`,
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
    tables: tables.map(({ name }) => ({
      name,
      rows: handle.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}"`).all(),
    })),
    counters: handle.prepare('SELECT changes(), total_changes(), last_insert_rowid()').get(),
    pragmas: [
      'foreign_keys',
      'query_only',
      'journal_mode',
      'busy_timeout',
      'schema_version',
      'user_version',
    ].map((name) => [name, handle.pragma(name)]),
    inTransaction: handle.inTransaction,
  }
}

function outcome(
  operation: () => unknown,
): { ok: true; value: unknown } | { ok: false; error: unknown } {
  try {
    return { ok: true, value: operation() }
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

function observe(handle: Database.Database, operation: () => unknown, fault?: Fault) {
  trace.length = 0
  const queries: { query: string; bindings?: unknown[] }[] = []
  const parses: unknown[] = []
  const nativePrepare = handle.prepare.bind(handle)
  const nativeParse = JSON.parse
  const prepare = vi.spyOn(handle, 'prepare').mockImplementation((query) => {
    trace.push('prepare')
    const entry: (typeof queries)[number] = { query }
    queries.push(entry)
    if (fault?.stage === 'prepare') throw fault.error
    const statement = nativePrepare(query)
    const get = statement.get.bind(statement)
    vi.spyOn(statement, 'get').mockImplementation((...bindings: unknown[]) => {
      trace.push('get')
      entry.bindings = bindings
      if (fault?.stage === 'get') throw fault.error
      return get(...bindings)
    })
    return statement
  })
  const parse = vi.spyOn(JSON, 'parse').mockImplementation((text, reviver) => {
    trace.push('json')
    parses.push(text)
    if (fault?.stage === 'json' && parses.length === fault.call) throw fault.error
    return nativeParse(text, reviver)
  })
  const lifecycle = ['exec', 'pragma', 'close', 'transaction', 'backup'] as const
  const guards = lifecycle.map((method) =>
    vi.spyOn(handle, method).mockImplementation(() => {
      throw new Error(`Unexpected read lifecycle operation: ${method}`)
    }),
  )
  try {
    return { result: outcome(operation), queries, parses, trace: [...trace] }
  } finally {
    prepare.mockRestore()
    parse.mockRestore()
    for (const guard of guards) guard.mockRestore()
  }
}

function parity(
  mode: Mode,
  input: unknown,
  handle: Database.Database,
  fault?: Fault,
  damaged = false,
) {
  const before = handle.open ? snapshot(handle) : undefined
  const oracle = createSiteDetailOracle({ getDb: connection.getDb })
  const operations =
    mode === 'raw'
      ? [
          () => Reflect.apply(oldFindSiteDetailRow, undefined, [handle, input]),
          () => Reflect.apply(detail.findSiteDetailRow, undefined, [handle, input]),
        ]
      : [
          () => Reflect.apply(oracle.getSiteById, undefined, [input]),
          () => Reflect.apply(getSiteById, undefined, [input]),
        ]
  const results = operations.map((operation, index) => {
    const observed = observe(handle, operation, fault)
    expect(observed.queries).toHaveLength(1)
    const query = observed.queries[0]
    assert.ok(query)
    expect(query.query).toBe(index === 0 ? 'SELECT * FROM site_configs WHERE id = ?' : generatedSql)
    if (query.bindings) {
      expect(query.bindings).toHaveLength(1)
      expect(Object.is(query.bindings[0], input)).toBe(true)
    }
    if (fault) {
      assert.equal(observed.result.ok, false)
      assert.ok(!observed.result.ok)
      expect(observed.result.error).toBe(fault.error)
    }
    if (before !== undefined) expect(snapshot(handle)).toEqual(before)
    return observed
  })
  const [old, next] = results
  assert.ok(old && next)
  expect(next.trace).toEqual(old.trace)
  expect(next.parses).toEqual(old.parses)
  expect(next.result.ok).toBe(old.result.ok)
  if (old.result.ok && next.result.ok) {
    assert.deepStrictEqual(next.result.value, old.result.value)
    if (next.result.value !== null && typeof next.result.value === 'object') {
      assert.ok(old.result.value !== null && typeof old.result.value === 'object')
      expect(Reflect.ownKeys(next.result.value)).toEqual(mode === 'raw' ? rawKeys : dtoKeys)
      assert.deepStrictEqual(
        Object.getOwnPropertyDescriptors(next.result.value),
        Object.getOwnPropertyDescriptors(old.result.value),
      )
    }
  } else if (!old.result.ok && !next.result.ok) {
    expect(errorInfo(next.result.error, damaged)).toEqual(errorInfo(old.result.error, damaged))
  }
  expect(events).toEqual([])
  expect(Date.now).not.toHaveBeenCalled()
  expect(crypto.randomUUID).not.toHaveBeenCalled()
  return next
}

function both(input: unknown) {
  parity('raw', input, currentDb)
  return parity('dto', input, currentDb)
}

describe('site detail full-row and unchanged mapper contracts', () => {
  it('retains empty/missing/native-null results without ID invention', () => {
    expect(both('missing').result).toEqual({ ok: true, value: null })
    seed(db, { id: null })
    seed(db, { id: null })
    both(null)
    both(undefined)
    expect(getSiteById('missing')).toBeNull()
  })

  it.each([
    '',
    'Case',
    ' spaced ',
    '\t\n',
    "quote'_%\\",
    "' OR 1=1 --",
    '\u4e2d\u6587\ud83d\ude00',
    'with\0nul',
    'high\ud800',
    'low\udfff',
    '123',
  ])('retains stored identity for %j', (id) => {
    seed(db, { id, deleted_at: 0 })
    both(id)
    expect(getSiteById(` ${id} `)).toBeNull()
  })

  it('preserves all own descriptors, undefined keys, policy empties and strict booleans', () => {
    seed(db, { cookie_policy: '', adapter: '', enabled: 2, is_builtin: -1 })
    both('site')
    const site = getSiteById('site')
    assert.ok(site)
    expect(Object.keys(site)).toEqual(dtoKeys)
    expect(site).toMatchObject({ enabled: false, isBuiltin: false, cookiePolicy: '', adapter: '' })
    for (const key of dtoKeys.slice(5, 10)) {
      expect(Object.getOwnPropertyDescriptor(site, key)).toEqual({
        value: undefined,
        enumerable: true,
        configurable: true,
        writable: true,
      })
    }
    expect(site).not.toHaveProperty('created_at')
    expect(site).not.toHaveProperty('deleted_at')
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
    'not-a-date',
    Buffer.from([0, 255]),
    9223372036854775807n,
  ])('keeps all three discarded timestamp scalars raw: %s', (value) => {
    seed(db, { created_at: value, updated_at: value, deleted_at: value })
    both('site')
  })

  it.each([false, true])('preserves safeInteger=%s without Date or boolean decoding', (safe) => {
    seed(db, { enabled: 1, is_builtin: 1, created_at: 9007199254740993n, deleted_at: 2 })
    db.defaultSafeIntegers(safe)
    both('site')
    expect(getSiteById('site')).toMatchObject({ enabled: !safe, isBuiltin: !safe })
    expect(typeof detail.findSiteDetailRow(db, 'site')?.created_at).toBe(safe ? 'bigint' : 'number')
  })

  it.each(jsonKeys)('preserves parsing and error provenance for %s', (column) => {
    const samples = [
      '[]',
      '[""," ","dup","dup",1,false,null,{},["nested"]]',
      'null',
      '{}',
      '123',
      'true',
      '"text"',
      '',
      '@bad-json',
      '{',
      Buffer.from('["blob"]'),
      0,
    ]
    for (const value of samples) {
      db.prepare('DELETE FROM site_configs').run()
      seed(db, { [column]: value })
      both('site')
    }
  })

  it.each(jsonKeys)(
    'throws at the first invalid JSON field %s without parsing later fields',
    (first) => {
      const start = jsonKeys.indexOf(first)
      const values = seed(
        db,
        Object.fromEntries(
          jsonKeys.map((key, index) => [
            key,
            index >= start ? `@invalid-${key}` : JSON.stringify([key]),
          ]),
        ),
      )
      const result = both('site')
      expect(result.result.ok).toBe(false)
      expect(result.parses).toEqual(jsonKeys.slice(0, start + 1).map((key) => values[key]))
    },
  )

  it('keeps mixed-array order, duplicate/blank strings and optional empty arrays', () => {
    seed(db, {
      domains_json: '[""," ","same","same",0,{},null]',
      ...Object.fromEntries(jsonKeys.slice(1).map((key) => [key, '[]'])),
    })
    both('site')
    expect(getSiteById('site')).toMatchObject({
      domains: ['', ' ', 'same', 'same'],
      problemUrlPatterns: [],
      submitUrlPatterns: [],
      loginUrlPatterns: [],
      loginUsernameSelectors: [],
      loginPasswordSelectors: [],
    })
  })

  it('preserves every diagnostic binding, including explicit undefined and native containers', () => {
    seed(db, {})
    const inputs: unknown[] = [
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
      ['site'],
      ['site', 'other'],
      [null],
      [undefined],
      [['site']],
      {},
      { id: 'site' },
      Buffer.from('site'),
      new Uint8Array(1),
      new ArrayBuffer(0),
      new Date(0),
      Symbol('site'),
      () => 'site',
    ]
    for (const input of inputs) both(input)
  })
})

describe('site detail errors and lifecycle ownership', () => {
  it.each(['prepare', 'get'] as const)(
    'preserves injected %s error identity before parsing',
    (stage) => {
      seed(db, {})
      const error = { sentinel: stage }
      for (const mode of ['raw', 'dto'] as const) parity(mode, undefined, db, { stage, error })
    },
  )

  it('preserves provider and first/later JSON error identities without catch-to-null', () => {
    seed(db, Object.fromEntries(jsonKeys.map((key) => [key, JSON.stringify([key])])))
    for (const call of [1, 3, 6])
      parity('dto', 'site', db, { stage: 'json', call, error: new SyntaxError(`sentinel-${call}`) })
    const sentinel = { provider: 'failure' }
    vi.mocked(connection.getDb).mockImplementation(() => {
      throw sentinel
    })
    expect(outcome(() => getSiteById('site'))).toEqual({ ok: false, error: sentinel })
    expect(
      outcome(() => createSiteDetailOracle({ getDb: connection.getDb }).getSiteById('site')),
    ).toEqual({ ok: false, error: sentinel })
    expect(events).toEqual([])
  })

  it('pins only the agreed unreachable NULL-row invariant before malformed JSON', () => {
    seed(db, {})
    const row = detail.findSiteDetailRow(db, 'site')
    assert.ok(row)
    vi.spyOn(detail, 'findSiteDetailRow').mockReturnValue({
      ...row,
      id: null,
      domains_json: '@bad',
    })
    const parse = vi.spyOn(JSON, 'parse')
    expect(() => getSiteById('site')).toThrowError('Site detail equality query returned a null id')
    expect(parse).not.toHaveBeenCalled()
    expect(events).toEqual([])
  })

  it('supports query_only and an owned readonly serialized database', () => {
    seed(db, {})
    db.pragma('query_only=ON')
    both('site')
    const readonly = new Database(db.serialize(), { readonly: true })
    extraHandles.push(readonly)
    expect(() => readonly.prepare('DELETE FROM site_configs').run()).toThrow()
    currentDb = readonly
    both('site')
  })

  it('uses the explicit handle and the replaced current handle after close', () => {
    seed(db, {})
    const other = new Database(':memory:')
    extraHandles.push(other)
    other.exec(baseline)
    seed(other, { name: 'replacement' })
    parity('raw', 'site', other)
    db.close()
    parity('raw', 'site', db)
    parity('dto', 'site', db)
    currentDb = other
    both('site')
    expect(getSiteById('site')?.name).toBe('replacement')
  })

  it('preserves caller transaction/savepoint visibility and rollback', () => {
    db.exec('BEGIN')
    seed(db, { id: 'outer' })
    both('outer')
    db.exec('SAVEPOINT nested')
    seed(db, { id: 'inner' })
    both('inner')
    db.exec('ROLLBACK TO nested; RELEASE nested')
    expect(both('inner').result).toEqual({ ok: true, value: null })
    db.exec('ROLLBACK')
    expect(both('outer').result).toEqual({ ok: true, value: null })
    expect(db.inTransaction).toBe(false)
  })

  it.each(['table', 'id'])('retains common missing-%s native preparation errors', (target) => {
    seed(db, {})
    db.exec(
      target === 'table'
        ? 'DROP TABLE site_configs'
        : 'ALTER TABLE site_configs RENAME COLUMN id TO missing_id',
    )
    for (const mode of ['raw', 'dto'] as const) {
      const result = parity(mode, 'site', db, undefined, true)
      expect(result.trace).toEqual(mode === 'raw' ? ['prepare'] : ['getDb', 'prepare'])
      assert.ok(!result.result.ok)
      expect(result.result.error).toMatchObject({ name: 'SqliteError', code: 'SQLITE_ERROR' })
    }
  })

  it.each(['created_at', 'updated_at', 'deleted_at'])(
    'discloses removed discarded %s non-equivalence',
    (column) => {
      seed(db, {})
      db.exec(`ALTER TABLE site_configs DROP COLUMN ${column}`)
      expect(createSiteDetailOracle({ getDb: connection.getDb }).getSiteById('site')?.id).toBe(
        'site',
      )
      const next = observe(db, () => getSiteById('site'))
      expect(next.trace).toEqual(['getDb', 'prepare'])
      assert.ok(!next.result.ok)
      expect(next.result.error).toMatchObject({ code: 'SQLITE_ERROR' })
    },
  )
})

describe('site detail independent oracle and rejecting unsafe conversions', () => {
  it.each(['created_at', 'updated_at', 'deleted_at'] as const)(
    'rejects a Date decoder for discarded %s',
    (column) => {
      seed(db, { deleted_at: 2 })
      db.defaultSafeIntegers(true)
      both('site')
      const columns = {
        ...getTableColumns(siteConfigs),
        created_at: sql`${siteConfigs.created_at}`,
        updated_at: sql`${siteConfigs.updated_at}`,
        deleted_at: sql`${siteConfigs.deleted_at}`,
        [column]: siteConfigs[column],
      }
      expect(() =>
        createDrizzleClient(db)
          .select(columns)
          .from(siteConfigs)
          .where(eq(siteConfigs.id, sql.placeholder('id')))
          .prepare()
          .get({ id: 'site' }),
      ).toThrow(TypeError)
    },
  )

  it('distinguishes Number/Boolean conversion, JS input identity and an extra native bind', () => {
    const id = 'surrogate-\ud800'
    seed(db, { id, enabled: 1, is_builtin: 1 })
    db.defaultSafeIntegers(true)
    const stored = detail.findSiteDetailRow(db, id)
    const mapped = getSiteById(id)
    assert.ok(stored && mapped)
    expect(mapped.id).toBe(stored.id)
    expect(mapped.id).not.toBe(id)
    expect(mapped.enabled).toBe(false)
    expect(mapped.isBuiltin).toBe(false)
    expect(Number(stored.enabled) === 1).toBe(true)
    expect(Boolean(stored.is_builtin)).toBe(true)
    const unsafe = observe(db, () =>
      createDrizzleClient(db)
        .select({ id: sql`${sql.placeholder('id')}` })
        .from(siteConfigs)
        .where(eq(siteConfigs.id, sql.placeholder('id')))
        .prepare()
        .get({ id }),
    )
    expect(unsafe.queries[0]?.bindings).toEqual([id, id])
  })
})
