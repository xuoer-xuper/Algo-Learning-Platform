import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { eq, sql } from 'drizzle-orm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import * as service from '../../electron/db/repositories/site/crud'
import { confirmImportSites } from '../../electron/db/repositories/site/importExport'
import {
  prepareSiteUpdate,
  type UpdateSiteValues,
} from '../../electron/db/repositories/site/update'
import type { SiteConfigData } from '../../electron/db/repositories/site/types'
import { nowMillis } from '../../electron/shared/time'
import * as changes from '../../electron/shared/dataEvents'
import type { DataChangedPayload } from '../../src/shared/types/data'
import { createDrizzleClient } from '../../src/main/db/client'
import { siteConfigs } from '../../src/main/db/schema'
import {
  oldPrepareSiteUpdate,
  createOriginalSiteService,
  createOriginalImportCaller,
} from './site-update-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const NOW = 1768443630123
const TOPIC = { tables: ['sites'] }
const optional = [
  'problemUrlPatterns',
  'submitUrlPatterns',
  'loginUrlPatterns',
  'loginUsernameSelectors',
  'loginPasswordSelectors',
] as const
const targets = [
  'name',
  'domains_json',
  'home_url',
  'enabled',
  'problem_url_patterns_json',
  'submit_url_patterns_json',
  'login_url_patterns_json',
  'login_username_selectors_json',
  'login_password_selectors_json',
  'cookie_policy',
  'adapter',
  'updated_at',
]
type Result = { ok: true; value: unknown } | { ok: false; error: unknown }
type Scenario = {
  db: Database.Database
  update: typeof service.updateSite
  detail: typeof service.getSiteById
  prepare: typeof prepareSiteUpdate
  confirm: typeof confirmImportSites
  trace: string[]
  events: DataChangedPayload[]
  hit: (stage: string) => void
  failAt: (stage: string, error: unknown) => void
  replaceDb: (next: Database.Database) => void
}

afterEach(() => vi.restoreAllMocks())

