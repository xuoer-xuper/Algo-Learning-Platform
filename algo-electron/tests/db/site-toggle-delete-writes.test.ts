import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { and, eq, sql } from 'drizzle-orm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import * as service from '../../electron/db/repositories/site/crud'
import {
  toggleSiteRow,
  deleteCustomSiteRow,
} from '../../electron/db/repositories/site/toggle-delete'
import { nowMillis } from '../../electron/shared/time'
import {
  emitDataChanged,
  subscribeDataChanges,
  withDataChangeTransaction,
} from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { siteConfigs } from '../../src/main/db/schema'
import type { DataChangedPayload } from '../../src/shared/types/data'
import {
  oldToggleSiteRow,
  oldDeleteCustomSiteRow,
  createOldSiteMutations,
} from './site-toggle-delete-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const NOW = 1768443630123
const actions = ['toggle', 'delete'] as const
type Action = (typeof actions)[number]
type Methods = Pick<typeof service, 'toggleSite' | 'deleteSite'>
type Scenario = {
  db: Database.Database
  methods: Methods
  raw: { toggle: typeof toggleSiteRow; delete: typeof deleteCustomSiteRow }
  trace: string[]
  events: DataChangedPayload[]
  original: boolean
  replaceDb: (db: Database.Database) => void
}
type Result = { ok: true; value: unknown } | { ok: false; error: unknown }

afterEach(() => vi.restoreAllMocks())

function seed(db: Database.Database, id: unknown = 'site', builtin: unknown = 0) {
  db.prepare(
    `INSERT INTO site_configs
    (id,name,domains_json,home_url,enabled,is_builtin,created_at,updated_at,deleted_at)
    VALUES (?,'Synthetic','["example.test"]','https://example.test',1,?,0,1,0)`,
  ).run(id, builtin)
}

function initialize() {
  const db = new Database(':memory:')
  db.exec(baseline)
  db.pragma('foreign_keys = ON')
  db.exec('CREATE TABLE proof_audit (kind TEXT, value TEXT)')
  return db
}

function snapshot(db: Database.Database) {
  const tables = db
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name",
    )
    .all()
  const columns = db.pragma('table_info(site_configs)')
  assert.ok(Array.isArray(columns))
  const names = new Set(columns.map((column: { name: string }) => column.name))
  const storage = ['id', 'enabled', 'is_builtin', 'created_at', 'updated_at', 'deleted_at'].filter(
    (key) => names.has(key),
  )
  return {
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    tables: tables.map(({ name }) => ({
      name,
      rows: db.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}"`).all(),
    })),
    storage: db
      .prepare(
        `SELECT rowid,${storage.map((key) => `typeof(${key}) ${key}`).join(',')} FROM site_configs`,
      )
      .all(),
    counters: db.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    pragmas: ['foreign_keys', 'query_only', 'schema_version', 'user_version'].map((key) => [
      key,
      db.pragma(key),
    ]),
    inTransaction: db.inTransaction,
  }
}

function attempt(run: () => unknown): Result {
  try {
    return { ok: true, value: run() }
  } catch (error) {
    return { ok: false, error }
  }
}

function comparable(result: Result, damaged = false) {
  if (result.ok) return result
  if (!(result.error instanceof Error)) return result
  return {
    ok: false,
    error: {
      constructor: result.error.constructor.name,
      name: result.error.name,
      ...('code' in result.error ? { code: result.error.code } : {}),
      ...(damaged ? {} : { message: result.error.message }),
    },
  }
}

