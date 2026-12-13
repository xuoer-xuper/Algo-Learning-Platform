import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { sql } from 'drizzle-orm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import * as service from '../../electron/db/repositories/site/crud'
import { confirmImportSites } from '../../electron/db/repositories/site/importExport'
import {
  prepareCreateSiteInsert,
  type CreateSiteValues,
} from '../../electron/db/repositories/site/create'
import type { SiteConfigData } from '../../electron/db/repositories/site/types'
import { nowMillis } from '../../electron/shared/time'
import * as changes from '../../electron/shared/dataEvents'
import type { DataChangedPayload } from '../../src/shared/types/data'
import { createDrizzleClient } from '../../src/main/db/client'
import { siteConfigs } from '../../src/main/db/schema'
import {
  oldPrepareCreateSiteInsert,
  createOldSiteService,
  createOriginalImportCaller,
} from './site-create-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const NOW = 1768443630123
const UUID = '00000000-0000-4000-8000-000000000001'
const TOPIC = { tables: ['sites'] }
const optional = [
  'problemUrlPatterns',
  'submitUrlPatterns',
  'loginUrlPatterns',
  'loginUsernameSelectors',
  'loginPasswordSelectors',
] as const
const ORDER = [
  'db',
  'clock',
  'id:1',
  'uuid',
  'prepare',
  'name:1',
  'domains:1',
  'homeUrl:1',
  'enabled:1',
  'problemUrlPatterns:1',
  'problemUrlPatterns:2',
  'submitUrlPatterns:1',
  'submitUrlPatterns:2',
  'loginUrlPatterns:1',
  'loginUrlPatterns:2',
  'loginUsernameSelectors:1',
  'loginUsernameSelectors:2',
  'loginPasswordSelectors:1',
  'loginPasswordSelectors:2',
  'cookiePolicy:1',
  'adapter:1',
  'run',
  'emit',
  'event:false',
]
type Input = Omit<SiteConfigData, 'isBuiltin'>
type Result = { ok: true; value: unknown } | { ok: false; error: unknown }
type Scenario = {
  db: Database.Database
  create: typeof service.createSite
  prepare: typeof prepareCreateSiteInsert
  confirm: typeof confirmImportSites
  trace: string[]
  events: DataChangedPayload[]
  original: boolean
  hit: (stage: string) => void
  failAt: (stage: string, error: unknown) => void
  replaceDb: (next: Database.Database) => void
}

afterEach(() => vi.restoreAllMocks())

function values(patch: Partial<CreateSiteValues> = {}): CreateSiteValues {
  return {
    id: 'site',
    name: 'Synthetic',
    domainsJson: '["example.test"]',
    homeUrl: 'https://example.test',
    enabled: 1,
    problemUrlPatternsJson: '["/problem"]',
    submitUrlPatternsJson: '["/submit"]',
    loginUrlPatternsJson: '["/login"]',
    loginUsernameSelectorsJson: '["#username"]',
    loginPasswordSelectorsJson: '["#password"]',
    cookiePolicy: 'session-only',
    adapter: 'synthetic',
    now: NOW,
    ...patch,
  }
}

function draft(patch: Partial<Input> = {}): Input {
  return {
    id: 'site',
    name: 'Synthetic',
    domains: ['example.test'],
    homeUrl: 'https://example.test',
    enabled: true,
    problemUrlPatterns: ['/problem'],
    submitUrlPatterns: ['/submit'],
    loginUrlPatterns: ['/login'],
    loginUsernameSelectors: ['#username'],
    loginPasswordSelectors: ['#password'],
    cookiePolicy: 'session-only',
    adapter: 'synthetic',
    ...patch,
  }
}

function argumentsOf(input: CreateSiteValues): unknown[] {
  return [
    input.id,
    input.name,
    input.domainsJson,
    input.homeUrl,
    input.enabled,
    input.problemUrlPatternsJson,
    input.submitUrlPatternsJson,
    input.loginUrlPatternsJson,
    input.loginUsernameSelectorsJson,
    input.loginPasswordSelectorsJson,
    input.cookiePolicy,
    input.adapter,
    input.now,
    input.now,
  ]
}

function initialize() {
  const db = new Database(':memory:')
  db.exec(baseline)
  db.pragma('foreign_keys = ON')
  db.exec('CREATE TABLE proof_audit (phase TEXT, id, builtin, created, updated, deleted, login)')
  return db
}

function snapshot(db: Database.Database) {
  const tables = db
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name",
    )
    .all()
  return {
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    tables: tables.map(({ name }) => ({
      name,
      rows: db.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}"`).all(),
    })),
    storage: db
      .prepare(
        `SELECT typeof(id),typeof(name),typeof(domains_json),typeof(home_url),typeof(enabled),
      typeof(problem_url_patterns_json),typeof(submit_url_patterns_json),typeof(login_url_patterns_json),
      typeof(login_username_selectors_json),typeof(login_password_selectors_json),typeof(cookie_policy),
      typeof(adapter),typeof(is_builtin),typeof(created_at),typeof(updated_at),typeof(deleted_at) FROM site_configs`,
      )
      .all(),
    counters: db.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    inTransaction: db.inTransaction,
  }
}