function values(patch: Partial<UpdateSiteValues> = {}): UpdateSiteValues {
  return {
    name: 'Changed',
    domainsJson: '["changed.test"]',
    homeUrl: 'https://changed.test',
    enabled: 0,
    problemUrlPatternsJson: '["/p"]',
    submitUrlPatternsJson: '["/s"]',
    loginUrlPatternsJson: '["/l"]',
    loginUsernameSelectorsJson: '["#u"]',
    loginPasswordSelectorsJson: '["#p"]',
    cookiePolicy: 'changed-cookie',
    adapter: 'changed-adapter',
    now: NOW,
    id: 'site',
    ...patch,
  }
}
function draft(patch: Partial<SiteConfigData> = {}): SiteConfigData {
  return {
    id: 'site',
    name: 'Changed',
    domains: ['changed.test'],
    homeUrl: 'https://changed.test',
    enabled: false,
    problemUrlPatterns: ['/p'],
    submitUrlPatterns: ['/s'],
    loginUrlPatterns: ['/l'],
    loginUsernameSelectors: ['#u'],
    loginPasswordSelectors: ['#p'],
    cookiePolicy: 'changed-cookie',
    adapter: 'changed-adapter',
    isBuiltin: false,
    ...patch,
  }
}
function vector(input: UpdateSiteValues): unknown[] {
  return [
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
    input.id,
  ]
}
function diagnostic(
  input: UpdateSiteValues,
  key: keyof UpdateSiteValues,
  value: unknown,
): UpdateSiteValues {
  return new Proxy(input, {
    get(target, property, receiver) {
      return property === key ? value : Reflect.get(target, property, receiver)
    },
  })
}
function call(update: typeof service.updateSite, id: unknown, data: unknown): unknown {
  return Reflect.apply(update, undefined, [id, data])
}
function seed(db: Database.Database, id = 'site', builtin = 0) {
  db.prepare(
    `INSERT INTO site_configs(id,name,domains_json,home_url,enabled,problem_url_patterns_json,submit_url_patterns_json,
    cookie_policy,adapter,is_builtin,created_at,updated_at,deleted_at,login_url_patterns_json,login_username_selectors_json,login_password_selectors_json)
    VALUES(?,?,'[ "stored.test", 4, "" ]','https://stored.test',1,'["/oldp"]',NULL,'session-only','synthetic',?,11,12,NULL,'["/login"]','["#user"]','["#password"]')`,
  ).run(id, builtin ? 'Builtin' : 'Before', builtin)
}
function initialize() {
  const db = new Database(':memory:')
  db.exec(baseline)
  db.pragma('foreign_keys=ON')
  db.exec(
    'CREATE TABLE proof_audit(phase TEXT,id,name,enabled,builtin,created,updated,deleted,domains,login)',
  )
  seed(db)
  seed(db, 'builtin', 1)
  db.exec(`INSERT INTO site_credentials(id,site_id,username,secret_envelope,created_at,updated_at,deleted_at)
    VALUES('credential','site','synthetic',NULL,1,1,9);
    INSERT INTO user_scripts(id,name,match_urls_json,code,created_at,updated_at,site_ids_json)
    VALUES('script','Synthetic','[]','// inert',1,1,'["site"]')`)
  return db
}
function snapshot(db: Database.Database) {
  const tables = db
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name",
    )
    .all()
  const columns = db
    .prepare<[], { name: string }>("SELECT name FROM pragma_table_info('site_configs')")
    .all()
  return {
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    tables: tables.map(({ name }) => ({
      name,
      rows: db.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}"`).all(),
    })),
    storage: db
      .prepare(
        `SELECT ${columns.map(({ name }) => `typeof("${name}") AS "${name}"`).join(',')} FROM site_configs`,
      )
      .all(),
    counters: db.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    columns,
    inTransaction: db.inTransaction,
  }
}
function attempt(operation: () => unknown): Result {
  try {
    return { ok: true, value: operation() }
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
function compare(operation: (scenario: Scenario) => unknown) {
  const observations = []
  for (const original of [true, false]) {
    const db = initialize(),
      handles = new Set([db])
    let current = db,
      calls = 0
    let fault: { stage: string; error: unknown } | undefined
    const trace: string[] = [],
      events: DataChangedPayload[] = []
    const hit = (stage: string) => {
      trace.push(stage)
      if (fault?.stage === stage) throw fault.error
    }
    const provider = vi.spyOn(connection, 'getDb').mockImplementation(() => {
      hit(`db:${++calls}`)
      return current
    })
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
      hit('clock')
      return NOW
    })
    const emitOriginal = changes.emitDataChanged
    const emit = vi.spyOn(changes, 'emitDataChanged').mockImplementation((tables) => {
      hit('emit')
      emitOriginal(tables)
    })
    const off = changes.subscribeDataChanges((payload) => {
      events.push(payload)
      trace.push(`event:${current.inTransaction}`)
    })
    const boundary = original
      ? createOriginalSiteService({
          getDb: connection.getDb,
          nowMillis,
          emitDataChanged: changes.emitDataChanged,
        })
      : service
    const confirm = original
      ? createOriginalImportCaller({
          createSite: service.createSite,
          getSiteById: boundary.getSiteById,
          updateSite: boundary.updateSite,
        })
      : confirmImportSites
    try {
      const result = operation({
        db,
        update: boundary.updateSite,
        detail: boundary.getSiteById,
        prepare: original ? oldPrepareSiteUpdate : prepareSiteUpdate,
        confirm,
        trace,
        events,
        hit,
        failAt(stage, error) {
          fault = { stage, error }
        },
        replaceDb(next) {
          handles.add(next)
          current = next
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
    beforePrepare?: () => void
    afterDetail?: () => void
    beforeRun?: () => void
    transformResult?: (native: Database.RunResult) => Database.RunResult
    suppressResult?: boolean
  } = {},
) {
  const entries: { kind: string; query: string; calls: unknown[][] }[] = []
  const results: Database.RunResult[] = []
  let inside = false,
    thrown: unknown
  const prepare = db.prepare.bind(db)
  const spy = vi.spyOn(db, 'prepare').mockImplementation((query) => {
    const kind =
      /^\s*select\b/i.test(query) && query.includes('site_configs')
        ? 'detail'
        : /^\s*(?:update site_configs|with ["`]?site_update_values)/i.test(query)
          ? 'write'
          : null
    if (inside || !kind) return prepare(query)
    const entry: { kind: string; query: string; calls: unknown[][] } = { kind, query, calls: [] }
    entries.push(entry)
    inside = true
    try {
      hit(`${kind}-prepare`)
      if (kind === 'write') options.beforePrepare?.()
      const statement = prepare(query)
      if (kind === 'detail') {
        const get = statement.get.bind(statement)
        vi.spyOn(statement, 'get').mockImplementation((...args: unknown[]) => {
          entry.calls.push(args)
          inside = true
          try {
            hit('detail-get')
            const row = get(...args)
            options.afterDetail?.()
            return row
          } catch (error) {
            thrown = error
            throw error
          } finally {
            inside = false
          }
        })
      } else {
        const run = statement.run.bind(statement)
        const execute = (...args: unknown[]) => {
          entry.calls.push(args)
          inside = true
          try {
            hit('write-run')
            options.beforeRun?.()
            const native = run(...args),
              result = options.transformResult ? options.transformResult(native) : native
            results.push(result)
            return options.suppressResult ? undefined : result
          } catch (error) {
            thrown = error
            throw error
          } finally {
            inside = false
          }
        }
        Object.defineProperty(statement, 'run', { configurable: true, value: execute })
      }
      return statement
    } catch (error) {
      thrown = error
      throw error
    } finally {
      inside = false
    }
  })
  return { entries, results, thrown: () => thrown, restore: () => spy.mockRestore() }
}
function assertVector(tracking: ReturnType<typeof track>, expected: unknown[]) {
  const writes = tracking.entries.filter((entry) => entry.kind === 'write')
  expect(writes).toHaveLength(1)
  expect(writes[0]?.query.match(/\?/g)).toHaveLength(13)
  expect(writes[0]?.calls).toHaveLength(1)
  expect(writes[0]?.calls[0]).toHaveLength(13)
  expected.forEach((value, index) =>
    expect(Object.is(value, writes[0]?.calls[0]?.[index])).toBe(true),
  )
}
function tracePatch(hit: Scenario['hit']): SiteConfigData {
  const input = draft()
  for (const [key, value] of Object.entries(draft()))
    Object.defineProperty(input, key, {
      enumerable: true,
      configurable: true,
      get() {
        hit(`get:${key}`)
        return value
      },
    })
  return input
}
function audit(
  db: Database.Database,
  timing: 'BEFORE' | 'AFTER',
  mode?: 'IGNORE' | 'FAIL' | 'ABORT',
) {
  db.exec(`CREATE TRIGGER proof_${timing} ${timing} UPDATE ON site_configs BEGIN
    INSERT INTO proof_audit VALUES('${timing}',NEW.id,NEW.name,NEW.enabled,NEW.is_builtin,NEW.created_at,NEW.updated_at,NEW.deleted_at,NEW.domains_json,NEW.login_url_patterns_json);
    ${mode ? `SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'update sentinel'"});` : ''} END`)
}

// Node-hosted in-memory SQLite behavior; actual Electron/native acceptance is separate.
describe('site update exact helper and current-service oracle', () => {
  it('keeps all16 cells, thirteen bindings, lifecycle and unconditional event', () => {
    compare(({ db, update, hit, trace, events }) => {
      const tracking = track(db, hit)
      try {
        expect(update('site', draft())).toBe(true)
        assertVector(tracking, vector(values()))
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual([
        'db:1',
        'clock',
        'db:2',
        'detail-prepare',
        'detail-get',
        'write-prepare',
        'write-run',
        'emit',
        'event:false',
      ])
      expect(events).toEqual([TOPIC])
      expect(db.prepare("SELECT * FROM site_configs WHERE id='site'").get()).toEqual({
        id: 'site',
        name: 'Changed',
        domains_json: '["changed.test"]',
        home_url: 'https://changed.test',
        enabled: 0,
        problem_url_patterns_json: '["/p"]',
        submit_url_patterns_json: '["/s"]',
        cookie_policy: 'changed-cookie',
        adapter: 'changed-adapter',
        is_builtin: 0,
        created_at: 11,
        updated_at: NOW,
        deleted_at: null,
        login_url_patterns_json: '["/l"]',
        login_username_selectors_json: '["#u"]',
        login_password_selectors_json: '["#p"]',
      })
    })
  })

  const order = [
    'db:1',
    'clock',
    'db:2',
    'detail-prepare',
    'detail-get',
    ...Object.keys(draft()).map((key) => `get:${key}`),
    'write-prepare',
    'write-run',
    'emit',
    'event:false',
  ]
  it('completes every spread getter including ignored keys before preparation', () => {
    compare(({ db, update, hit, trace }) => {
      const tracking = track(db, hit)
      try {
        expect(update('site', tracePatch(hit))).toBe(true)
        assertVector(tracking, vector(values()))
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(order)
    })
  })
  it.each(order.filter((stage) => stage !== 'event:false'))(
    'preserves sentinel identity at %s',
    (stage) => {
      const sentinel = new Error(stage)
      compare(({ db, update, hit, trace, failAt, events }) => {
        failAt(stage, sentinel)
        const tracking = track(db, hit)
        let result: Result
        try {
          result = attempt(() => update('site', tracePatch(hit)))
        } finally {
          tracking.restore()
        }
        assert.ok(!result.ok)
        expect(result.error).toBe(sentinel)
        expect(trace).toEqual(order.slice(0, order.indexOf(stage) + 1))
        expect(events).toEqual([])
        expect(db.prepare("SELECT name FROM site_configs WHERE id='site'").get()).toEqual({
          name: stage === 'emit' ? 'Changed' : 'Before',
        })
        return comparable(result)
      })
    },
  )
  it.each([undefined, null, 0, -1, 1.25, '123', 'raw', Buffer.from('raw'), 9223372036854775807n])(
    'preserves raw timestamp %s and native result identity',
    (now) => {
      compare(({ db, prepare, hit, events }) => {
        const input = diagnostic(values(), 'now', now),
          tracking = track(db, hit)
        let result: Result
        try {
          result = attempt(() => prepare(db).run(input))
          assertVector(tracking, vector(input))
          if (result.ok) {
            expect(result.value).toBe(tracking.results[0])
            expect(Object.getOwnPropertyDescriptors(result.value)).toEqual(
              Object.getOwnPropertyDescriptors(tracking.results[0]),
            )
          } else expect(result.error).toBe(tracking.thrown())
        } finally {
          tracking.restore()
        }
        expect(events).toEqual([])
        return comparable(result)
      })
    },
  )
  it.each([
    'name',
    'domainsJson',
    'homeUrl',
    'enabled',
    'problemUrlPatternsJson',
    'submitUrlPatternsJson',
    'loginUrlPatternsJson',
    'loginUsernameSelectorsJson',
    'loginPasswordSelectorsJson',
    'cookiePolicy',
    'adapter',
    'now',
    'id',
  ] as const)('keeps explicit undefined helper argument %s present', (key) => {
    compare(({ db, prepare, hit }) => {
      const input = diagnostic(values(), key, undefined),
        tracking = track(db, hit)
      let result: Result
      try {
        result = attempt(() => prepare(db).run(input))
        assertVector(tracking, vector(input))
      } finally {
        tracking.restore()
      }
      return comparable(result)
    })
  })
  it.each([null, undefined, '', 'missing', 'quote\'"%_', '\ud800', Buffer.from('site')])(
    'runs helper native equality for diagnostic id %s',
    (id) => {
      compare(({ db, prepare, hit }) => {
        const input = diagnostic(values(), 'id', id),
          tracking = track(db, hit)
        let result: Result
        try {
          result = attempt(() => prepare(db).run(input))
          assertVector(tracking, vector(input))
        } finally {
          tracking.restore()
        }
        return comparable(result)
      })
    },
  )
  it('preserves native array containers, reference identity and first thrown element', () => {
    const first = new Error('first element'),
      second = new Error('second element')
    compare(({ db, prepare, hit }) => {
      const seen: string[] = []
      const a = Object.defineProperty([], 0, {
        get() {
          seen.push('first')
          throw first
        },
      })
      const b = Object.defineProperty([], 0, {
        get() {
          seen.push('second')
          throw second
        },
      })
      const input = diagnostic(diagnostic(values(), 'loginUrlPatternsJson', a), 'cookiePolicy', b),
        tracking = track(db, hit)
      let result: Result
      try {
        result = attempt(() => prepare(db).run(input))
        assertVector(tracking, vector(input))
      } finally {
        tracking.restore()
      }
      assert.ok(!result.ok)
      expect(result.error).toBe(first)
      expect(seen).toEqual(['first'])
      return comparable(result)
    })
  })
  it.each(['ignore-result-getters', 'undefined-result'] as const)(
    'ignores the whole service result: %s',
    (mode) => {
      compare(({ db, update, hit, events }) => {
        const tracking = track(db, hit, {
          suppressResult: mode === 'undefined-result',
          transformResult: () => ({
            get changes(): number {
              throw new Error('changes read')
            },
            get lastInsertRowid(): number | bigint {
              throw new Error('rowid read')
            },
          }),
        })
        try {
          expect(update('site', {})).toBe(true)
        } finally {
          tracking.restore()
        }
        expect(events).toEqual([TOPIC])
      })
    },
  )
  it('returns the exact helper result even when its fields throw', () => {
    compare(({ db, prepare, hit }) => {
      const result: Database.RunResult = {
        get changes(): number {
          throw new Error('changes')
        },
        get lastInsertRowid(): number | bigint {
          throw new Error('rowid')
        },
      }
      const tracking = track(db, hit, { transformResult: () => result })
      try {
        expect(prepare(db).run(values())).toBe(result)
      } finally {
        tracking.restore()
      }
    })
  })
})

describe('site update mapping, complete spread and serialization', () => {
  it('returns missing before any patch access, but after acquisition/clock/detail', () => {
    compare(({ db, update, hit, trace, events }) => {
      const tracking = track(db, hit)
      try {
        expect(
          update(
            'missing',
            new Proxy(
              {},
              {
                ownKeys() {
                  throw new Error('must not spread')
                },
              },
            ),
          ),
        ).toBe(false)
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(['db:1', 'clock', 'db:2', 'detail-prepare', 'detail-get'])
      expect(events).toEqual([])
    })
  })
  it.each([
    'domains_json',
    'problem_url_patterns_json',
    'submit_url_patterns_json',
    'login_url_patterns_json',
    'login_username_selectors_json',
    'login_password_selectors_json',
  ])('does not repair malformed %s before mapping', (column) => {
    compare(({ db, update, hit, trace }) => {
      db.prepare(`UPDATE site_configs SET ${column}=? WHERE id='site'`).run('{bad')
      const tracking = track(db, hit)
      let result: Result
      try {
        result = attempt(() =>
          update(
            'site',
            new Proxy(draft(), {
              ownKeys() {
                throw new Error('repair attempted')
              },
            }),
          ),
        )
      } finally {
        tracking.restore()
      }
      assert.ok(!result.ok)
      expect(result.error).toBeInstanceOf(SyntaxError)
      expect(trace).not.toContain('write-prepare')
      return comparable(result)
    })
  })
  it('still canonicalizes JSON and exact numeric flags for an empty patch', () => {
    compare(({ db, update }) => {
      db.exec(
        'UPDATE site_configs SET enabled=7,problem_url_patterns_json=\'[4,"","x","x"]\',cookie_policy=\'\' WHERE id=\'site\'',
      )
      expect(update('site', {})).toBe(true)
      expect(
        db
          .prepare(
            "SELECT domains_json,enabled,problem_url_patterns_json,cookie_policy FROM site_configs WHERE id='site'",
          )
          .get(),
      ).toEqual({
        domains_json: '["stored.test",""]',
        enabled: 0,
        problem_url_patterns_json: '["","x","x"]',
        cookie_policy: '',
      })
    })
  })
  it.each(['name', 'domains', 'homeUrl', 'enabled', ...optional, 'cookiePolicy', 'adapter'])(
    'does not skip present undefined patch %s',
    (key) => {
      compare(({ update }) => comparable(attempt(() => update('site', { [key]: undefined }))))
    },
  )
  it.each([null, undefined, 'primitive', 17, false])(
    'retains native object spread for diagnostic patch %s',
    (patch) => {
      compare(({ update }) => comparable(attempt(() => call(update, 'site', patch))))
    },
  )
  it.each(optional)('reads source %s once, then uses the copied value', (key) => {
    compare(({ update, trace }) => {
      let reads = 0
      const result = update('site', {
        get [key]() {
          trace.push(`getter:${++reads}`)
          return reads === 1 ? ['/first'] : ['/wrong']
        },
      })
      expect(reads).toBe(1)
      return result
    })
  })
  it.each(['id', 'isBuiltin', 'extra', Symbol('ignored')])(
    'evaluates ignored enumerable %s before prepare',
    (key) => {
      const sentinel = new Error(String(key))
      compare(({ db, update, hit, trace }) => {
        const patch = Object.defineProperty({}, key, {
          enumerable: true,
          get() {
            hit('ignored-getter')
            throw sentinel
          },
        })
        const tracking = track(db, hit)
        let result: Result
        try {
          result = attempt(() => update('site', patch))
        } finally {
          tracking.restore()
        }
        assert.ok(!result.ok)
        expect(result.error).toBe(sentinel)
        expect(trace).not.toContain('write-prepare')
        return comparable(result)
      })
    },
  )
  it('preserves integer/string/symbol proxy enumeration and enumerable __proto__ data', () => {
    compare(({ update, trace }) => {
      const source = { '2': 'numeric', ...draft() },
        symbol = Symbol('ignored')
      Object.defineProperty(source, symbol, { enumerable: true, value: 'symbol' })
      Object.defineProperty(source, '__proto__', {
        enumerable: true,
        value: { name: 'not-prototype' },
      })
      return update(
        'site',
        new Proxy(source, {
          ownKeys(target) {
            trace.push('ownKeys')
            return Reflect.ownKeys(target)
          },
          getOwnPropertyDescriptor(target, key) {
            trace.push(`descriptor:${String(key)}`)
            return Reflect.getOwnPropertyDescriptor(target, key)
          },
          get(target, key, receiver) {
            trace.push(`get:${String(key)}`)
            return Reflect.get(target, key, receiver)
          },
        }),
      )
    })
  })
  it.each(['ownKeys', 'getOwnPropertyDescriptor', 'get'])(
    'retains throwing proxy %s identity',
    (trap) => {
      const sentinel = new Error(trap)
      compare(({ update, trace }) => {
        const result = attempt(() =>
          update(
            'site',
            new Proxy(
              { name: 'N' },
              {
                [trap]() {
                  trace.push(trap)
                  throw sentinel
                },
              },
            ),
          ),
        )
        assert.ok(!result.ok)
        expect(result.error).toBe(sentinel)
        return comparable(result)
      })
    },
  )
  it('ignores inherited/nonenumerable getters and keeps later mutations during spread', () => {
    compare(({ update, trace }) => {
      const patch = {
        get name() {
          trace.push('name')
          this.homeUrl = 'https://mutated.test'
          return 'Mutation'
        },
        homeUrl: 'https://before.test',
      }
      Object.setPrototypeOf(patch, {
        get domains() {
          throw new Error('inherited')
        },
      })
      Object.defineProperty(patch, 'adapter', {
        enumerable: false,
        get() {
          throw new Error('nonenumerable')
        },
      })
      return update('site', patch)
    })
  })
  it('keeps original id and untouched builtin/created/deleted even when spread overrides ids', () => {
    compare(({ db, update }) => {
      db.exec("UPDATE site_configs SET deleted_at=37 WHERE id='site'")
      expect(update('site', draft({ id: 'builtin', isBuiltin: true }))).toBe(true)
      expect(
        db
          .prepare("SELECT id,is_builtin,created_at,deleted_at FROM site_configs WHERE id='site'")
          .get(),
      ).toEqual({ id: 'site', is_builtin: 0, created_at: 11, deleted_at: 37 })
      expect(db.prepare("SELECT name FROM site_configs WHERE id='builtin'").get()).toEqual({
        name: 'Builtin',
      })
    })
  })
  it.each(['domains', ...optional])('keeps toJSON undefined at its original %s argument', (key) => {
    compare(({ update, trace }) =>
      comparable(
        attempt(() =>
          update('site', {
            [key]: {
              toJSON() {
                trace.push('toJSON')
                return undefined
              },
            },
          }),
        ),
      ),
    )
  })
  it.each(optional)('late %s JSON error wins over an earlier invalid native argument', (key) => {
    const sentinel = new Error('late JSON')
    compare(({ db, update, hit, trace }) => {
      const patch = {
          name: {},
          [key]: {
            toJSON() {
              hit('toJSON')
              throw sentinel
            },
          },
        },
        tracking = track(db, hit)
      let result: Result
      try {
        result = attempt(() => call(update, 'site', patch))
      } finally {
        tracking.restore()
      }
      assert.ok(!result.ok)
      expect(result.error).toBe(sentinel)
      expect(trace).toContain('write-prepare')
      expect(trace).not.toContain('write-run')
      return comparable(result)
    })
  })
  it('keeps shared nested references and element getters during ordered serialization', () => {
    compare(({ update, trace }) => {
      const later = ['/before'],
        domains = Object.defineProperty([], 0, {
          enumerable: true,
          get() {
            trace.push('element')
            return {
              toJSON() {
                trace.push('toJSON')
                later.push('/mutated')
                return 'hook.test'
              },
            }
          },
        })
      return call(update, 'site', { domains, loginPasswordSelectors: later })
    })
  })
  it.each(['circular', 'bigint'])('retains %s JSON failure after prepare', (mode) => {
    compare(({ db, update, hit, trace }) => {
      const circular: unknown[] = []
      circular.push(circular)
      const tracking = track(db, hit)
      let result: Result
      try {
        result = attempt(() =>
          call(update, 'site', { domains: mode === 'circular' ? circular : [1n] }),
        )
      } finally {
        tracking.restore()
      }
      expect(result.ok).toBe(false)
      expect(trace).toContain('write-prepare')
      expect(trace).not.toContain('write-run')
      return comparable(result)
    })
  })
})

describe('site update handles, trigger and transaction behavior', () => {
  it.each(['different', 'closed-outer', 'outer-missing', 'inner-missing'])(
    'retains outer write A and independent read B: %s',
    (mode) => {
      compare(({ db, update, replaceDb, trace, events }) => {
        const inner = initialize()
        inner.exec(
          "UPDATE site_configs SET name='Inner',domains_json='[\"inner.test\"]' WHERE id='site'",
        )
        if (mode === 'outer-missing') db.exec("DELETE FROM site_configs WHERE id='site'")
        if (mode === 'inner-missing') inner.exec("DELETE FROM site_configs WHERE id='site'")
        const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
          trace.push('clock')
          replaceDb(inner)
          if (mode === 'closed-outer') db.close()
          return NOW
        })
        let result: Result
        try {
          result = attempt(() => update('site', {}))
        } finally {
          clock.mockRestore()
        }
        if (mode === 'closed-outer') expect(result.ok).toBe(false)
        else {
          assert.ok(result.ok)
          expect(result.value).toBe(mode !== 'inner-missing')
          expect(events).toEqual(mode === 'inner-missing' ? [] : [TOPIC])
          if (mode === 'different')
            expect(db.prepare("SELECT name FROM site_configs WHERE id='site'").get()).toEqual({
              name: 'Inner',
            })
        }
        expect(
          inner.prepare("SELECT updated_at FROM site_configs WHERE id='builtin'").get(),
        ).toEqual({ updated_at: 12 })
        return comparable(result)
      })
    },
  )
  it('never caches a closed/replaced connection or a prepared statement', () => {
    compare(({ db, prepare, update, replaceDb }) => {
      const prepared = prepare(db)
      expect(prepared.run(values()).changes).toBe(1)
      expect(prepared.run(values({ name: 'Again' })).changes).toBe(1)
      db.close()
      const closed = attempt(() => prepared.run(values())),
        closedPrepare = attempt(() => prepare(db))
      expect(closed.ok).toBe(false)
      expect(closedPrepare.ok).toBe(false)
      const next = initialize()
      replaceDb(next)
      expect(update('site', { name: 'Replacement' })).toBe(true)
      return [comparable(closed), comparable(closedPrepare)]
    })
  })
  it.each(['delete', 'change', 'delete-before-run'])(
    'preserves successful post-lookup %s behavior',
    (mode) => {
      compare(({ db, update, hit, events }) => {
        const tracking = track(
          db,
          hit,
          mode === 'delete-before-run'
            ? { beforeRun: () => db.exec("DELETE FROM site_configs WHERE id='site'") }
            : {
                afterDetail: () =>
                  db.exec(
                    mode === 'delete'
                      ? "DELETE FROM site_configs WHERE id='site'"
                      : "UPDATE site_configs SET name='External' WHERE id='site'",
                  ),
              },
        )
        try {
          expect(update('site', {})).toBe(true)
        } finally {
          tracking.restore()
        }
        expect(events).toEqual([TOPIC])
        expect(db.prepare("SELECT name FROM site_configs WHERE id='site'").get()).toEqual(
          mode === 'change' ? { name: 'Before' } : undefined,
        )
      })
    },
  )
  it.each(['BEFORE', 'AFTER'] as const)(
    'captures complete OLD/NEW16 cells and types in %s trigger',
    (timing) => {
      compare(({ db, update }) => {
        const columns = db
          .prepare<[], { name: string }>("SELECT name FROM pragma_table_info('site_configs')")
          .all()
          .map((column) => column.name)
        db.exec(
          `CREATE TABLE proof_cells(phase TEXT,${['old', 'new'].flatMap((prefix) => columns.flatMap((column) => [`${prefix}_${column}`, `${prefix}_${column}_type TEXT`])).join(',')})`,
        )
        const projected = ['OLD', 'NEW'].flatMap((prefix) =>
          columns.flatMap((column) => [`${prefix}.${column}`, `typeof(${prefix}.${column})`]),
        )
        db.exec(
          `CREATE TRIGGER proof_cells_trigger ${timing} UPDATE ON site_configs BEGIN INSERT INTO proof_cells VALUES('${timing}',${projected.join(',')}); END`,
        )
        expect(update('site', draft())).toBe(true)
        const row = db.prepare<[], Record<string, unknown>>('SELECT * FROM proof_cells').get()
        assert.ok(row)
        expect(Object.keys(row)).toHaveLength(65)
        expect(row.old_name).toBe('Before')
        expect(row.new_name).toBe('Changed')
        expect(row.new_created_at).toBe(11)
        expect(row.new_login_password_selectors_json).toBe('["#p"]')
      })
    },
  )
  it('keeps all12 UPDATE OF targets and none of four excluded columns', () => {
    compare(({ db, update }) => {
      for (const column of [...targets, 'id', 'is_builtin', 'created_at', 'deleted_at'])
        db.exec(
          `CREATE TRIGGER of_${column} AFTER UPDATE OF ${column} ON site_configs BEGIN INSERT INTO proof_audit(phase) VALUES('${column}'); END`,
        )
      expect(update('site', {})).toBe(true)
      expect(
        db
          .prepare<[], { phase: string }>('SELECT phase FROM proof_audit ORDER BY phase')
          .all()
          .map((row) => row.phase),
      ).toEqual([...targets].sort())
    })
  })
  it.each(['IGNORE', 'FAIL', 'ABORT'] as const)('retains %s audit/results/events', (mode) => {
    compare(({ db, update, events }) => {
      audit(db, 'BEFORE', mode)
      const result = attempt(() => update('site', {}))
      expect(result.ok).toBe(mode === 'IGNORE')
      expect(events).toEqual(mode === 'IGNORE' ? [TOPIC] : [])
      expect(db.prepare('SELECT count(*) n FROM proof_audit').get()).toEqual({
        n: mode === 'ABORT' ? 0 : 1,
      })
      return comparable(result)
    })
  })
  it('preserves native query_only failure without events', () => {
    compare(({ db, update, events }) => {
      db.pragma('query_only=ON')
      const result = attempt(() => update('site', {}))
      expect(result.ok).toBe(false)
      expect(events).toEqual([])
      return comparable(result)
    })
  })
  it.each(['commit', 'rollback', 'inner-rollback', 'inner-success', 'deferred-commit'])(
    'preserves actual transaction invocation and events: %s',
    (mode) => {
      compare(({ db, update, events }) => {
        db.exec(
          'CREATE TABLE parent(id TEXT PRIMARY KEY); CREATE TABLE child(id TEXT REFERENCES parent(id) DEFERRABLE INITIALLY DEFERRED)',
        )
        const result = attempt(() =>
          changes.withDataChangeTransaction(() =>
            db.transaction(() => {
              update('site', { name: 'Outer' })
              if (mode === 'inner-rollback' || mode === 'inner-success') {
                const inner = attempt(() =>
                  changes.withDataChangeTransaction(() =>
                    db.transaction(() => {
                      update('builtin', { name: 'Inner' })
                      if (mode === 'inner-rollback') throw new Error('inner rollback')
                    })(),
                  ),
                )
                expect(inner.ok).toBe(mode === 'inner-success')
              }
              expect(events).toEqual([])
              if (mode === 'rollback') throw new Error('outer rollback')
              if (mode === 'deferred-commit') db.exec("INSERT INTO child VALUES('missing')")
            })(),
          ),
        )
        const failed = mode === 'rollback' || mode === 'deferred-commit'
        expect(result.ok).toBe(!failed)
        expect(events).toEqual(failed ? [] : [TOPIC])
        expect(db.prepare("SELECT name FROM site_configs WHERE id='site'").get()).toEqual({
          name: failed ? 'Before' : 'Outer',
        })
        expect(db.prepare("SELECT name FROM site_configs WHERE id='builtin'").get()).toEqual({
          name: mode === 'inner-success' ? 'Inner' : 'Builtin',
        })
        return comparable(result)
      })
    },
  )
  it('keeps guarded throwing listeners and synchronous reentrant updates', () => {
    compare(({ db, update, trace }) => {
      const seen: unknown[] = []
      let nested = false
      const stop = changes.subscribeDataChanges(() => {
        seen.push(db.prepare("SELECT name FROM site_configs WHERE id='site'").get())
        if (!nested) {
          nested = true
          update('site', { name: 'Reentrant' })
        }
        throw new Error('guarded listener')
      })
      try {
        expect(update('site', { name: 'Outer' })).toBe(true)
        trace.push('returned')
      } finally {
        stop()
      }
      expect(seen).toEqual([{ name: 'Outer' }, { name: 'Reentrant' }])
    })
  })
  it('retains current A6a projection prerequisites rather than old SELECT-star', () => {
    compare(({ db, update, prepare, events }) => {
      db.exec('ALTER TABLE site_configs DROP COLUMN created_at')
      expect(prepare(db).run(values()).changes).toBe(1)
      const result = attempt(() => update('site', {}))
      expect(result.ok).toBe(false)
      expect(events).toEqual([])
      return comparable(result)
    })
  })
})

describe('site overwrite caller and distinguishing controls', () => {
  it('keeps stored builtin guard, three acquisitions/two reads, counters and no fallback', () => {
    compare(({ db, confirm, hit, trace, events }) => {
      const tracking = track(db, hit)
      try {
        expect(confirm([draft()], ['site'])).toEqual({ imported: 0, overwritten: 1 })
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual([
        'db:1',
        'detail-prepare',
        'detail-get',
        'db:2',
        'clock',
        'db:3',
        'detail-prepare',
        'detail-get',
        'write-prepare',
        'write-run',
        'emit',
        'event:false',
      ])
      expect(
        confirm(
          [draft({ id: 'builtin', isBuiltin: false }), draft({ id: 'missing' })],
          ['builtin', 'missing'],
        ),
      ).toEqual({ imported: 0, overwritten: 0 })
      expect(events).toEqual([TOPIC])
      expect(db.prepare("SELECT name FROM site_configs WHERE id='builtin'").get()).toEqual({
        name: 'Builtin',
      })
      expect(db.prepare("SELECT id FROM site_configs WHERE id='missing'").get()).toBeUndefined()
    })
  })
  it('counts ignored successful overwrites and retains exact numeric builtin policy', () => {
    compare(({ db, confirm, events }) => {
      db.exec("UPDATE site_configs SET is_builtin=2 WHERE id='builtin'")
      audit(db, 'BEFORE', 'IGNORE')
      expect(confirm([draft({ id: 'builtin' })], ['builtin'])).toEqual({
        imported: 0,
        overwritten: 1,
      })
      expect(events).toEqual([TOPIC])
    })
  })
  it('does not cache successive import id reads or use merged id', () => {
    compare(({ db, confirm, trace }) => {
      let reads = 0
      const input = draft()
      Object.defineProperty(input, 'id', {
        enumerable: true,
        get() {
          trace.push(`id:${++reads}`)
          return reads === 4 ? 'builtin' : 'site'
        },
      })
      expect(confirm([input], ['site'])).toEqual({ imported: 0, overwritten: 1 })
      expect(reads).toBe(4)
      expect(db.prepare("SELECT name FROM site_configs WHERE id='builtin'").get()).toEqual({
        name: 'Builtin',
      })
    })
  })
  it.each([1, 2, 3, 4])('propagates import id getter failure %i outside create catch', (failAt) => {
    const sentinel = new Error(`id:${failAt}`)
    compare(({ confirm, trace, events }) => {
      let reads = 0
      const input = draft()
      Object.defineProperty(input, 'id', {
        enumerable: true,
        get() {
          trace.push(`id:${++reads}`)
          if (reads === failAt) throw sentinel
          return 'site'
        },
      })
      const result = attempt(() => confirm([input], ['site']))
      assert.ok(!result.ok)
      expect(result.error).toBe(sentinel)
      expect(events).toEqual([])
      return comparable(result)
    })
  })
  it('keeps includes and stored mapper failures outside the creation catch', () => {
    compare(({ db, confirm, events }) => {
      const sentinel = new Error('includes'),
        ids = new Proxy(['site'], {
          get(target, key, receiver) {
            return key === 'includes'
              ? () => {
                  throw sentinel
                }
              : Reflect.get(target, key, receiver)
          },
        })
      const first = attempt(() => confirm([draft()], ids))
      assert.ok(!first.ok)
      expect(first.error).toBe(sentinel)
      db.exec("UPDATE site_configs SET domains_json='{bad' WHERE id='site'")
      const second = attempt(() => confirm([draft()], ['site']))
      assert.ok(!second.ok)
      expect(second.error).toBeInstanceOf(SyntaxError)
      expect(events).toEqual([])
      return [comparable(first), comparable(second)]
    })
  })
  it('retains earlier autocommit/events after overwrite failure and skips later items', () => {
    compare(({ db, confirm, events }) => {
      audit(db, 'BEFORE', 'FAIL')
      const result = attempt(() =>
        confirm([draft({ id: 'new' }), draft(), draft({ id: 'later' })], ['site']),
      )
      expect(result.ok).toBe(false)
      expect(events).toEqual([TOPIC])
      expect(db.prepare("SELECT id FROM site_configs WHERE id='new'").get()).toEqual({ id: 'new' })
      expect(db.prepare("SELECT id FROM site_configs WHERE id='later'").get()).toBeUndefined()
      return comparable(result)
    })
  })
  it('keeps create duplicate catch separate from overwrite errors', () => {
    compare(({ confirm }) => {
      expect(confirm([draft(), draft({ id: 'new' })], [])).toEqual({ imported: 1, overwritten: 0 })
    })
  })
  it('rejects ordinary schema-ordered bindings using actual successful container state', () => {
    const input = diagnostic(diagnostic(values(), 'loginUrlPatternsJson', []), 'cookiePolicy', [
      'L',
      'C',
    ])
    const db = initialize()
    try {
      expect(oldPrepareSiteUpdate(db).run(input).changes).toBe(1)
      const old = db
        .prepare("SELECT cookie_policy,login_url_patterns_json FROM site_configs WHERE id='site'")
        .get()
      const unsafe = createDrizzleClient(db)
        .update(siteConfigs)
        .set({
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
          updated_at: sql`${sql.placeholder('now')}`,
        })
        .where(eq(siteConfigs.id, sql.placeholder('id')))
        .prepare()
      expect(unsafe.run(input).changes).toBe(1)
      expect(old).toEqual({ cookie_policy: 'C', login_url_patterns_json: '["#u"]' })
      expect(
        db
          .prepare("SELECT cookie_policy,login_url_patterns_json FROM site_configs WHERE id='site'")
          .get(),
      ).toEqual({ cookie_policy: 'L', login_url_patterns_json: '1768443630123.0' })
    } finally {
      db.close()
    }
  })
  it('rejects changed-only update using canonicalized state rather than return-type differences', () => {
    const old = initialize(),
      unsafe = initialize()
    try {
      const boundary = createOriginalSiteService({
        getDb: () => old,
        nowMillis: () => NOW,
        emitDataChanged: () => {},
      })
      expect(boundary.updateSite('site', { name: 'Changed' })).toBe(true)
      unsafe
        .prepare("UPDATE site_configs SET name=?,updated_at=? WHERE id='site'")
        .run('Changed', NOW)
      expect(old.prepare("SELECT name,updated_at FROM site_configs WHERE id='site'").get()).toEqual(
        unsafe.prepare("SELECT name,updated_at FROM site_configs WHERE id='site'").get(),
      )
      expect(old.prepare("SELECT domains_json FROM site_configs WHERE id='site'").get()).toEqual({
        domains_json: '["stored.test",""]',
      })
      expect(unsafe.prepare("SELECT domains_json FROM site_configs WHERE id='site'").get()).toEqual(
        { domains_json: '[ "stored.test", 4, "" ]' },
      )
    } finally {
      old.close()
      unsafe.close()
    }
  })
})
