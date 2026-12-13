import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { asc, eq, getTableColumns, sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { getAllSites, getEnabledSites } from '../../electron/db/repositories/site/crud'
import { listAllSiteRows, listEnabledSiteRows } from '../../electron/db/repositories/site/lists'
import {
  exportSitesConfig,
  previewImportSites,
} from '../../electron/db/repositories/site/importExport'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { siteConfigs } from '../../src/main/db/schema'
import {
  createSiteListOracle,
  oldListAllSiteRows,
  oldListEnabledSiteRows,
} from './site-list-oracle'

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
] as const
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
] as const
type Fault = { stage: 'prepare' | 'all' | 'json'; error: unknown; call?: number }
type Mode = 'all' | 'enabled'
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
  for (const handle of new Set([db, currentDb, ...extraHandles.splice(0)])) {
    if (handle.open) handle.close()
  }
})

function seed(handle: Database.Database, overrides: Record<string, unknown> = {}) {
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

function observe(handle: Database.Database, read: () => unknown, fault?: Fault) {
  trace.length = 0
  const queries: string[] = []
  const args: unknown[][] = []
  const json: unknown[] = []
  const originalPrepare = handle.prepare.bind(handle)
  const originalParse = JSON.parse
  const prepare = vi.spyOn(handle, 'prepare').mockImplementation((query) => {
    trace.push('prepare')
    queries.push(query)
    if (fault?.stage === 'prepare') throw fault.error
    const statement = originalPrepare(query)
    const all = statement.all.bind(statement)
    vi.spyOn(statement, 'all').mockImplementation((...bindings: unknown[]) => {
      trace.push('all')
      args.push(bindings)
      if (fault?.stage === 'all') throw fault.error
      const rows = all(...bindings)
      trace.push('all-complete')
      return rows
    })
    return statement
  })
  const parse = vi.spyOn(JSON, 'parse').mockImplementation((text, reviver) => {
    trace.push('json')
    json.push(text)
    if (fault?.stage === 'json' && json.length === fault.call) throw fault.error
    return originalParse(text, reviver)
  })
  const guards = (
    ['exec', 'pragma', 'close', 'transaction', 'backup', 'defaultSafeIntegers'] as const
  ).map((method) =>
    vi.spyOn(handle, method).mockImplementation(() => {
      throw new Error(`Unexpected read effect: ${method}`)
    }),
  )
  try {
    return { result: outcome(read), trace: [...trace], queries, args, json }
  } finally {
    prepare.mockRestore()
    parse.mockRestore()
    for (const guard of guards) guard.mockRestore()
  }
}

function parity(
  mode: Mode,
  kind: 'raw' | 'dto',
  handle = currentDb,
  fault?: Fault,
  damaged = false,
) {
  const oracle = createSiteListOracle({ getDb: connection.getDb })
  const old = mode === 'all' ? oldListAllSiteRows : oldListEnabledSiteRows
  const next = mode === 'all' ? listAllSiteRows : listEnabledSiteRows
  const oldDto = mode === 'all' ? oracle.getAllSites : oracle.getEnabledSites
  const nextDto = mode === 'all' ? getAllSites : getEnabledSites
  const before = handle.open ? snapshot(handle) : undefined
  const observations = [
    () => (kind === 'raw' ? old(handle) : oldDto()),
    () => (kind === 'raw' ? next(handle) : nextDto()),
  ].map((read) => {
    const observed = observe(handle, read, fault)
    expect(observed.queries).toHaveLength(1)
    for (const args of observed.args) expect(args).toEqual([])
    expect(observed.args).toHaveLength(observed.trace.includes('all') ? 1 : 0)
    if (before !== undefined) expect(snapshot(handle)).toEqual(before)
    if (fault) {
      assert.ok(!observed.result.ok)
      expect(observed.result.error).toBe(fault.error)
    }
    return observed
  })
  const [previous, candidate] = observations
  assert.ok(previous && candidate)
  expect(previous.queries[0]).toBe(
    mode === 'all'
      ? 'SELECT * FROM site_configs ORDER BY is_builtin DESC, name ASC'
      : 'SELECT * FROM site_configs WHERE enabled = 1 ORDER BY name ASC',
  )
  expect(candidate.queries[0]).toBe(
    `select ${rawKeys.map((key) => `"${key}"`).join(', ')} from "site_configs"${
      mode === 'all'
        ? ' order by "site_configs"."is_builtin" desc, "site_configs"."name" asc'
        : ' where "site_configs"."enabled" = 1 order by "site_configs"."name" asc'
    }`,
  )
  expect(candidate.trace).toEqual(previous.trace)
  expect(candidate.json).toEqual(previous.json)
  expect(candidate.result.ok).toBe(previous.result.ok)
  if (candidate.result.ok && previous.result.ok) {
    assert.deepStrictEqual(candidate.result.value, previous.result.value)
    assert.ok(Array.isArray(candidate.result.value) && Array.isArray(previous.result.value))
    for (let index = 0; index < candidate.result.value.length; index++) {
      const row: unknown = candidate.result.value[index]
      assert.ok(row && typeof row === 'object')
      expect(Reflect.ownKeys(row)).toEqual(kind === 'raw' ? rawKeys : dtoKeys)
      expect(Object.getPrototypeOf(row)).toBe(Object.prototype)
      assert.deepStrictEqual(
        Object.getOwnPropertyDescriptors(row),
        Object.getOwnPropertyDescriptors(previous.result.value[index]),
      )
    }
  } else if (!candidate.result.ok && !previous.result.ok) {
    expect(errorInfo(candidate.result.error, damaged)).toEqual(
      errorInfo(previous.result.error, damaged),
    )
  }
  expect(events).toEqual([])
  expect(Date.now).not.toHaveBeenCalled()
  expect(crypto.randomUUID).not.toHaveBeenCalled()
  return candidate
}

function both() {
  for (const mode of ['all', 'enabled'] as const) {
    parity(mode, 'raw')
    parity(mode, 'dto')
  }
}

describe('site lists keep raw16 and mapped13 old-SQL behavior', () => {
  it('retains all rows, repeated NULLs, literal/empty IDs, tombstones and native tie order', () => {
    both()
    const rows = [
      { id: null, name: 'a', is_builtin: 2, deleted_at: 99 },
      { id: null, name: 'a', is_builtin: 1 },
      { id: '', name: 'a', is_builtin: 1, deleted_at: 0 },
      { id: 'null', name: 'a', is_builtin: 1 },
      { id: 'z', name: 'A', is_builtin: 0 },
      { id: "quote'_%\\", name: '中', is_builtin: -1 },
    ]
    for (const row of rows) seed(db, row)
    both()
    expect(getAllSites().map((row) => row.id)).toEqual([null, null, '', 'null', 'z', "quote'_%\\"])
    expect(getEnabledSites().map((row) => row.id)).toEqual([
      'z',
      null,
      null,
      '',
      'null',
      "quote'_%\\",
    ])
  })

  it('uses SQL equality for enabled selection and strict numeric boolean mapping', () => {
    for (const [index, enabled] of [0, 1, 2, -1, 0.5, '1', 'one'].entries())
      seed(db, { id: String(index), enabled, is_builtin: enabled })
    both()
    expect(getEnabledSites().map((row) => row.id)).toEqual(['1', '5'])
    db.defaultSafeIntegers(true)
    both()
    expect(getEnabledSites().map((row) => [row.enabled, row.isBuiltin])).toEqual([
      [false, false],
      [false, false],
    ])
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
  ])('retains three discarded raw timestamps %s', (value) => {
    seed(db, { created_at: value, updated_at: value, deleted_at: value })
    both()
    db.defaultSafeIntegers(true)
    both()
  })

  it.each(jsonKeys)('preserves all JSON parsing alternatives in %s', (column) => {
    for (const value of [
      '[]',
      '[""," ","same","same",1,false,null,{},[]]',
      'null',
      '{}',
      '123',
      'true',
      '"text"',
      '',
      '@bad',
      '{',
      Buffer.from('["blob"]'),
      0,
    ]) {
      db.exec('DELETE FROM site_configs')
      seed(db, { [column]: value, adapter: '', cookie_policy: '' })
      both()
    }
  })

  it.each(jsonKeys)('retains left-to-right error precedence beginning with %s', (first) => {
    const start = jsonKeys.indexOf(first)
    const row = seed(
      db,
      Object.fromEntries(
        jsonKeys.map((key, index) => [
          key,
          index >= start ? `@invalid-${key}` : JSON.stringify([key]),
        ]),
      ),
    )
    for (const mode of ['all', 'enabled'] as const) {
      const observed = parity(mode, 'dto')
      expect(observed.result.ok).toBe(false)
      expect(observed.json).toEqual(jsonKeys.slice(0, start + 1).map((key) => row[key]))
      expect(observed.trace.slice(0, 4)).toEqual(['getDb', 'prepare', 'all', 'all-complete'])
    }
  })

  it('finishes native materialization before parsing and stops at the first sorted malformed row', () => {
    seed(db, { id: 'third', name: 'c', domains_json: '@third' })
    seed(db, { id: 'second', name: 'b', login_url_patterns_json: '@second' })
    seed(db, { id: 'first', name: 'a', domains_json: '["first"]' })
    for (const mode of ['all', 'enabled'] as const) {
      const observed = parity(mode, 'dto')
      expect(observed.json).toEqual(['["first"]', '["example.test"]', '@second'])
      expect(observed.trace.slice(0, 4)).toEqual(['getDb', 'prepare', 'all', 'all-complete'])
    }
  })
})

describe('site list errors, handle ownership and caller contracts', () => {
  it.each(['prepare', 'all', 'json'] as const)('preserves %s sentinel identity', (stage) => {
    seed(db)
    for (const mode of ['all', 'enabled'] as const)
      parity(mode, 'dto', db, { stage, error: { stage }, call: 1 })
  })

  it('propagates acquisition failures without a query, clock or event', () => {
    const error = { provider: 'failed' }
    vi.mocked(connection.getDb).mockImplementation(() => {
      throw error
    })
    const prepare = vi.spyOn(db, 'prepare')
    for (const read of [getAllSites, getEnabledSites])
      expect(outcome(read)).toEqual({ ok: false, error })
    expect(prepare).not.toHaveBeenCalled()
    expect(Date.now).not.toHaveBeenCalled()
    expect(events).toEqual([])
  })

  it('reads query_only/readonly handles, transaction and savepoint snapshots without effects', () => {
    db.exec('BEGIN')
    seed(db, { id: 'outer' })
    db.exec('SAVEPOINT inner')
    seed(db, { id: null })
    both()
    expect(getAllSites()).toHaveLength(2)
    db.exec('ROLLBACK TO inner; RELEASE inner')
    both()
    expect(getAllSites()).toHaveLength(1)
    db.exec('ROLLBACK')
    expect(getAllSites()).toEqual([])
    seed(db)
    db.pragma('query_only=ON')
    both()
    const readonly = new Database(db.serialize(), { readonly: true })
    extraHandles.push(readonly)
    expect(() => readonly.exec('DELETE FROM site_configs')).toThrow()
    currentDb = readonly
    both()
  })

  it('keeps explicit/current handle ownership through close and replacement', () => {
    seed(db)
    const other = new Database(':memory:')
    extraHandles.push(other)
    other.exec(baseline)
    seed(other, { name: 'Replacement' })
    parity('all', 'raw', other)
    db.close()
    both()
    currentDb = other
    both()
    expect(getAllSites()[0]?.name).toBe('Replacement')
  })

  it.each(['table', 'name', 'is_builtin', 'enabled'])(
    'retains common missing-%s errors at prepare',
    (column) => {
      seed(db)
      db.exec(
        column === 'table'
          ? 'DROP TABLE site_configs'
          : `ALTER TABLE site_configs RENAME COLUMN ${column} TO missing_column`,
      )
      const modes: Mode[] =
        column === 'enabled' ? ['enabled'] : column === 'is_builtin' ? ['all'] : ['all', 'enabled']
      for (const mode of modes) {
        const observed = parity(mode, 'dto', db, undefined, true)
        expect(observed.trace).toEqual(['getDb', 'prepare'])
        assert.ok(!observed.result.ok)
        expect(observed.result.error).toMatchObject({ code: 'SQLITE_ERROR' })
      }
    },
  )

  it.each(['created_at', 'updated_at', 'deleted_at'])(
    'discloses missing discarded %s projection difference',
    (column) => {
      seed(db)
      db.exec(`ALTER TABLE site_configs DROP COLUMN ${column}`)
      const old = createSiteListOracle({ getDb: connection.getDb })
      for (const read of [old.getAllSites, old.getEnabledSites]) expect(read()[0]?.id).toBe('site')
      for (const read of [getAllSites, getEnabledSites]) {
        const observed = observe(db, read)
        expect(observed.trace).toEqual(['getDb', 'prepare'])
        assert.ok(!observed.result.ok)
        expect(observed.result.error).toMatchObject({ code: 'SQLITE_ERROR' })
      }
    },
  )

  it('exports every row as version2 after one clock and keeps v1/v2 null-import skipping', () => {
    seed(db, { id: null })
    seed(db, { id: null })
    seed(db, { id: '' })
    seed(db, { id: 'null' })
    trace.length = 0
    vi.mocked(Date.now).mockImplementation(() => {
      trace.push('clock')
      return 1234
    })
    const exported = exportSitesConfig()
    expect(trace).toEqual(['clock', 'getDb'])
    expect(exported.version).toBe(2)
    expect(exported.exportedAt).toBe(1234)
    expect(exported.sites.map((row) => row.id)).toEqual([null, null, '', 'null'])
    db.exec('DELETE FROM site_configs')
    for (const version of [1, 2]) {
      trace.length = 0
      const preview = previewImportSites({ ...exported, version })
      expect(preview.preview?.newSites.map((row) => row.id)).toEqual(['', 'null'])
      expect(trace).toEqual(['getDb', 'getDb'])
    }
    expect(events).toEqual([])
  })
})

describe('site list unsafe negative controls', () => {
  it.each(['created_at', 'updated_at', 'deleted_at'] as const)(
    'detects Date decoding of %s',
    (column) => {
      seed(db, { deleted_at: 2 })
      db.defaultSafeIntegers(true)
      both()
      const columns = {
        ...getTableColumns(siteConfigs),
        created_at: sql`${siteConfigs.created_at}`,
        updated_at: sql`${siteConfigs.updated_at}`,
        deleted_at: sql`${siteConfigs.deleted_at}`,
        [column]: siteConfigs[column],
      }
      expect(() =>
        createDrizzleClient(db).select(columns).from(siteConfigs).prepare().all(),
      ).toThrow(TypeError)
    },
  )

  it('detects the extra eq(enabled,1) bind and a hidden NULL filter', () => {
    seed(db, { id: null })
    seed(db, { id: 'null' })
    const observed = observe(db, () =>
      createDrizzleClient(db)
        .select({ id: siteConfigs.id })
        .from(siteConfigs)
        .where(eq(siteConfigs.enabled, 1))
        .orderBy(asc(siteConfigs.name))
        .prepare()
        .all(),
    )
    expect(observed.args).toEqual([[1]])
    expect(listEnabledSiteRows(db).filter((row) => row.id !== null)).not.toEqual(
      oldListEnabledSiteRows(db),
    )
    expect(getAllSites().map((row) => row.id)).toEqual([null, 'null'])
  })
})
