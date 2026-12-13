import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import {
  updateScript,
  toggleScript,
  runUserScriptTransaction,
} from '../../electron/db/repositories/userScript/mutations'
import {
  updateUserScriptRow,
  type UserScriptUpdateColumn,
} from '../../electron/db/repositories/userScript/update'
import type { UserScriptUpdateInput } from '../../electron/db/repositories/userScript/types'
import * as changes from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import type { DataChangedPayload } from '../../src/shared/types/data'
import { createOldUserScriptService, oldUpdateUserScriptRow } from './user-script-update-oracle'
import { RAW_KEYS, insert, snapshot } from './user-script-list-fixture'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const NOW = 1768443630123
const TOPIC: DataChangedPayload = { tables: ['scripts'] }
const FIELDS = [
  'name',
  'description',
  'version',
  'match_urls_json',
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
  'code',
  'file_path',
  'site_ids_json',
  'enabled',
  'auto_update_enabled',
] as const
const FLAGS = new Set<string>(['noframes', 'enabled', 'auto_update_enabled'])
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Scenario = {
  db: Database.Database
  update: typeof updateScript
  toggle: typeof toggleScript
  raw: typeof updateUserScriptRow
  trace: string[]
  events: DataChangedPayload[]
  hit: (stage: string) => void
  failAt: (stage: string, error: unknown) => void
  setNow: (value: number) => void
}
afterEach(() => vi.restoreAllMocks())
function full(): UserScriptUpdateInput {
  return {
    name: 'New name',
    description: 'Description',
    version: '2',
    match_urls_json: 'unparsed-match',
    include_rules_json: '["include"]',
    exclude_rules_json: '["exclude"]',
    exclude_match_rules_json: '["exclude-match"]',
    grant_json: '["GM_getValue"]',
    connect_json: '["example.invalid"]',
    noframes: true,
    run_at: 'document-start',
    update_url: 'update',
    download_url: 'download',
    last_install_url: 'install',
    antifeature_json: '["ad"]',
    icon_url: 'icon',
    code: 'new-source',
    file_path: 'new-path',
    site_ids_json: 'unparsed-sites',
    enabled: false,
    auto_update_enabled: false,
  }
}
function initialize() {
  const db = new Database(':memory:')
  db.exec(baseline)
  db.pragma('foreign_keys=ON')
  return db
}
function attempt(run: () => unknown): Outcome {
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
function comparable(result: Outcome) {
  if (result.ok || !(result.error instanceof Error)) return result
  return {
    ok: false,
    error: {
      name: result.error.name,
      message: result.error.message,
      ...('code' in result.error ? { code: result.error.code } : {}),
    },
  }
}
function storage(db: Database.Database) {
  return db
    .prepare(
      `SELECT ${RAW_KEYS.map((key) => `typeof(${key}) AS ${key}`).join(',')} FROM user_scripts`,
    )
    .all()
}
function compare(run: (scenario: Scenario) => unknown) {
  const observations = []
  for (const original of [true, false]) {
    const db = initialize(),
      trace: string[] = [],
      events: DataChangedPayload[] = []
    let fault: { stage: string; error: unknown } | undefined,
      now = NOW
    const hit = (stage: string) => {
      trace.push(stage)
      if (fault?.stage === stage) throw fault.error
    }
    const provider = vi.spyOn(connection, 'getDb').mockImplementation(() => {
      hit('getDb')
      return db
    })
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
      hit('clock')
      return now
    })
    const originalEmit = changes.emitDataChanged
    const emit = vi.spyOn(changes, 'emitDataChanged').mockImplementation((tables) => {
      hit('emit')
      originalEmit(tables)
    })
    const off = changes.subscribeDataChanges((payload) => {
      events.push(payload)
      trace.push(`event:${db.inTransaction}`)
    })
    const service = original
      ? createOldUserScriptService({
          getDb: connection.getDb,
          nowMillis,
          emitDataChanged: changes.emitDataChanged,
        })
      : { updateScript, toggleScript }
    try {
      const result = run({
        db,
        update: service.updateScript,
        toggle: service.toggleScript,
        raw: original ? oldUpdateUserScriptRow : updateUserScriptRow,
        trace,
        events,
        hit,
        failAt(stage, error) {
          fault = { stage, error }
        },
        setNow(value) {
          now = value
        },
      })
      observations.push({
        result,
        trace,
        events,
        state: db.open ? snapshot(db) : 'closed',
        storage: db.open ? storage(db) : 'closed',
      })
    } finally {
      off()
      emit.mockRestore()
      clock.mockRestore()
      provider.mockRestore()
      if (db.open) db.close()
    }
  }
  expect(observations[1]).toEqual(observations[0])
}
function track(
  db: Database.Database,
  hit: Scenario['hit'],
  options: { controlled?: boolean; transform?: (native: Database.RunResult) => unknown } = {},
) {
  const queries: string[] = [],
    bindings: unknown[][] = [],
    results: unknown[] = [],
    restores: (() => void)[] = []
  const nativePrepare = db.prepare.bind(db)
  const spy = vi.spyOn(db, 'prepare').mockImplementation((query) => {
    if (!/^\s*(?:update user_scripts|with ["`]?user_script_update_values)/i.test(query))
      return nativePrepare(query)
    hit('prepare')
    queries.push(query)
    const statement = nativePrepare(query),
      nativeRun = statement.run
    Object.defineProperty(statement, 'run', {
      configurable: true,
      value: (...args: unknown[]) => {
        hit('run')
        bindings.push(args)
        const native: Database.RunResult = options.controlled
          ? { changes: 1, lastInsertRowid: 0 }
          : Reflect.apply(nativeRun, statement, args)
        const result = options.transform ? options.transform(native) : native
        results.push(result)
        return result
      },
    })
    restores.push(() => Object.defineProperty(statement, 'run', { value: nativeRun }))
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
function vector(data: UserScriptUpdateInput, now = NOW, id: unknown = 'script'): unknown[] {
  return [
    ...FIELDS.filter((key) => data[key] !== undefined).map((key) =>
      FLAGS.has(key) ? (data[key] ? 1 : 0) : data[key],
    ),
    now,
    id,
  ]
}
function assertVector(observed: ReturnType<typeof track>, expected: unknown[]) {
  expect(observed.queries).toHaveLength(1)
  expect(observed.queries[0]?.match(/\?/g)).toHaveLength(expected.length)
  expect(observed.bindings).toHaveLength(1)
  expect(observed.bindings[0]).toHaveLength(expected.length)
  expected.forEach((value, index) =>
    expect(Object.is(observed.bindings[0]?.[index], value)).toBe(true),
  )
}
function tracedInput(
  hit: Scenario['hit'],
  value?: (key: string, count: number, original: unknown) => unknown,
): UserScriptUpdateInput {
  const data = full()
  for (const [key, original] of Object.entries(full())) {
    let count = 0
    Object.defineProperty(data, key, {
      configurable: true,
      enumerable: true,
      get() {
        hit(`${key}:${++count}`)
        return value ? value(key, count, original) : original
      },
    })
  }
  return data
}
function call(update: typeof updateScript, id: unknown, data: unknown): unknown {
  return Reflect.apply(update, undefined, [id, data])
}
function auditColumns(db: Database.Database) {
  for (const key of RAW_KEYS)
    db.exec(
      `CREATE TRIGGER audit_${key} AFTER UPDATE OF ${key} ON user_scripts BEGIN INSERT INTO proof_audit(column_name) VALUES('${key}'); END`,
    )
}
function createAudit(db: Database.Database) {
  db.exec('CREATE TABLE proof_audit(column_name TEXT)')
  auditColumns(db)
}
// Node-hosted behavior; the separate actual Electron suite owns ABI evidence.
describe('ordinary user-script update against frozen full wrapper', () => {
  it('preserves public contracts and the exact native-result helper', () => {
    expectTypeOf(updateScript).toEqualTypeOf<(id: string, data: UserScriptUpdateInput) => boolean>()
    expectTypeOf(toggleScript).toEqualTypeOf<(id: string, enabled: boolean) => boolean>()
    expectTypeOf(updateUserScriptRow).toEqualTypeOf<
      (
        db: Database.Database,
        columns: readonly UserScriptUpdateColumn[],
        values: readonly (string | number | null)[],
      ) => Database.RunResult
    >()
  })
  it.each(FIELDS)('updates only selected %s and timestamp, preserving all27 cells', (key) => {
    compare(({ db, update, hit, events }) => {
      const before = insert(db),
        input: UserScriptUpdateInput = { [key]: full()[key] }
      createAudit(db)
      const tracking = track(db, hit)
      try {
        expect(update('script', input)).toBe(true)
        assertVector(tracking, vector(input))
      } finally {
        tracking.restore()
      }
      expect(db.prepare('SELECT * FROM user_scripts').get()).toEqual({
        ...before,
        [key]: FLAGS.has(key) ? (input[key] ? 1 : 0) : input[key],
        updated_at: NOW,
      })
      expect(db.prepare('SELECT column_name FROM proof_audit ORDER BY column_name').all()).toEqual(
        [key, 'updated_at'].sort().map((column_name) => ({ column_name })),
      )
      expect(events).toEqual([TOPIC])
    })
  })
  it.each([
    { label: 'full', input: full() },
    {
      label: 'sparse',
      input: { include_rules_json: '["selected"]', icon_url: 'icon', code: 'code', enabled: true },
    },
  ])('preserves the $label raw vector and selected targets', ({ input }) => {
    compare(({ db, update, hit }) => {
      insert(db)
      createAudit(db)
      const tracking = track(db, hit)
      try {
        expect(update('script', input)).toBe(true)
        assertVector(tracking, vector(input))
      } finally {
        tracking.restore()
      }
      const selected = FIELDS.filter((key) => input[key] !== undefined)
      expect(db.prepare('SELECT column_name FROM proof_audit ORDER BY column_name').all()).toEqual(
        [...selected, 'updated_at'].sort().map((column_name) => ({ column_name })),
      )
    })
  })
  it('same-value UPDATE still reports native changes and emits', () =>
    compare(({ db, update, hit, events, setNow }) => {
      const before = insert(db)
      setNow(1)
      const tracking = track(db, hit)
      try {
        expect(update('script', { name: 'Display' })).toBe(true)
        assertVector(tracking, ['Display', 1, 'script'])
      } finally {
        tracking.restore()
      }
      expect(db.prepare('SELECT * FROM user_scripts').get()).toEqual(before)
      expect(events).toEqual([TOPIC])
    }))
  it.each([{}, { ignored: 'unread' }, Object.fromEntries(FIELDS.map((key) => [key, undefined]))])(
    'empty selection still gets connection and clock but never prepares %#',
    (input) =>
      compare(({ db, update, trace, events, hit }) => {
        const before = insert(db)
        const tracking = track(db, hit)
        try {
          expect(call(update, null, input)).toBe(true)
          expect(tracking.queries).toEqual([])
          expect(tracking.bindings).toEqual([])
        } finally {
          tracking.restore()
        }
        expect(trace).toEqual(['getDb', 'clock'])
        expect(events).toEqual([])
        expect(db.prepare('SELECT * FROM user_scripts').get()).toEqual(before)
      }),
  )
  it.each([
    { id: 'missing', deleted: null },
    { id: null, deleted: null },
    { id: undefined, deleted: null },
    { id: 'script', deleted: 0 },
    { id: 'script', deleted: 73 },
  ])('actually runs a nonempty unmatched update %#', ({ id, deleted }) =>
    compare(({ db, update, hit, events }) => {
      const before = insert(db, { deleted_at: deleted })
      if (id === null) insert(db, { id: null, namespace: 'null', identity_name: 'null' })
      const tracking = track(db, hit)
      try {
        expect(call(update, id, { name: 'changed' })).toBe(false)
        assertVector(tracking, ['changed', NOW, id])
      } finally {
        tracking.restore()
      }
      expect(db.prepare('SELECT * FROM user_scripts WHERE id = ?').get('script')).toEqual(before)
      expect(events).toEqual([])
    }),
  )
  it.each(['', "quote'_%\\", '中文😀', 'with\0nul', '\ud800'])(
    'retains literal binding for ID %j',
    (id) =>
      compare(({ db, update, hit }) => {
        insert(db, { id })
        const tracking = track(db, hit)
        try {
          expect(update(id, { name: 'changed' })).toBe(true)
          assertVector(tracking, ['changed', NOW, id])
        } finally {
          tracking.restore()
        }
      }),
  )
  it.each([
    'description',
    'version',
    'file_path',
    'site_ids_json',
    'update_url',
    'download_url',
    'last_install_url',
    'icon_url',
  ] as const)('writes explicit null for %s without normalization', (key) =>
    compare(({ db, update }) => {
      insert(db)
      expect(update('script', { [key]: null })).toBe(true)
      expect(db.prepare(`SELECT ${key} FROM user_scripts`).pluck().get()).toBe(null)
    }),
  )
  it('keeps all getter checks and second reads before prepare', () =>
    compare(({ db, update, hit, trace }) => {
      insert(db)
      const tracking = track(db, hit)
      try {
        expect(update('script', tracedInput(hit))).toBe(true)
        assertVector(tracking, vector(full()))
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual([
        'getDb',
        'clock',
        ...FIELDS.flatMap((key) => [`${key}:1`, `${key}:2`]),
        'prepare',
        'run',
        'emit',
        'event:false',
      ])
    }))
  it('does not cache changing getters or drop a selected second undefined', () =>
    compare(({ db, update, hit }) => {
      insert(db)
      const tracking = track(db, hit)
      try {
        expect(
          update(
            'script',
            tracedInput(hit, (key, n, original) =>
              key === 'name'
                ? `name-${n}`
                : key === 'description' && n === 2
                  ? undefined
                  : original,
            ),
          ),
        ).toBe(true)
        const expected = vector(full())
        expected[0] = 'name-2'
        expected[1] = undefined
        assertVector(tracking, expected)
      } finally {
        tracking.restore()
      }
      expect(db.prepare('SELECT name,description FROM user_scripts').get()).toEqual({
        name: 'name-2',
        description: null,
      })
    }))
  it('skips the second read only when the first value is undefined', () =>
    compare(({ db, update, hit, trace }) => {
      insert(db)
      const tracking = track(db, hit)
      try {
        expect(
          update(
            'script',
            tracedInput(hit, (key, _n, original) => (key === 'code' ? undefined : original)),
          ),
        ).toBe(true)
        expect(tracking.bindings[0]).toHaveLength(22)
      } finally {
        tracking.restore()
      }
      expect(trace.filter((item) => item.startsWith('code:'))).toEqual(['code:1'])
    }))
  it('preserves selected second undefined NOT NULL failure', () =>
    compare(({ db, update, hit, events }) => {
      insert(db)
      const tracking = track(db, hit)
      let result: Outcome
      try {
        result = attempt(() =>
          update(
            'script',
            tracedInput(hit, (key, n, original) =>
              key === 'code' && n === 2 ? undefined : original,
            ),
          ),
        )
        expect(result).toMatchObject({ ok: false, error: { code: 'SQLITE_CONSTRAINT_NOTNULL' } })
      } finally {
        tracking.restore()
      }
      expect(events).toEqual([])
      return comparable(result)
    }))
  it.each([null, undefined, 0, false, ''])(
    'retains malformed input JavaScript behavior %j',
    (input) =>
      compare(({ update, trace }) => {
        const result = attempt(() => call(update, 'script', input))
        expect(trace.slice(0, 2)).toEqual(['getDb', 'clock'])
        return comparable(result)
      }),
  )
  it('reads inherited/nonenumerable known keys without enumerating unknown keys', () =>
    compare(({ db, update, hit }) => {
      insert(db)
      const input = Object.create({ name: 'inherited' })
      Object.defineProperty(input, 'description', { get: () => null, enumerable: false })
      Object.defineProperty(input, 'unknown', {
        get() {
          throw new Error('unread')
        },
        enumerable: true,
      })
      const proxy = new Proxy(input, {
        ownKeys() {
          throw new Error('no enumeration')
        },
      })
      const tracking = track(db, hit)
      try {
        expect(call(update, 'script', proxy)).toBe(true)
        assertVector(tracking, ['inherited', null, NOW, 'script'])
      } finally {
        tracking.restore()
      }
    }))
  it.each([false, 0, '', null, {}, [], 1, 'false'])(
    'uses second flag getter truthiness %j',
    (value) =>
      compare(({ db, update, hit }) => {
        insert(db)
        const tracking = track(db, hit)
        try {
          expect(
            update(
              'script',
              tracedInput(hit, (key, n, original) =>
                FLAGS.has(key) && n === 2 ? value : original,
              ),
            ),
          ).toBe(true)
          for (const key of FLAGS)
            expect(tracking.bindings[0]?.[FIELDS.findIndex((field) => field === key)]).toBe(
              value ? 1 : 0,
            )
        } finally {
          tracking.restore()
        }
      }),
  )
  it.each([
    'getDb',
    'clock',
    'name:1',
    'description:2',
    'auto_update_enabled:2',
    'prepare',
    'run',
    'emit',
  ])('preserves the exact %s failure and stops later stages', (stage) =>
    compare(({ db, update, hit, trace, failAt, events }) => {
      insert(db)
      const sentinel = new Error(`fail:${stage}`)
      failAt(stage, sentinel)
      const tracking = track(db, hit)
      try {
        const result = attempt(() => update('script', tracedInput(hit)))
        expect(result).toEqual({ ok: false, error: sentinel })
        expect(trace.at(-1)).toBe(stage)
        expect(events).toEqual([])
        if (stage !== 'emit')
          expect(db.prepare('SELECT name FROM user_scripts').pluck().get()).toBe('Display')
        return comparable(result)
      } finally {
        tracking.restore()
      }
    }),
  )
  it.each([0, 1, 1.25])('appends the exact captured numeric clock %j', (now) =>
    compare(({ db, update, hit, setNow }) => {
      insert(db)
      setNow(now)
      const tracking = track(db, hit)
      try {
        expect(update('script', { description: 'clock' })).toBe(true)
        assertVector(tracking, ['clock', now, 'script'])
      } finally {
        tracking.restore()
      }
    }),
  )
  it('toggle stays a normal one-field update', () =>
    compare(({ db, toggle, hit, trace }) => {
      insert(db)
      const tracking = track(db, hit)
      try {
        expect(toggle('script', false)).toBe(true)
        assertVector(tracking, [0, NOW, 'script'])
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(['getDb', 'clock', 'prepare', 'run', 'emit', 'event:false'])
    }))
  it('returns the helper native result by identity without observing properties', () =>
    compare(({ db, raw, hit, trace }) => {
      insert(db)
      const result = Object.create(
        { native: true },
        {
          changes: {
            get() {
              throw new Error('unread changes')
            },
          },
          lastInsertRowid: {
            get() {
              throw new Error('unread rowid')
            },
          },
        },
      )
      const tracking = track(db, hit, { controlled: true, transform: () => result })
      try {
        expect(raw(db, ['name', 'updated_at'], ['changed', NOW, 'script'])).toBe(result)
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(['prepare', 'run'])
    }))
  it.each([
    { first: 1, second: 0, emits: true, returns: false },
    { first: 0, second: 2, emits: false, returns: true },
    { first: 2, second: 2, emits: true, returns: true },
  ])('reads changes independently before and after event %#', ({ first, second, emits, returns }) =>
    compare(({ db, update, hit, events, trace }) => {
      insert(db)
      let reads = 0
      const tracking = track(db, hit, {
        transform: (native) =>
          new Proxy(native, {
            get(target, key, receiver) {
              if (key === 'changes') {
                hit(`changes:${++reads}`)
                return reads === 1 ? first : second
              }
              if (key === 'lastInsertRowid') throw new Error('unread')
              return Reflect.get(target, key, receiver)
            },
          }),
      })
      try {
        expect(update('script', { name: 'changed' })).toBe(returns)
      } finally {
        tracking.restore()
      }
      expect(reads).toBe(2)
      expect(events).toEqual(emits ? [TOPIC] : [])
      expect(trace.filter((item) => item.startsWith('changes:') || item === 'emit')).toEqual(
        emits ? ['changes:1', 'emit', 'changes:2'] : ['changes:1', 'changes:2'],
      )
    }),
  )
  it.each([1, 2])('propagates the %i changes getter error after original effects', (at) =>
    compare(({ db, update, hit, events }) => {
      insert(db)
      let reads = 0
      const sentinel = new Error(`changes-${at}`)
      const tracking = track(db, hit, {
        transform: (native) =>
          new Proxy(native, {
            get(target, key, receiver) {
              if (key === 'changes') {
                if (++reads === at) throw sentinel
                return 1
              }
              return Reflect.get(target, key, receiver)
            },
          }),
      })
      try {
        expect(attempt(() => update('script', { name: 'changed' }))).toEqual({
          ok: false,
          error: sentinel,
        })
      } finally {
        tracking.restore()
      }
      expect(events).toEqual(at === 2 ? [TOPIC] : [])
      expect(db.prepare('SELECT name FROM user_scripts').pluck().get()).toBe('changed')
    }),
  )
  it('does not replace an undefined native result or inspect rowid', () =>
    compare(({ db, update, hit, events }) => {
      insert(db)
      const tracking = track(db, hit, { controlled: true, transform: () => undefined })
      try {
        const result = attempt(() => update('script', { name: 'changed' }))
        expect(result.ok).toBe(false)
        expect(events).toEqual([])
        return comparable(result)
      } finally {
        tracking.restore()
      }
    }))
  it.each([
    { key: 'name', value: null, code: 'SQLITE_CONSTRAINT_NOTNULL' },
    { key: 'include_rules_json', value: '{}', code: 'SQLITE_CONSTRAINT_CHECK' },
    { key: 'auto_update_enabled', value: 2, code: 'SQLITE_CONSTRAINT_CHECK' },
  ] satisfies { key: UserScriptUpdateColumn; value: string | number | null; code: string }[])(
    'preserves isolated $key constraint errors',
    ({ key, value, code }) =>
      compare(({ db, raw, events }) => {
        const before = insert(db)
        const result = attempt(() => raw(db, [key, 'updated_at'], [value, NOW, 'script']))
        expect(result).toMatchObject({ ok: false, error: { code } })
        expect(db.prepare('SELECT * FROM user_scripts').get()).toEqual(before)
        expect(events).toEqual([])
        return comparable(result)
      }),
  )
  it.each(['IGNORE', 'FAIL', 'ABORT'])('preserves BEFORE %s effects and events', (mode) =>
    compare(({ db, update, events }) => {
      insert(db)
      db.exec(
        `CREATE TABLE proof_side(value TEXT);CREATE TRIGGER proof BEFORE UPDATE ON user_scripts BEGIN INSERT INTO proof_side VALUES('before'); SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'refused'"}); END`,
      )
      const result = attempt(() => update('script', { name: 'changed' }))
      expect(result.ok).toBe(mode === 'IGNORE')
      if (result.ok) expect(result.value).toBe(false)
      expect(db.prepare('SELECT name FROM user_scripts').pluck().get()).toBe('Display')
      expect(db.prepare('SELECT count(*) FROM proof_side').pluck().get()).toBe(
        mode === 'ABORT' ? 0 : 1,
      )
      expect(events).toEqual([])
      return comparable(result)
    }),
  )
  it('AFTER deletion does not invent a post-write existence check', () =>
    compare(({ db, update, events }) => {
      insert(db)
      db.exec(
        'CREATE TRIGGER proof AFTER UPDATE ON user_scripts BEGIN DELETE FROM user_scripts WHERE id=NEW.id; END',
      )
      expect(update('script', { name: 'changed' })).toBe(true)
      expect(db.prepare('SELECT count(*) FROM user_scripts').pluck().get()).toBe(0)
      expect(events).toEqual([TOPIC])
    }))
  it('rolls back rows and topics on callback failure', () =>
    compare(({ db, update, events }) => {
      const before = insert(db)
      const sentinel = new Error('rollback')
      expect(
        attempt(() =>
          runUserScriptTransaction(() => {
            update('script', { name: 'changed' })
            throw sentinel
          }),
        ),
      ).toEqual({ ok: false, error: sentinel })
      expect(events).toEqual([])
      expect(db.prepare('SELECT * FROM user_scripts').get()).toEqual(before)
    }))
  it('discards caught inner topics without an outer scripts write masking leakage', () =>
    compare(({ db, update, events }) => {
      const before = insert(db)
      runUserScriptTransaction(() => {
        const inner = attempt(() =>
          runUserScriptTransaction(() => {
            update('script', { name: 'changed' })
            throw new Error('inner')
          }),
        )
        expect(inner.ok).toBe(false)
        changes.emitDataChanged(['sites'])
      })
      expect(events).toEqual([{ tables: ['sites'] }])
      expect(db.prepare('SELECT * FROM user_scripts').get()).toEqual(before)
    }))
  it('distinguishes callback completion from a real COMMIT failure', () =>
    compare(({ db, update, events }) => {
      const before = insert(db)
      db.exec(
        "CREATE TABLE proof_parent(id TEXT PRIMARY KEY);CREATE TABLE proof_deferred(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED);CREATE TRIGGER proof AFTER UPDATE ON user_scripts BEGIN INSERT INTO proof_deferred VALUES('missing'); END",
      )
      const observations: unknown[] = []
      const result = attempt(() =>
        runUserScriptTransaction(() => {
          const updated = update('script', { name: 'changed' })
          observations.push({
            updated,
            inTransaction: db.inTransaction,
            name: db.prepare('SELECT name FROM user_scripts').pluck().get(),
          })
          return updated
        }),
      )
      expect(observations).toEqual([{ updated: true, inTransaction: true, name: 'changed' }])
      expect(result).toMatchObject({ ok: false, error: { code: 'SQLITE_CONSTRAINT_FOREIGNKEY' } })
      expect(db.inTransaction).toBe(false)
      expect(events).toEqual([])
      expect(db.prepare('SELECT * FROM user_scripts').get()).toEqual(before)
      return comparable(result)
    }))
  it('keeps earlier autocommit writes/events after a later failure', () =>
    compare(({ db, update, events }) => {
      insert(db)
      expect(update('script', { name: 'committed' })).toBe(true)
      expect(attempt(() => call(update, 'script', { code: null })).ok).toBe(false)
      expect(db.prepare('SELECT name FROM user_scripts').pluck().get()).toBe('committed')
      expect(events).toEqual([TOPIC])
    }))
  it('keeps synchronous reentrant visibility and guarded listener errors', () =>
    compare(({ db, update, toggle, events }) => {
      insert(db)
      let entered = false
      const observed: unknown[] = []
      const offError = changes.subscribeDataChanges(() => {
        throw new Error('guarded')
      })
      const offNested = changes.subscribeDataChanges(() => {
        if (entered) return
        entered = true
        observed.push(
          db.prepare('SELECT name FROM user_scripts').pluck().get(),
          toggle('script', false),
        )
      })
      try {
        expect(update('script', { name: 'visible' })).toBe(true)
      } finally {
        offNested()
        offError()
      }
      expect(observed).toEqual(['visible', true])
      expect(events).toEqual([TOPIC, TOPIC])
      expect(db.prepare('SELECT enabled FROM user_scripts').pluck().get()).toBe(0)
    }))
  it('keeps the helper lifecycle explicit and closed-handle error', () =>
    compare(({ db, raw, trace }) => {
      insert(db)
      expect(raw(db, ['name', 'updated_at'], ['changed', NOW, 'script']).changes).toBe(1)
      expect(trace).toEqual([])
      db.close()
      const result = attempt(() => raw(db, ['name', 'updated_at'], ['closed', NOW, 'script']))
      expect(result.ok).toBe(false)
      return comparable(result)
    }))
})

describe('update regression controls', () => {
  it('distinguishes selected-only targets from an all-column UPDATE', () => {
    const observations = []
    for (const wrong of [false, true]) {
      const db = initialize()
      insert(db)
      createAudit(db)
      try {
        if (wrong)
          createDrizzleClient(db)
            .update(userScripts)
            .set({
              name: 'new',
              description: sql`${userScripts.description}`,
              updated_at: sql`${NOW}`,
            })
            .where(eq(userScripts.id, 'script'))
            .run()
        else updateUserScriptRow(db, ['name', 'updated_at'], ['new', NOW, 'script'])
        observations.push(
          db.prepare('SELECT column_name FROM proof_audit ORDER BY column_name').all(),
        )
      } finally {
        db.close()
      }
    }
    expect(observations[0]).toEqual([{ column_name: 'name' }, { column_name: 'updated_at' }])
    expect(observations[1]).toContainEqual({ column_name: 'description' })
  })
  it('distinguishes present undefined from Drizzle skipping an assignment', () => {
    const observations = []
    for (const wrong of [false, true]) {
      const db = initialize()
      insert(db, { description: 'before' })
      try {
        if (wrong)
          createDrizzleClient(db)
            .update(userScripts)
            .set({ description: undefined, updated_at: sql`${NOW}` })
            .where(eq(userScripts.id, 'script'))
            .run()
        else
          Reflect.apply(updateUserScriptRow, undefined, [
            db,
            ['description', 'updated_at'],
            [undefined, NOW, 'script'],
          ])
        observations.push(db.prepare('SELECT description FROM user_scripts').pluck().get())
      } finally {
        db.close()
      }
    }
    expect(observations).toEqual([null, 'before'])
  })
  it('distinguishes a raw clock from a Date encoder on the same SQL column', () => {
    const db = initialize()
    insert(db)
    try {
      expect(updateUserScriptRow(db, ['name', 'updated_at'], ['new', 17, 'script']).changes).toBe(1)
      const encoded = attempt(() =>
        createDrizzleClient(db)
          .update(userScripts)
          .set({ name: 'new', updated_at: sql`${sql.param(17, userScripts.updated_at)}` })
          .where(and(eq(userScripts.id, 'script'), isNull(userScripts.deleted_at)))
          .run(),
      )
      expect(encoded.ok).toBe(false)
      if (!encoded.ok) expect(encoded.error).toBeInstanceOf(TypeError)
    } finally {
      db.close()
    }
  })
  it('rejects caching the first getter result in a real write', () => {
    const observations = []
    for (const wrong of [false, true]) {
      const db = initialize()
      insert(db)
      let reads = 0
      const data = {
        get name() {
          return `name-${++reads}`
        },
      }
      try {
        if (wrong) {
          const first = data.name
          oldUpdateUserScriptRow(db, ['name', 'updated_at'], [first, NOW, 'script'])
        } else {
          createOldUserScriptService({
            getDb: () => db,
            nowMillis: () => NOW,
            emitDataChanged: () => {},
          }).updateScript('script', data)
        }
        observations.push({
          reads,
          stored: db.prepare('SELECT name FROM user_scripts').pluck().get(),
        })
      } finally {
        db.close()
      }
    }
    expect(observations).toEqual([
      { reads: 2, stored: 'name-2' },
      { reads: 1, stored: 'name-1' },
    ])
  })
})