function compare(run: (scenario: Scenario) => unknown) {
  const observed = []
  for (const original of [true, false]) {
    const db = initialize()
    let currentDb = db
    const handles = new Set([db])
    const trace: string[] = []
    const events: DataChangedPayload[] = []
    const getter = vi.spyOn(connection, 'getDb').mockImplementation(() => {
      trace.push('db')
      return currentDb
    })
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
      trace.push('clock')
      return NOW
    })
    const off = subscribeDataChanges((payload) => {
      events.push(payload)
      trace.push(`event:${currentDb.inTransaction}`)
    })
    try {
      const result = run({
        db,
        trace,
        events,
        original,
        methods: original
          ? createOldSiteMutations({ getDb: connection.getDb, nowMillis, emitDataChanged })
          : service,
        raw: original
          ? { toggle: oldToggleSiteRow, delete: oldDeleteCustomSiteRow }
          : { toggle: toggleSiteRow, delete: deleteCustomSiteRow },
        replaceDb(next) {
          currentDb = next
          handles.add(next)
        },
      })
      observed.push({
        result,
        trace,
        events,
        states: [...handles].map((handle) => (handle.open ? snapshot(handle) : 'closed')),
      })
    } finally {
      off()
      getter.mockRestore()
      clock.mockRestore()
      for (const handle of handles) if (handle.open) handle.close()
    }
  }
  expect(observed[1]).toEqual(observed[0])
}

function invoke(methods: Methods, action: Action, id: unknown, enabled?: unknown): unknown {
  return action === 'toggle'
    ? Reflect.apply(methods.toggleSite, undefined, [id, enabled])
    : Reflect.apply(methods.deleteSite, undefined, [id])
}

function observe(
  db: Database.Database,
  trace: string[],
  options: {
    fail?: { stage: 'prepare' | 'run'; error: unknown }
    transform?: (result: Database.RunResult) => Database.RunResult
  } = {},
) {
  const queries: string[] = [],
    bindings: unknown[][] = [],
    results: Database.RunResult[] = []
  const restores: (() => void)[] = []
  const nativePrepare = db.prepare.bind(db)
  const spy = vi.spyOn(db, 'prepare').mockImplementation((query) => {
    queries.push(query)
    trace.push('prepare')
    if (options.fail?.stage === 'prepare') throw options.fail.error
    const statement = nativePrepare(query)
    const nativeRun = statement.run.bind(statement)
    const step = vi.spyOn(statement, 'run').mockImplementation((...args: unknown[]) => {
      trace.push('run')
      bindings.push(args)
      if (options.fail?.stage === 'run') throw options.fail.error
      const native = nativeRun(...args)
      const result = options.transform ? options.transform(native) : native
      results.push(result)
      return result
    })
    restores.push(() => step.mockRestore())
    return statement
  })
  return {
    queries,
    bindings,
    results,
    restore() {
      spy.mockRestore()
      for (const restore of restores) restore()
    },
  }
}

function assertQuery(
  tracking: ReturnType<typeof observe>,
  action: Action,
  original: boolean,
  args: unknown[],
) {
  const sqlText =
    action === 'toggle'
      ? original
        ? 'UPDATE site_configs SET enabled = ?, updated_at = ? WHERE id = ?'
        : 'update "site_configs" set "enabled" = ?, "updated_at" = ? where "site_configs"."id" = ?'
      : original
        ? 'DELETE FROM site_configs WHERE id = ? AND is_builtin = 0'
        : 'delete from "site_configs" where ("site_configs"."id" = ? and "site_configs"."is_builtin" = 0)'
  expect(tracking.queries).toEqual([sqlText])
  if (tracking.bindings.length) {
    expect(tracking.bindings).toHaveLength(1)
    expect(tracking.bindings[0]).toHaveLength(args.length)
    args.forEach((value, index) =>
      expect(Object.is(tracking.bindings[0]?.[index], value)).toBe(true),
    )
  }
}