function attempt(run: () => unknown): Result {
  try {
    return { ok: true, value: run() }
  } catch (error) {
    if (
      error instanceof assert.AssertionError ||
      (error instanceof Error && error.name === 'AssertionError')
    )
      throw error
    return { ok: false, error }
  }
}

function comparable(result: Result) {
  if (result.ok || !(result.error instanceof Error)) return result
  return {
    ok: false,
    error: {
      constructor: result.error.constructor.name,
      name: result.error.name,
      message: result.error.message,
      ...('code' in result.error ? { code: result.error.code } : {}),
    },
  }
}

function compare(run: (scenario: Scenario) => unknown) {
  const observations = []
  for (const original of [true, false]) {
    const db = initialize(),
      handles = new Set([db])
    let current = db
    let fault: { stage: string; error: unknown } | undefined
    const trace: string[] = [],
      events: DataChangedPayload[] = []
    const hit = (stage: string) => {
      trace.push(stage)
      if (stage === fault?.stage) throw fault.error
    }
    const provider = vi.spyOn(connection, 'getDb').mockImplementation(() => {
      hit('db')
      return current
    })
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
      hit('clock')
      return NOW
    })
    const uuid = vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
      hit('uuid')
      return UUID
    })
    const originalEmit = changes.emitDataChanged
    const emit = vi.spyOn(changes, 'emitDataChanged').mockImplementation((tables) => {
      hit('emit')
      originalEmit(tables)
    })
    const off = changes.subscribeDataChanges((payload) => {
      events.push(payload)
      trace.push(`event:${current.inTransaction}`)
    })
    const create = original
      ? createOldSiteService({
          getDb: connection.getDb,
          nowMillis,
          crypto,
          emitDataChanged: changes.emitDataChanged,
        })
      : service.createSite
    const confirm = original
      ? createOriginalImportCaller({
          createSite: create,
          getSiteById: service.getSiteById,
          updateSite: service.updateSite,
        })
      : confirmImportSites
    try {
      const result = run({
        db,
        create,
        prepare: original ? oldPrepareCreateSiteInsert : prepareCreateSiteInsert,
        confirm,
        trace,
        events,
        original,
        hit,
        failAt(stage, error) {
          fault = { stage, error }
        },
        replaceDb(next) {
          current = next
          handles.add(next)
        },
      })
      observations.push({
        result,
        trace,
        events,
        states: [...handles].map((handle) => (handle.open ? snapshot(handle) : 'closed')),
      })
    } finally {
      off()
      emit.mockRestore()
      uuid.mockRestore()
      clock.mockRestore()
      provider.mockRestore()
      for (const handle of handles) if (handle.open) handle.close()
    }
  }
  expect(observations[1]).toEqual(observations[0])
}