describe.each(actions)('site %s mutation parity', (action) => {
  it.each(['site', '', "quote'_%\\", 'with\0nul', '\ud800', 'emoji-\u{1f4bb}'])(
    'preserves matched literal identity %j and exact argument vector',
    (id) => {
      compare(({ db, methods, trace, events, original }) => {
        seed(db, id)
        seed(db, 'untouched')
        const tracking = observe(db, trace)
        try {
          expect(invoke(methods, action, id)).toBe(true)
          assertQuery(tracking, action, original, action === 'toggle' ? [0, NOW, id] : [id])
          expect(tracking.results[0]?.changes).toBe(1)
        } finally {
          tracking.restore()
        }
        expect(trace).toEqual([
          'db',
          ...(action === 'toggle' ? ['clock'] : []),
          'prepare',
          'run',
          'event:false',
        ])
        expect(events).toEqual([{ tables: ['sites'] }])
        expect(db.prepare('SELECT enabled FROM site_configs WHERE id=?').get('untouched')).toEqual({
          enabled: 1,
        })
      })
    },
  )

  it.each([null, undefined, 'missing'])(
    'executes native equality for absent diagnostic ID %s',
    (id) => {
      compare(({ db, methods, trace, events, original }) => {
        seed(db, null)
        const tracking = observe(db, trace)
        try {
          expect(invoke(methods, action, id)).toBe(false)
          assertQuery(tracking, action, original, action === 'toggle' ? [0, NOW, id] : [id])
        } finally {
          tracking.restore()
        }
        expect(events).toEqual([])
        expect(db.prepare('SELECT COUNT(*) count FROM site_configs').get()).toEqual({ count: 1 })
      })
    },
  )

  it('retains malformed JSON, builtin toggle permission and SQL builtin delete refusal', () => {
    compare(({ db, methods, events }) => {
      seed(db, 'site', 1)
      db.prepare('UPDATE site_configs SET domains_json=?').run('{bad')
      expect(invoke(methods, action, 'site')).toBe(action === 'toggle')
      expect(events).toEqual(action === 'toggle' ? [{ tables: ['sites'] }] : [])
      expect(db.prepare('SELECT COUNT(*) count FROM site_configs').get()).toEqual({ count: 1 })
    })
  })

  it('returns the original run result object and descriptors without emitting from the helper', () => {
    compare(({ db, raw, trace, events, original }) => {
      seed(db)
      const tracking = observe(db, trace)
      let result: Database.RunResult
      try {
        result = action === 'toggle' ? raw.toggle(db, 'site', false, NOW) : raw.delete(db, 'site')
        expect(result).toBe(tracking.results[0])
        assertQuery(tracking, action, original, action === 'toggle' ? [0, NOW, 'site'] : ['site'])
      } finally {
        tracking.restore()
      }
      expect(events).toEqual([])
      expect(trace).toEqual(['prepare', 'run'])
      return Object.getOwnPropertyDescriptors(result)
    })
  })

  it.each(['site', 'missing'])('retains query_only write errors for %s', (id) => {
    compare(({ db, methods, trace, events }) => {
      seed(db)
      db.pragma('query_only = ON')
      const tracking = observe(db, trace)
      try {
        const result = attempt(() => invoke(methods, action, id))
        expect(result.ok).toBe(false)
        expect(events).toEqual([])
        expect(tracking.queries).toHaveLength(1)
        return comparable(result)
      } finally {
        tracking.restore()
      }
    })
  })

  it.each(['IGNORE', 'FAIL', 'ABORT'])(
    'preserves native %s trigger effects and notifications',
    (mode) => {
      compare(({ db, methods, events }) => {
        seed(db)
        db.exec(`CREATE TRIGGER proof_before BEFORE ${action === 'toggle' ? 'UPDATE' : 'DELETE'} ON site_configs
        BEGIN INSERT INTO proof_audit VALUES ('before','seen'); SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'synthetic failure'"}); END`)
        const result = attempt(() => invoke(methods, action, 'site'))
        expect(result.ok).toBe(mode === 'IGNORE')
        if (result.ok) expect(result.value).toBe(false)
        expect(events).toEqual([])
        expect(db.prepare('SELECT COUNT(*) count FROM proof_audit').get()).toEqual({
          count: mode === 'ABORT' ? 0 : 1,
        })
        return comparable(result)
      })
    },
  )

  it.each(['prepare', 'run'] as const)(
    'propagates the identical injected %s error without later effects',
    (stage) => {
      const error = new Error(`synthetic-${stage}`)
      compare(({ db, methods, trace, events }) => {
        seed(db)
        const tracking = observe(db, trace, { fail: { stage, error } })
        try {
          const result = attempt(() => invoke(methods, action, 'site'))
          assert.ok(!result.ok)
          expect(result.error).toBe(error)
          expect(trace).toEqual([
            'db',
            ...(action === 'toggle' ? ['clock'] : []),
            'prepare',
            ...(stage === 'run' ? ['run'] : []),
          ])
          expect(events).toEqual([])
        } finally {
          tracking.restore()
        }
      })
    },
  )

  it.each([
    [1, 0],
    [0, 1],
    [0, 0],
    [1, 1],
  ])('keeps both changes reads around the event for %j', (first, second) => {
    compare(({ db, methods, trace, events }) => {
      seed(db)
      let reads = 0
      const tracking = observe(db, trace, {
        transform: (native) => ({
          lastInsertRowid: native.lastInsertRowid,
          get changes() {
            trace.push(`changes${++reads}`)
            return reads === 1 ? first : second
          },
        }),
      })
      try {
        expect(invoke(methods, action, 'site')).toBe(second > 0)
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual([
        'db',
        ...(action === 'toggle' ? ['clock'] : []),
        'prepare',
        'run',
        'changes1',
        ...(first > 0 ? ['event:false'] : []),
        'changes2',
      ])
      expect(events).toEqual(first > 0 ? [{ tables: ['sites'] }] : [])
    })
  })

  it.each([1, 2])(
    'preserves the position and identity of changes getter %s failure',
    (faultRead) => {
      const error = new Error('synthetic changes')
      compare(({ db, methods, trace, events }) => {
        seed(db)
        let reads = 0
        const tracking = observe(db, trace, {
          transform: (native) => ({
            lastInsertRowid: native.lastInsertRowid,
            get changes(): number {
              trace.push(`changes${++reads}`)
              if (reads === faultRead) throw error
              return 1
            },
          }),
        })
        try {
          const result = attempt(() => invoke(methods, action, 'site'))
          assert.ok(!result.ok)
          expect(result.error).toBe(error)
        } finally {
          tracking.restore()
        }
        expect(events).toEqual(faultRead === 2 ? [{ tables: ['sites'] }] : [])
        expect(trace.at(-1)).toBe(`changes${faultRead}`)
      })
    },
  )

  it('keeps caller rollback and actual deferred FK COMMIT failures notification-free', () => {
    compare(({ db, methods, events }) => {
      seed(db)
      if (action === 'toggle')
        db.exec(`CREATE TABLE proof_parent(id INTEGER PRIMARY KEY);
        CREATE TABLE proof_child(parent INTEGER REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED);
        CREATE TRIGGER proof_fk AFTER UPDATE ON site_configs BEGIN INSERT INTO proof_child VALUES (9); END`)
      else
        db.exec(`CREATE TABLE proof_child(site TEXT REFERENCES site_configs(id) DEFERRABLE INITIALLY DEFERRED);
        INSERT INTO proof_child VALUES ('site')`)
      const before = db.prepare('SELECT * FROM site_configs').all()
      const result = attempt(() =>
        withDataChangeTransaction(() => db.transaction(() => invoke(methods, action, 'site'))()),
      )
      assert.ok(!result.ok)
      expect(result.error).toHaveProperty('code', 'SQLITE_CONSTRAINT_FOREIGNKEY')
      expect(events).toEqual([])
      expect(db.prepare('SELECT * FROM site_configs').all()).toEqual(before)
      return comparable(result)
    })
  })

  it('does not cache the provider or explicit handle after close and replacement', () => {
    compare(({ db, methods, raw, replaceDb, events }) => {
      seed(db)
      expect(invoke(methods, action, 'site')).toBe(true)
      db.close()
      const closed = attempt(() =>
        action === 'toggle' ? raw.toggle(db, 'site', false, NOW) : raw.delete(db, 'site'),
      )
      expect(closed.ok).toBe(false)
      const second = initialize()
      seed(second)
      replaceDb(second)
      expect(invoke(methods, action, 'site')).toBe(true)
      expect(events).toHaveLength(2)
      return comparable(closed)
    })
  })
})

describe('site mutation boundary details', () => {
  it('toggles the same value with both SET targets and no extra target', () => {
    compare(({ db, methods, events }) => {
      seed(db)
      for (const column of ['enabled', 'updated_at', 'name', 'is_builtin'])
        db.exec(`CREATE TRIGGER proof_${column}
        AFTER UPDATE OF ${column} ON site_configs BEGIN INSERT INTO proof_audit VALUES ('${column}',NEW.id); END`)
      expect(methods.toggleSite('site', true)).toBe(true)
      expect(db.prepare('SELECT kind FROM proof_audit ORDER BY kind').all()).toEqual([
        { kind: 'enabled' },
        { kind: 'updated_at' },
      ])
      expect(events).toEqual([{ tables: ['sites'] }])
    })
  })

  it.each([0, 1, 2, -1, 0.5, '0', 'false', Buffer.from([0])])(
    'uses SQL builtin equality rather than DTO false for %s',
    (builtin) => {
      compare(({ db, methods, events }) => {
        seed(db, 'site', builtin)
        const allowed =
          db
            .prepare('SELECT 1 allowed FROM site_configs WHERE id=? AND is_builtin=0')
            .get('site') !== undefined
        expect(methods.deleteSite('site')).toBe(allowed)
        expect(events).toEqual(allowed ? [{ tables: ['sites'] }] : [])
      })
    },
  )

  it('lets native FK cascade delete synthetic credentials while publishing only sites', () => {
    compare(({ db, methods, events }) => {
      seed(db)
      db.prepare(
        `INSERT INTO site_credentials(id,site_id,username,secret_envelope,created_at,updated_at)
        VALUES ('synthetic','site','synthetic',?,0,1)`,
      ).run(
        JSON.stringify({ version: 1, provider: 'electron-safe-storage', ciphertext: 'synthetic' }),
      )
      expect(methods.deleteSite('site')).toBe(true)
      expect(db.prepare('SELECT COUNT(*) count FROM site_credentials').get()).toEqual({ count: 0 })
      expect(events).toEqual([{ tables: ['sites'] }])
    })
  })

  it.each([false, true, 0, 0n, NaN, '', null, undefined, 'false', [], {}, new Boolean(false)])(
    'retains raw enabled truthiness %s without validation',
    (enabled) => {
      compare(({ db, methods, trace, original }) => {
        seed(db)
        const tracking = observe(db, trace)
        try {
          expect(invoke(methods, 'toggle', 'site', enabled)).toBe(true)
          assertQuery(tracking, 'toggle', original, [enabled ? 1 : 0, NOW, 'site'])
        } finally {
          tracking.restore()
        }
      })
    },
  )

  it('does not coerce a truthy object while resolving enabled', () => {
    const enabled = {
      [Symbol.toPrimitive](): never {
        throw new Error('Unexpected truthiness coercion')
      },
    }
    compare(({ db, methods }) => {
      seed(db)
      expect(invoke(methods, 'toggle', 'site', enabled)).toBe(true)
    })
  })

  it.each([
    0,
    1.75,
    -3,
    Number.MAX_SAFE_INTEGER,
    8640000000000001,
    'raw-time',
    Buffer.from([0, 255]),
    1n,
    null,
    undefined,
  ])('keeps raw instant %s on matched and missing writes', (now) => {
    compare(({ db, raw, trace, original, events }) => {
      seed(db)
      const results = []
      for (const id of ['site', 'missing']) {
        const tracking = observe(db, trace)
        try {
          const result = attempt(() => Reflect.apply(raw.toggle, undefined, [db, id, false, now]))
          assertQuery(tracking, 'toggle', original, [0, now, id])
          results.push(comparable(result))
        } finally {
          tracking.restore()
        }
      }
      expect(events).toEqual([])
      return results
    })
  })

  it('keeps clock failures before preparation and getDb failures before the clock', () => {
    for (const stage of ['db', 'clock'] as const) {
      const error = new Error(stage)
      compare(({ db, methods, trace, events }) => {
        seed(db)
        const fail =
          stage === 'db'
            ? vi.spyOn(connection, 'getDb').mockImplementation(() => {
                trace.push('db')
                throw error
              })
            : vi.spyOn(Date, 'now').mockImplementation(() => {
                trace.push('clock')
                throw error
              })
        const tracking = observe(db, trace)
        try {
          const result = attempt(() => methods.toggleSite('site', false))
          assert.ok(!result.ok)
          expect(result.error).toBe(error)
          expect(tracking.queries).toEqual([])
        } finally {
          tracking.restore()
          fail.mockRestore()
        }
        expect(trace).toEqual(stage === 'db' ? ['db'] : ['db', 'clock'])
        expect(events).toEqual([])
      })
    }
  })

  it('preserves successful outer events but discards a caught nested savepoint', () => {
    compare(({ db, methods, events }) => {
      seed(db)
      seed(db, 'other')
      withDataChangeTransaction(() =>
        db.transaction(() => {
          methods.toggleSite('other', false)
          const inner = attempt(() =>
            withDataChangeTransaction(() =>
              db.transaction(() => {
                methods.deleteSite('site')
                throw new Error('inner rollback')
              })(),
            ),
          )
          expect(inner.ok).toBe(false)
        })(),
      )
      expect(db.prepare('SELECT COUNT(*) count FROM site_configs').get()).toEqual({ count: 2 })
      expect(events).toEqual([{ tables: ['sites'] }])
    })
  })

  it('preserves earlier autocommit effects and topics after a later failure', () => {
    compare(({ db, methods, events }) => {
      seed(db)
      db.exec(
        "CREATE TRIGGER proof_delete BEFORE DELETE ON site_configs BEGIN SELECT RAISE(FAIL,'refused'); END",
      )
      expect(methods.toggleSite('site', false)).toBe(true)
      const result = attempt(() => methods.deleteSite('site'))
      expect(result.ok).toBe(false)
      expect(events).toEqual([{ tables: ['sites'] }])
      expect(db.prepare('SELECT enabled FROM site_configs').get()).toEqual({ enabled: 0 })
      return comparable(result)
    })
  })

  it('isolates throwing listeners and allows reentrant writes after observed native effects', () => {
    compare(({ db, methods, events }) => {
      seed(db)
      seed(db, 'other')
      let entered = false
      let observed: unknown
      const offThrow = subscribeDataChanges(() => {
        throw new Error('synthetic listener')
      })
      const offReentrant = subscribeDataChanges(() => {
        if (entered) return
        entered = true
        observed = db.prepare('SELECT enabled FROM site_configs WHERE id=?').get('site')
        methods.deleteSite('other')
      })
      try {
        expect(methods.toggleSite('site', false)).toBe(true)
      } finally {
        offThrow()
        offReentrant()
      }
      expect(observed).toEqual({ enabled: 0 })
      expect(events).toEqual([{ tables: ['sites'] }, { tables: ['sites'] }])
    })
  })

  it.each(['enabled', 'updated_at', 'is_builtin'])(
    'keeps damaged %s failures at prepare with native class/code',
    (column) => {
      compare(({ db, methods, trace, events }) => {
        seed(db)
        if (column === 'enabled') db.exec('DROP INDEX idx_site_configs_enabled')
        db.exec(`ALTER TABLE site_configs DROP COLUMN ${column}`)
        const action = column === 'is_builtin' ? 'delete' : 'toggle'
        const tracking = observe(db, trace)
        try {
          const result = attempt(() => invoke(methods, action, 'site'))
          assert.ok(!result.ok)
          expect(result.error).toHaveProperty('code', 'SQLITE_ERROR')
          expect(tracking.bindings).toEqual([])
          expect(events).toEqual([])
          return comparable(result, true)
        } finally {
          tracking.restore()
        }
      })
    },
  )

  it('detects an extra builtin binding and omitted undefined target', () => {
    const db = initialize()
    try {
      seed(db)
      const tracking = observe(db, [])
      try {
        createDrizzleClient(db)
          .delete(siteConfigs)
          .where(and(eq(siteConfigs.id, sql.placeholder('id')), eq(siteConfigs.is_builtin, 0)))
          .prepare()
          .run({ id: 'missing' })
        expect(tracking.bindings).toEqual([['missing', 0]])
        expect(() => assertQuery(tracking, 'delete', false, ['missing'])).toThrow()
      } finally {
        tracking.restore()
      }
      const original = attempt(() =>
        Reflect.apply(oldToggleSiteRow, undefined, [db, 'site', false, undefined]),
      )
      const omitted = attempt(() =>
        createDrizzleClient(db)
          .update(siteConfigs)
          .set({ enabled: 0, updated_at: undefined })
          .where(eq(siteConfigs.id, 'site'))
          .run(),
      )
      expect(original.ok).toBe(false)
      expect(omitted.ok).toBe(true)
    } finally {
      db.close()
    }
  })
})