function track(
  db: Database.Database,
  hit: Scenario['hit'],
  options: {
    afterPrepare?: () => void
    result?: (native: Database.RunResult) => Database.RunResult
    suppressResult?: boolean
  } = {},
) {
  const queries: string[] = [],
    bindings: unknown[][] = [],
    results: Database.RunResult[] = []
  const restores: (() => void)[] = []
  let thrown: unknown
  const prepare = db.prepare.bind(db)
  const spy = vi.spyOn(db, 'prepare').mockImplementation((query) => {
    if (!/^\s*(?:insert into site_configs|with ["`]?site_create_values)/i.test(query))
      return prepare(query)
    queries.push(query)
    try {
      hit('prepare')
      const stmt = prepare(query),
        run = stmt.run.bind(stmt)
      options.afterPrepare?.()
      if (options.suppressResult) {
        Object.defineProperty(stmt, 'run', {
          configurable: true,
          value: (...args: unknown[]) => {
            hit('run')
            bindings.push(args)
            run(...args)
            return undefined
          },
        })
      } else {
        const step = vi.spyOn(stmt, 'run').mockImplementation((...args: unknown[]) => {
          bindings.push(args)
          try {
            hit('run')
            const native = run(...args)
            const result = options.result ? options.result(native) : native
            results.push(result)
            return result
          } catch (error) {
            thrown = error
            throw error
          }
        })
        restores.push(() => step.mockRestore())
      }
      return stmt
    } catch (error) {
      thrown = error
      throw error
    }
  })
  return {
    queries,
    bindings,
    results,
    thrown: () => thrown,
    restore() {
      spy.mockRestore()
      restores.forEach((restore) => restore())
    },
  }
}

function assertVector(tracking: ReturnType<typeof track>, expected: unknown[]) {
  expect(tracking.queries).toHaveLength(1)
  expect(tracking.queries[0]?.match(/\?/g)).toHaveLength(14)
  expect(tracking.bindings).toHaveLength(1)
  expect(tracking.bindings[0]).toHaveLength(14)
  expected.forEach((value, index) =>
    expect(Object.is(value, tracking.bindings[0]?.[index])).toBe(true),
  )
}

function trackedInput(
  hit: Scenario['hit'],
  value?: (key: string, count: number, original: unknown) => unknown,
): Input {
  const input = draft(),
    source = draft()
  for (const [key, original] of Object.entries(source)) {
    let count = 0
    Object.defineProperty(input, key, {
      enumerable: true,
      configurable: true,
      get() {
        hit(`${key}:${++count}`)
        return value ? value(key, count, original) : key === 'id' ? '' : original
      },
    })
  }
  Object.defineProperty(input, 'isBuiltin', {
    get() {
      throw new Error('Unexpected isBuiltin access')
    },
  })
  return input
}

function call(create: typeof service.createSite, data: unknown): unknown {
  return Reflect.apply(create, undefined, [data])
}

function incoming(id: string): SiteConfigData {
  return { ...draft({ id }), isBuiltin: false }
}

// Node-hosted behavioral tests; dedicated Electron execution is a separate acceptance gate.
describe('site creation service ordering against the frozen original', () => {
  it('preserves full payload, all fields, exact14 bindings, event and captured id', () => {
    compare(({ db, create, hit, trace, events }) => {
      const tracking = track(db, hit)
      try {
        expect(create(draft())).toBe('site')
        assertVector(tracking, argumentsOf(values()))
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(['db', 'clock', 'prepare', 'run', 'emit', 'event:false'])
      expect(events).toEqual([TOPIC])
      expect(db.prepare('SELECT * FROM site_configs').get()).toEqual({
        id: 'site',
        name: 'Synthetic',
        domains_json: '["example.test"]',
        home_url: 'https://example.test',
        enabled: 1,
        problem_url_patterns_json: '["/problem"]',
        submit_url_patterns_json: '["/submit"]',
        login_url_patterns_json: '["/login"]',
        login_username_selectors_json: '["#username"]',
        login_password_selectors_json: '["#password"]',
        cookie_policy: 'session-only',
        adapter: 'synthetic',
        is_builtin: 0,
        created_at: NOW,
        updated_at: NOW,
        deleted_at: null,
      })
    })
  })

  it('keeps every getter and JSON argument after eager preparation', () => {
    compare(({ db, create, hit, trace }) => {
      const input = trackedInput(hit)
      const tracking = track(db, hit)
      try {
        expect(create(input)).toBe(UUID)
        assertVector(tracking, argumentsOf(values({ id: UUID })))
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(ORDER)
    })
  })

  it.each(ORDER.filter((stage) => stage !== 'event:false'))(
    'retains fault identity and exact stage %s',
    (stage) => {
      const error = new Error(stage)
      compare(({ db, create, hit, trace, events, failAt }) => {
        failAt(stage, error)
        const tracking = track(db, hit)
        let result: Result
        try {
          result = attempt(() => create(trackedInput(hit)))
        } finally {
          tracking.restore()
        }
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
        expect(trace).toEqual(ORDER.slice(0, ORDER.indexOf(stage) + 1))
        expect(events).toEqual([])
        expect(db.prepare('SELECT count(*) count FROM site_configs').get()).toEqual({
          count: stage === 'emit' ? 1 : 0,
        })
        return comparable(result)
      })
    },
  )

  it.each([null, undefined])('acquires db/clock before malformed input %s fails', (input) => {
    compare(({ create, trace, events }) => {
      const result = attempt(() => call(create, input))
      expect(result.ok).toBe(false)
      expect(trace).toEqual(['db', 'clock'])
      expect(events).toEqual([])
      return comparable(result)
    })
  })

  it.each(['', null, undefined, false, 0, NaN])('retains falsey ID UUID fallback %#', (id) => {
    compare(({ create, trace }) => {
      expect(call(create, { ...draft(), id })).toBe(UUID)
      expect(trace).toEqual(['db', 'clock', 'uuid', 'emit', 'event:false'])
    })
  })

  it.each(['site', ' ', '\0', '\ud800', 'emoji-\u{1f600}', 42, Buffer.from('raw-id')])(
    'returns captured truthy ID rather than stored affinity/UTF8 value %#',
    (id) => {
      compare(({ db, create, trace }) => {
        expect(call(create, { ...draft(), id })).toBe(id)
        expect(trace.includes('uuid')).toBe(false)
        return db.prepare('SELECT id,typeof(id) type FROM site_configs').get()
      })
    },
  )

  it.each([false, 0, '', null, undefined, true, [], {}, 'false'])(
    'keeps service enabled truthiness %#',
    (enabled) => {
      compare(({ db, create }) => {
        expect(call(create, { ...draft(), enabled })).toBe('site')
        expect(db.prepare('SELECT enabled FROM site_configs').get()).toEqual({
          enabled: enabled ? 1 : 0,
        })
      })
    },
  )

  it.each(optional)('preserves conditional second read and undefined JSON in %s', (field) => {
    compare(({ db, create, hit, trace }) => {
      const input = trackedInput(hit, (key, count, value) =>
        key === field && count === 2 ? undefined : key === 'id' ? '' : value,
      )
      const tracking = track(db, hit)
      try {
        expect(create(input)).toBe(UUID)
        expect(tracking.bindings[0]?.[optional.indexOf(field) + 5]).toBeUndefined()
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(ORDER)
    })
  })

  it.each(optional)('does not read falsey optional %s twice', (field) => {
    compare(({ db, create, hit, trace }) => {
      const input = trackedInput(hit, (key, _count, value) =>
        key === field ? null : key === 'id' ? '' : value,
      )
      const tracking = track(db, hit)
      try {
        expect(create(input)).toBe(UUID)
        expect(tracking.bindings[0]?.[optional.indexOf(field) + 5]).toBeNull()
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(ORDER.filter((stage) => stage !== `${field}:2`))
    })
  })

  it.each(['omitted', 'empty-arrays', 'nullish', 'empty-strings'] as const)(
    'retains minimal optional and cookie/adapter %s handling',
    (mode) => {
      compare(({ db, create }) => {
        const input: Record<string, unknown> = {
          id: 'site',
          name: 'Minimal',
          domains: [],
          homeUrl: 'url',
          enabled: false,
        }
        if (mode === 'empty-arrays') for (const field of optional) input[field] = []
        if (mode === 'nullish') {
          input.cookiePolicy = null
          input.adapter = undefined
        }
        if (mode === 'empty-strings') {
          input.cookiePolicy = ''
          input.adapter = ''
        }
        expect(call(create, input)).toBe('site')
        expect(
          db
            .prepare(
              'SELECT domains_json,problem_url_patterns_json,login_url_patterns_json,cookie_policy,adapter FROM site_configs',
            )
            .get(),
        ).toEqual({
          domains_json: '[]',
          problem_url_patterns_json: mode === 'empty-arrays' ? '[]' : null,
          login_url_patterns_json: mode === 'empty-arrays' ? '[]' : null,
          cookie_policy: mode === 'empty-strings' ? '' : null,
          adapter: mode === 'empty-strings' ? '' : null,
        })
      })
    },
  )

  it('keeps explicit undefined returned by optional toJSON without default substitution', () => {
    compare(({ db, create, hit }) => {
      let calls = 0
      const input = {
        ...draft(),
        loginUrlPatterns: {
          toJSON() {
            calls++
            return undefined
          },
        },
      }
      const tracking = track(db, hit)
      try {
        expect(call(create, input)).toBe('site')
        expect(tracking.bindings[0]?.[7]).toBeUndefined()
        expect(calls).toBe(1)
      } finally {
        tracking.restore()
      }
      expect(db.prepare('SELECT login_url_patterns_json FROM site_configs').get()).toEqual({
        login_url_patterns_json: null,
      })
    })
  })

  it('serializes changing second values and array toJSON without normalization', () => {
    compare(({ db, create, hit, trace }) => {
      const input = trackedInput(hit, (key, count, value) => {
        if (key === 'domains')
          return [
            {
              toJSON() {
                hit('domain-json')
                return 'retained.test'
              },
            },
          ]
        if (count === 2) return [`changed:${key}`]
        return key === 'id' ? 'site' : value
      })
      const tracking = track(db, hit)
      try {
        expect(create(input)).toBe('site')
      } finally {
        tracking.restore()
      }
      expect(trace.indexOf('domain-json')).toBeGreaterThan(trace.indexOf('prepare'))
      expect(
        db.prepare('SELECT domains_json,login_url_patterns_json FROM site_configs').get(),
      ).toEqual({
        domains_json: '["retained.test"]',
        login_url_patterns_json: '["changed:loginUrlPatterns"]',
      })
    })
  })

  it.each(['domains', ...optional])(
    'preserves late %s serialization error before invalid raw name binding',
    (field) => {
      const error = new Error('JSON sentinel')
      compare(({ db, create, hit, trace, events }) => {
        const input = {
          ...draft(),
          name: {},
          [field]: {
            toJSON() {
              hit('json')
              throw error
            },
          },
        }
        const tracking = track(db, hit)
        let result: Result
        try {
          result = attempt(() => call(create, input))
        } finally {
          tracking.restore()
        }
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
        expect(trace).toEqual(['db', 'clock', 'prepare', 'json'])
        expect(events).toEqual([])
      })
    },
  )

  it.each(['cycle', 'bigint', 'undefined'] as const)('retains domains JSON %s behavior', (mode) => {
    compare(({ db, create, hit, trace, events }) => {
      const cycle: unknown[] = []
      cycle.push(cycle)
      const domains = mode === 'cycle' ? cycle : mode === 'bigint' ? 1n : undefined
      const tracking = track(db, hit)
      let result: Result
      try {
        result = attempt(() => call(create, { ...draft(), domains }))
      } finally {
        tracking.restore()
      }
      expect(result.ok).toBe(false)
      expect(trace.includes('run')).toBe(mode === 'undefined')
      expect(events).toEqual([])
      return comparable(result)
    })
  })

  it('observes prepare mutations before remaining getters and never reads input after event', () => {
    compare(({ db, create, hit }) => {
      const input = draft()
      const tracking = track(db, hit, {
        afterPrepare() {
          input.name = 'prepared-name'
        },
      })
      const off = changes.subscribeDataChanges(() => {
        input.id = 'mutated-id'
      })
      try {
        expect(create(input)).toBe('site')
      } finally {
        off()
        tracking.restore()
      }
      expect(input.id).toBe('mutated-id')
      expect(db.prepare('SELECT id,name FROM site_configs').get()).toEqual({
        id: 'site',
        name: 'prepared-name',
      })
    })
  })

  it.each(['undefined', 'throwing-getters'] as const)(
    'ignores the entire %s mutation result',
    (mode) => {
      compare(({ db, create, hit, events }) => {
        const tracking = track(db, hit, {
          suppressResult: mode === 'undefined',
          result: () => ({
            get changes(): number {
              throw new Error('changes must not be read')
            },
            get lastInsertRowid(): number {
              throw new Error('rowid must not be read')
            },
          }),
        })
        try {
          expect(create(draft())).toBe('site')
        } finally {
          tracking.restore()
        }
        expect(events).toEqual([TOPIC])
        expect(db.prepare('SELECT count(*) count FROM site_configs').get()).toEqual({ count: 1 })
      })
    },
  )
})

describe('site create eager helper raw contract', () => {
  it('returns the exact result, preserves14raw args and reuses only its supplied prepared handle', () => {
    compare(({ db, prepare, hit, trace, events }) => {
      const tracking = track(db, hit)
      try {
        const prepared = prepare(db)
        expect(trace).toEqual(['prepare'])
        const result = prepared.run(values())
        expect(result).toBe(tracking.results[0])
        expect(Object.getOwnPropertyDescriptors(result)).toEqual(
          Object.getOwnPropertyDescriptors(tracking.results[0]),
        )
        assertVector(tracking, argumentsOf(values()))
        prepared.run(values({ id: 'second' }))
        expect(tracking.queries).toHaveLength(1)
        expect(tracking.bindings).toHaveLength(2)
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(['prepare', 'run', 'run'])
      expect(events).toEqual([])
    })
  })

  it.each(['undefined', 'throwing-getters'] as const)(
    'returns original controlled helper result %s untouched',
    (mode) => {
      compare(({ db, prepare, hit }) => {
        const tracking = track(db, hit, {
          suppressResult: mode === 'undefined',
          result: () => ({
            get changes(): number {
              throw new Error('changes must not be read')
            },
            get lastInsertRowid(): number {
              throw new Error('rowid must not be read')
            },
          }),
        })
        try {
          const result = prepare(db).run(values())
          expect(result).toBe(mode === 'undefined' ? undefined : tracking.results[0])
        } finally {
          tracking.restore()
        }
      })
    },
  )

  it.each([
    0,
    -1,
    1.5,
    Number.MAX_SAFE_INTEGER + 1,
    'raw-time',
    Buffer.from('clock'),
    null,
    undefined,
  ])('forwards raw clock %# twice without encoder/default', (now) => {
    compare(({ db, prepare, hit, events }) => {
      const tracking = track(db, hit)
      const payload = { ...values(), now }
      let result: Result
      try {
        const prepared = prepare(db)
        result = attempt(() => Reflect.apply(prepared.run, prepared, [payload]))
        const args = argumentsOf(values())
        args[12] = now
        args[13] = now
        assertVector(tracking, args)
        if (now === null || now === undefined) expect(result.ok).toBe(false)
        else expect(result.ok).toBe(true)
      } finally {
        tracking.restore()
      }
      expect(events).toEqual([])
      return comparable(result)
    })
  })

  it('preserves shared raw container identity at both captured clock positions', () => {
    compare(({ db, prepare, hit }) => {
      const now: unknown[] = []
      const input = { ...values(), loginUrlPatternsJson: ['login', 'username', 'password'], now }
      const tracking = track(db, hit)
      try {
        const prepared = prepare(db)
        expect(Reflect.apply(prepared.run, prepared, [input])).toHaveProperty('changes', 1)
        const args = argumentsOf(values())
        args[7] = input.loginUrlPatternsJson
        args[12] = now
        args[13] = now
        assertVector(tracking, args)
      } finally {
        tracking.restore()
      }
      expect(db.prepare('SELECT is_builtin,created_at,updated_at FROM site_configs').get()).toEqual(
        {
          is_builtin: 0,
          created_at: 'session-only',
          updated_at: 'synthetic',
        },
      )
    })
  })

  it('preserves safe-integer result mode rather than rebuilding RunResult', () => {
    compare(({ db, prepare, hit }) => {
      db.defaultSafeIntegers(true)
      db.prepare(
        "INSERT INTO site_configs(rowid,id,name,domains_json,home_url,created_at,updated_at) VALUES (?,'large','large','[]','url',0,0)",
      ).run(9007199254740992n)
      const tracking = track(db, hit)
      try {
        const result = prepare(db).run(values())
        expect(result).toBe(tracking.results[0])
        expect(result.lastInsertRowid).toBe(9007199254740993n)
      } finally {
        tracking.restore()
      }
    })
  })

  it.each(['prepare', 'run'] as const)('retains helper %s thrown identity', (stage) => {
    const error = new Error(`helper-${stage}`)
    compare(({ db, prepare, hit, failAt, trace }) => {
      failAt(stage, error)
      const tracking = track(db, hit)
      try {
        const result = attempt(() => prepare(db).run(values()))
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
        expect(result.error).toBe(tracking.thrown())
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(stage === 'prepare' ? ['prepare'] : ['prepare', 'run'])
    })
  })

  it('uses replacements after close and does not reacquire for explicit alternate handles', () => {
    compare(({ db, prepare, create, replaceDb, trace }) => {
      expect(create(draft())).toBe('site')
      const prepared = prepare(db)
      db.close()
      const closed = comparable(attempt(() => prepared.run(values({ id: 'closed' }))))
      const next = initialize()
      replaceDb(next)
      expect(create(draft({ id: 'replacement' }))).toBe('replacement')
      const before = [...trace]
      expect(prepare(next).run(values({ id: 'explicit' })).changes).toBe(1)
      expect(trace).toEqual(before)
      return closed
    })
  })
})

describe('Node-hosted site create transaction and caller parity', () => {
  it('retains all BEFORE/AFTER NEW values and the baseline deleted_atNULL', () => {
    compare(({ db, create }) => {
      for (const timing of ['BEFORE', 'AFTER'])
        db.exec(`CREATE TRIGGER proof_${timing}
        ${timing} INSERT ON site_configs BEGIN INSERT INTO proof_audit VALUES
        ('${timing}',NEW.id,NEW.is_builtin,NEW.created_at,NEW.updated_at,NEW.deleted_at,NEW.login_url_patterns_json); END`)
      expect(create(draft())).toBe('site')
      expect(db.prepare('SELECT * FROM proof_audit').all()).toEqual(
        ['BEFORE', 'AFTER'].map((phase) => ({
          phase,
          id: 'site',
          builtin: 0,
          created: NOW,
          updated: NOW,
          deleted: null,
          login: '["/login"]',
        })),
      )
    })
  })

  it.each(['IGNORE', 'FAIL', 'ABORT'])(
    'retains %s audit/error/unconditional-success-event semantics',
    (mode) => {
      compare(({ db, create, events }) => {
        db.exec(`CREATE TRIGGER proof_before BEFORE INSERT ON site_configs BEGIN
        INSERT INTO proof_audit(phase) VALUES ('attempt');
        SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'create sentinel'"}); END`)
        const result = attempt(() => create(draft()))
        expect(result.ok).toBe(mode === 'IGNORE')
        if (result.ok) expect(result.value).toBe('site')
        expect(events).toEqual(mode === 'IGNORE' ? [TOPIC] : [])
        expect(db.prepare('SELECT count(*) count FROM site_configs').get()).toEqual({ count: 0 })
        expect(db.prepare('SELECT count(*) count FROM proof_audit').get()).toEqual({
          count: mode === 'ABORT' ? 0 : 1,
        })
        return comparable(result)
      })
    },
  )

  it('keeps existing row and topic on later collision and query_only failure', () => {
    compare(({ db, create, events }) => {
      expect(create(draft())).toBe('site')
      const collision = attempt(() => create(draft({ name: 'must not replace' })))
      expect(collision.ok).toBe(false)
      db.pragma('query_only=ON')
      const denied = attempt(() => create(draft({ id: 'denied' })))
      expect(denied.ok).toBe(false)
      expect(events).toEqual([TOPIC])
      expect(db.prepare('SELECT name FROM site_configs').get()).toEqual({ name: 'Synthetic' })
      return [comparable(collision), comparable(denied)]
    })
  })

  it.each(['commit', 'rollback', 'savepoint', 'failed-commit'])(
    'preserves caller-owned %s scopes',
    (mode) => {
      compare(({ db, create, events }) => {
        db.exec(
          'CREATE TABLE proof_parent(id TEXT PRIMARY KEY); CREATE TABLE proof_child(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED)',
        )
        const result = attempt(() =>
          changes.withDataChangeTransaction(() =>
            db.transaction(() => {
              create(draft())
              expect(events).toEqual([])
              if (mode === 'rollback') throw new Error('rollback sentinel')
              if (mode === 'failed-commit') db.exec("INSERT INTO proof_child VALUES ('missing')")
              if (mode === 'savepoint') {
                const nested = attempt(() =>
                  changes.withDataChangeTransaction(() =>
                    db.transaction(() => {
                      create(draft({ id: 'inner' }))
                      throw new Error('savepoint sentinel')
                    })(),
                  ),
                )
                expect(nested.ok).toBe(false)
                create(draft({ id: 'kept' }))
              }
            })(),
          ),
        )
        const failed = mode === 'rollback' || mode === 'failed-commit'
        expect(result.ok).toBe(!failed)
        expect(events).toEqual(failed ? [] : [TOPIC])
        expect(db.prepare('SELECT id FROM site_configs ORDER BY id').all()).toEqual(
          failed ? [] : mode === 'savepoint' ? [{ id: 'kept' }, { id: 'site' }] : [{ id: 'site' }],
        )
        if (mode === 'failed-commit') {
          assert.ok(!result.ok)
          expect(result.error).toHaveProperty('code', 'SQLITE_CONSTRAINT_FOREIGNKEY')
        }
        return comparable(result)
      })
    },
  )

  it('isolates throwing listeners and preserves reentrant visibility/captured ID', () => {
    compare(({ db, create }) => {
      const input = draft(),
        seen: unknown[] = []
      const off = changes.subscribeDataChanges(() => {
        seen.push(db.prepare('SELECT id FROM site_configs ORDER BY id').all())
        input.id = 'mutated'
        if (seen.length === 1) create(draft({ id: 'nested' }))
      })
      let failures = 0
      const throwing = changes.subscribeDataChanges(() => {
        failures++
        throw new Error('listener')
      })
      let returned: string
      try {
        returned = create(input)
      } finally {
        throwing()
        off()
      }
      expect(returned).toBe('site')
      expect(failures).toBe(2)
      expect(seen).toEqual([[{ id: 'site' }], [{ id: 'nested' }, { id: 'site' }]])
    })
  })

  it('uses actual confirmImport create branch with collision/IGNORE/partial failure and builtin guard', () => {
    compare(({ db, create, confirm, events }) => {
      create(draft({ id: 'builtin' }))
      db.exec("UPDATE site_configs SET is_builtin=1 WHERE id='builtin'")
      events.length = 0
      db.exec(
        "CREATE TRIGGER ignore_specific BEFORE INSERT ON site_configs WHEN NEW.id='ignored' BEGIN SELECT RAISE(IGNORE); END",
      )
      const sites = [
        incoming('new'),
        incoming('new'),
        incoming('builtin'),
        incoming('bad'),
        incoming('ignored'),
        incoming('after'),
      ]
      Object.defineProperty(sites[0], 'isBuiltin', {
        get() {
          throw new Error('create must not read import flag')
        },
      })
      Object.defineProperty(sites[3], 'name', {
        get() {
          throw new Error('skip failed create')
        },
      })
      expect(confirm(sites, [])).toEqual({ imported: 3, overwritten: 0 })
      expect(events).toEqual([TOPIC, TOPIC, TOPIC])
      expect(db.prepare('SELECT id,is_builtin FROM site_configs ORDER BY id').all()).toEqual([
        { id: 'after', is_builtin: 0 },
        { id: 'builtin', is_builtin: 1 },
        { id: 'new', is_builtin: 0 },
      ])
      expect(confirm([incoming('builtin')], ['builtin'])).toEqual({ imported: 0, overwritten: 0 })
      expect(confirm([{ ...incoming('new'), name: 'updated' }], ['new'])).toEqual({
        imported: 0,
        overwritten: 1,
      })
      expect(db.prepare("SELECT name FROM site_configs WHERE id='new'").get()).toEqual({
        name: 'updated',
      })
    })
  })

  it.each(['outer-id', 'includes', 'inner-id'] as const)(
    'preserves actual import %s catch boundary',
    (mode) => {
      const error = new Error(mode)
      compare(({ confirm, trace, events }) => {
        const site = incoming('site'),
          ids: string[] = []
        let reads = 0
        Object.defineProperty(site, 'id', {
          get() {
            trace.push(`import-id:${++reads}`)
            if (mode === 'outer-id' || (mode === 'inner-id' && reads === 2)) throw error
            return 'site'
          },
        })
        if (mode === 'includes')
          ids.includes = () => {
            trace.push('includes')
            throw error
          }
        const result = attempt(() => confirm([site, incoming('after')], ids))
        if (mode === 'inner-id') {
          expect(result).toEqual({ ok: true, value: { imported: 1, overwritten: 0 } })
          expect(events).toEqual([TOPIC])
        } else {
          assert.ok(!result.ok)
          expect(result.error).toBe(error)
          expect(events).toEqual([])
        }
        return comparable(result)
      })
    },
  )

  it('does not catch a stored overwrite guard read error or run later imports', () => {
    compare(({ db, create, confirm, events }) => {
      create(draft({ id: 'custom' }))
      db.exec("UPDATE site_configs SET domains_json='invalid-json' WHERE id='custom'")
      events.length = 0
      const result = attempt(() => confirm([incoming('custom'), incoming('after')], ['custom']))
      expect(result.ok).toBe(false)
      expect(events).toEqual([])
      expect(db.prepare("SELECT id FROM site_configs WHERE id='after'").get()).toBeUndefined()
      return comparable(result)
    })
  })
})

describe('site create specific unsafe alternatives', () => {
  it('rejects plain values schema-order binding despite matching argument count', () => {
    const input = { ...values(), loginUrlPatternsJson: ['login', 'username', 'password'], now: [] }
    const outputs = []
    for (const unsafe of [false, true]) {
      const db = initialize()
      try {
        const prepared = unsafe
          ? createDrizzleClient(db)
              .insert(siteConfigs)
              .values({
                id: sql`${sql.placeholder('id')}`,
                name: sql`${sql.placeholder('name')}`,
                domains_json: sql`${sql.placeholder('domainsJson')}`,
                home_url: sql`${sql.placeholder('homeUrl')}`,
                enabled: sql`${sql.placeholder('enabled')}`,
                problem_url_patterns_json: sql`${sql.placeholder('problemUrlPatternsJson')}`,
                submit_url_patterns_json: sql`${sql.placeholder('submitUrlPatternsJson')}`,
                login_url_patterns_json: sql`${sql.placeholder('loginUrlPatternsJson')}`,
                login_username_selectors_json: sql`${sql.placeholder('loginUsernameSelectorsJson')}`,
                login_password_selectors_json: sql`${sql.placeholder('loginPasswordSelectorsJson')}`,
                cookie_policy: sql`${sql.placeholder('cookiePolicy')}`,
                adapter: sql`${sql.placeholder('adapter')}`,
                is_builtin: sql`0`,
                created_at: sql`${sql.placeholder('now')}`,
                updated_at: sql`${sql.placeholder('now')}`,
              })
              .prepare()
          : prepareCreateSiteInsert(db)
        expect(Reflect.apply(prepared.run, prepared, [input])).toHaveProperty('changes', 1)
        outputs.push(db.prepare('SELECT * FROM site_configs').get())
      } finally {
        db.close()
      }
    }
    expect(outputs[1]).not.toEqual(outputs[0])
  })

  it('detects early evaluation before preparation using competing failures', () => {
    const error = new Error('prepare sentinel')
    compare(({ db, create, hit, failAt }) => {
      const input = {
        ...draft(),
        get name(): string {
          throw new Error('getter sentinel')
        },
      }
      const tracking = track(db, hit)
      failAt('prepare', error)
      try {
        const result = attempt(() => create(input))
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
        const unsafe = attempt(() => {
          const name = input.name
          return prepareCreateSiteInsert(db).run(values({ name }))
        })
        assert.ok(!unsafe.ok)
        expect(unsafe.error).not.toBe(error)
        expect(unsafe.error).toHaveProperty('message', 'getter sentinel')
      } finally {
        tracking.restore()
      }
    })
  })

  it('detects cached optional getters and nullish fallback using actual service', () => {
    compare(({ db, create }) => {
      let reads = 0
      const input = draft({ id: '' })
      Object.defineProperty(input, 'loginUrlPatterns', {
        get() {
          return ++reads === 1 ? ['/first'] : ['/second']
        },
      })
      expect(create(input)).toBe(UUID)
      expect(reads).toBe(2)
      expect(db.prepare('SELECT login_url_patterns_json FROM site_configs').get()).toEqual({
        login_url_patterns_json: '["/second"]',
      })
      reads = 0
      const cached = input.loginUrlPatterns
      expect(cached ? JSON.stringify(cached) : null).toBe('["/first"]')
      expect(input.id ?? UUID).toBe('')
    })
  })
})
