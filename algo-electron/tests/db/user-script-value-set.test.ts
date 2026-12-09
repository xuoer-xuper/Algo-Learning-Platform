import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import * as valueSet from '../../electron/db/repositories/userScript/value-set'
import { setUserScriptValue } from '../../electron/db/repositories/userScriptRuntimeRepository'
import * as dataEvents from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import type { userScriptValues } from '../../src/main/db/schema'
import type { DataTable } from '../../src/shared/types/data'
import {
  createUserScriptValueSetOracle,
  oldFindUserScriptValueIdentityRow,
  oldPrepareInsertUserScriptValueRow,
  oldPrepareUpdateUserScriptValueRow,
} from './user-script-value-set-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const NOW = 1_760_000_000_123
const UUID = '11111111-1111-4111-8111-111111111111'
const JSON_VALUE = '{"nested":[false,null,7]}'
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Fault = { stage: string; error: unknown }
type Scenario = {
  original: boolean
  db: Database.Database
  trace: string[]
  events: (readonly DataTable[])[]
  set: typeof setUserScriptValue
  find: typeof valueSet.findUserScriptValueIdentityRow
  update: typeof valueSet.prepareUpdateUserScriptValueRow
  insert: typeof valueSet.prepareInsertUserScriptValueRow
}

afterEach(() => vi.restoreAllMocks())

function initialize() {
  const db = new Database(':memory:')
  db.exec(baseline)
  db.pragma('foreign_keys = ON')
  return db
}

function seed(
  db: Database.Database,
  options: { scriptId?: string; key?: string; id?: string | null; deletedAt?: number | null } = {},
) {
  const { scriptId = 'script', key = 'key', id = 'value', deletedAt = null } = options
  db.prepare(
    `INSERT OR IGNORE INTO user_scripts
     (id,name,match_urls_json,code,created_at,updated_at,identity_name,deleted_at)
     VALUES (?,?,'[]','synthetic',0,1,?,?)`,
  ).run(scriptId, scriptId, scriptId, deletedAt)
  db.prepare('INSERT INTO user_script_values VALUES (?,?,?,\'"old"\',0,1)').run(id, scriptId, key)
}

function rows(db: Database.Database) {
  return db.prepare('SELECT * FROM user_script_values ORDER BY script_id,value_key').all()
}

function snapshot(db: Database.Database) {
  const tables = db
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name",
    )
    .all()
  return {
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    rows: tables.map(({ name }) =>
      db.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}"`).all(),
    ),
    counters: db.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    inTransaction: db.inTransaction,
  }
}

function attempt(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
  } catch (error) {
    return { ok: false, error }
  }
}

function comparable(result: Outcome) {
  return !result.ok && result.error instanceof Error
    ? {
        ok: false,
        error: {
          name: result.error.name,
          message: result.error.message,
          ...('code' in result.error ? { code: result.error.code } : {}),
        },
      }
    : result
}

function compare(operation: (scenario: Scenario) => unknown) {
  const outcomes = []
  for (const original of [true, false]) {
    const db = initialize()
    const trace: string[] = []
    const events: (readonly DataTable[])[] = []
    vi.spyOn(connection, 'getDb').mockImplementation(() => {
      trace.push('getDb')
      return db
    })
    vi.spyOn(Date, 'now').mockImplementation(() => {
      trace.push('clock')
      return NOW
    })
    vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
      trace.push('uuid')
      return UUID
    })
    vi.spyOn(dataEvents, 'emitDataChanged').mockImplementation((tables) => {
      trace.push('event')
      events.push([...tables])
    })
    try {
      const result = operation({
        original,
        db,
        trace,
        events,
        set: original
          ? createUserScriptValueSetOracle({
              getDb: connection.getDb,
              crypto,
              nowMillis,
              emitDataChanged: dataEvents.emitDataChanged,
            }).setUserScriptValue
          : setUserScriptValue,
        find: original
          ? oldFindUserScriptValueIdentityRow
          : valueSet.findUserScriptValueIdentityRow,
        update: original
          ? oldPrepareUpdateUserScriptValueRow
          : valueSet.prepareUpdateUserScriptValueRow,
        insert: original
          ? oldPrepareInsertUserScriptValueRow
          : valueSet.prepareInsertUserScriptValueRow,
      })
      outcomes.push({ result, trace, events, state: snapshot(db) })
    } finally {
      vi.restoreAllMocks()
      if (db.open) db.close()
    }
  }
  assert.deepStrictEqual(outcomes[1], outcomes[0])
}

const SQL = {
  select: 'select id from user_script_values where script_id = ? and value_key = ?',
  update: 'update user_script_values set value_json = ?,updated_at = ? where id = ?',
  insert:
    'insert into user_script_values id,script_id,value_key,value_json,created_at,updated_at values ?,?,?,?,?,?',
}

function observe(
  db: Database.Database,
  trace: string[],
  options: {
    fail?: Fault
    transform?: (result: Database.RunResult) => Database.RunResult
    afterGet?: () => void
  } = {},
) {
  const bindings: unknown[][] = []
  const results: Database.RunResult[] = []
  const queries: string[] = []
  const restores: (() => void)[] = []
  const originalPrepare = db.prepare.bind(db)
  const prepare = vi.spyOn(db, 'prepare').mockImplementation((query) => {
    const normalized = query
      .replaceAll('"user_script_values".', '')
      .replaceAll('"', '')
      .replace(/[()]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*,\s*/g, ',')
      .trim()
      .toLowerCase()
    const kind = normalized.split(' ')[0]
    assert.ok(kind === 'select' || kind === 'update' || kind === 'insert')
    expect(normalized).toBe(SQL[kind])
    trace.push(`prepare:${kind}`)
    queries.push(normalized)
    if (options.fail?.stage === `prepare:${kind}`) throw options.fail.error
    const statement = originalPrepare(query)
    if (kind === 'select') {
      const nativeGet = statement.get.bind(statement)
      const get = vi.spyOn(statement, 'get').mockImplementation((...args: unknown[]) => {
        trace.push('get')
        bindings.push(args)
        if (options.fail?.stage === 'get') throw options.fail.error
        const result = nativeGet(...args)
        options.afterGet?.()
        return result
      })
      restores.push(() => get.mockRestore())
    } else {
      const nativeRun = statement.run.bind(statement)
      const run = vi.spyOn(statement, 'run').mockImplementation((...args: unknown[]) => {
        trace.push(`run:${kind}`)
        bindings.push(args)
        if (options.fail?.stage === `run:${kind}`) throw options.fail.error
        const result = nativeRun(...args)
        const returned = options.transform ? options.transform(result) : result
        results.push(returned)
        return returned
      })
      restores.push(() => run.mockRestore())
    }
    return statement
  })
  return {
    bindings,
    results,
    queries,
    restore() {
      prepare.mockRestore()
      for (const restore of restores) restore()
    },
  }
}

describe('value identity and eager ordinary writes', () => {
  it('truthfully exposes nullable identity and return without widening inputs', () => {
    expectTypeOf(setUserScriptValue).toEqualTypeOf<
      (scriptId: string, key: string, value: unknown) => string | null
    >()
    expectTypeOf(valueSet.findUserScriptValueIdentityRow).returns.toEqualTypeOf<
      Pick<typeof userScriptValues.$inferSelect, 'id'> | undefined
    >()
    expectTypeOf(valueSet.prepareUpdateUserScriptValueRow).returns.toEqualTypeOf<{
      run(values: { valueJson: string; now: number; id: string | null }): Database.RunResult
    }>()
  })

  it.each([0, -17, NOW])('uses id-only lookup and exact 2/3/6 raw bindings at time %s', (now) => {
    compare(({ db, find, update, insert, trace, events }) => {
      seed(db, { scriptId: ' script ', key: ' key ' })
      const tracking = observe(db, trace)
      try {
        expect(find(db, ' script ', ' key ')).toEqual({ id: 'value' })
        expect(find(db, ' script ', 'missing')).toBeUndefined()
        const updateStatement = update(db)
        expect(trace.at(-1)).toBe('prepare:update')
        const updated = updateStatement.run({ valueJson: JSON_VALUE, now, id: 'value' })
        expect(updated).toBe(tracking.results[0])
        const insertStatement = insert(db)
        expect(trace.at(-1)).toBe('prepare:insert')
        const inserted = insertStatement.run({
          id: UUID,
          scriptId: ' script ',
          key: ' other ',
          valueJson: 'false',
          now,
        })
        expect(inserted).toBe(tracking.results[1])
        expect(tracking.bindings).toEqual([
          [' script ', ' key '],
          [' script ', 'missing'],
          [JSON_VALUE, now, 'value'],
          [UUID, ' script ', ' other ', 'false', now, now],
        ])
      } finally {
        tracking.restore()
      }
      expect(trace).not.toContain('getDb')
      expect(trace).not.toContain('clock')
      expect(trace).not.toContain('uuid')
      expect(events).toEqual([])
    })
  })

  it.each([
    { id: 'value', deletedAt: null, scriptId: 'script', key: 'key' },
    { id: null, deletedAt: 0, scriptId: 'script', key: 'key' },
    { id: '', deletedAt: null, scriptId: ' script ', key: ' key ' },
    { id: 'value', deletedAt: null, scriptId: '中文😀', key: "' OR 1=1 --" },
  ])('preserves found identity and literal script/key %#', (options) => {
    compare(({ db, set, trace, events }) => {
      seed(db, options)
      seed(db, { scriptId: options.scriptId, key: 'adjacent', id: 'adjacent' })
      seed(db, { scriptId: 'sibling', key: options.key, id: 'sibling' })
      const tracking = observe(db, trace)
      try {
        expect(set(options.scriptId, options.key, { nested: [false, null, 7] })).toBe(options.id)
        expect(tracking.bindings).toEqual([
          [options.scriptId, options.key],
          [JSON_VALUE, NOW, options.id],
        ])
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual([
        'getDb',
        'clock',
        'prepare:select',
        'get',
        'prepare:update',
        'run:update',
        'event',
      ])
      expect(events).toEqual([['scripts']])
      expect(
        db
          .prepare(
            'SELECT value_json,created_at,updated_at FROM user_script_values WHERE script_id=? AND value_key=?',
          )
          .get(options.scriptId, options.key),
      ).toEqual({
        value_json: options.id === null ? '"old"' : JSON_VALUE,
        created_at: 0,
        updated_at: options.id === null ? 1 : NOW,
      })
      expect(
        db
          .prepare("SELECT value_json FROM user_script_values WHERE id IN ('adjacent','sibling')")
          .all(),
      ).toEqual([{ value_json: '"old"' }, { value_json: '"old"' }])
    })
  })

  it('serializes once before handle/clock and generates UUID only after a missing lookup', () => {
    compare(({ db, set, trace, events }) => {
      seed(db)
      const value = {
        toJSON: () => {
          trace.push('json')
          return { nested: [false, null, 7] }
        },
      }
      const tracking = observe(db, trace)
      try {
        expect(set('script', 'missing', value)).toBe(UUID)
        expect(tracking.bindings).toEqual([
          ['script', 'missing'],
          [UUID, 'script', 'missing', JSON_VALUE, NOW, NOW],
        ])
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual([
        'json',
        'getDb',
        'clock',
        'prepare:select',
        'get',
        'uuid',
        'prepare:insert',
        'run:insert',
        'event',
      ])
      expect(events).toEqual([['scripts']])
    })
  })

  it('observes toJSON side effects before looking up the branch', () => {
    compare(({ db, set, trace }) => {
      const value = {
        toJSON() {
          trace.push('json')
          seed(db)
          return 9
        },
      }
      expect(set('script', 'key', value)).toBe('value')
      expect(trace).toEqual(['json', 'getDb', 'clock', 'event'])
      expect(rows(db)).toEqual([
        {
          id: 'value',
          script_id: 'script',
          value_key: 'key',
          value_json: '9',
          created_at: 0,
          updated_at: NOW,
        },
      ])
    })
  })

  it.each(['update', 'insert'] as const)(
    'ignores every result field after %s, including diagnostic zero changes',
    (kind) => {
      compare(({ db, set, trace, events }) => {
        seed(db)
        db.exec(
          `CREATE TRIGGER ignore_value BEFORE ${kind.toUpperCase()} ON user_script_values BEGIN SELECT RAISE(IGNORE); END`,
        )
        const before = rows(db)
        const tracking = observe(db, trace, {
          transform: (result) =>
            new Proxy(result, {
              get() {
                throw new Error('Result must not be inspected')
              },
            }),
        })
        try {
          expect(set('script', kind === 'update' ? 'key' : 'missing', 7)).toBe(
            kind === 'update' ? 'value' : UUID,
          )
        } finally {
          tracking.restore()
        }
        expect(events).toEqual([['scripts']])
        expect(rows(db)).toEqual(before)
      })
    },
  )

  it('still executes and notifies when the row disappears after identity lookup', () => {
    compare(({ db, set, trace, events }) => {
      seed(db)
      const remove = db.prepare('DELETE FROM user_script_values WHERE id=?')
      const tracking = observe(db, trace, {
        afterGet: () => {
          remove.run('value')
        },
      })
      try {
        expect(set('script', 'key', 3)).toBe('value')
        expect(tracking.results[0]?.changes).toBe(0)
      } finally {
        tracking.restore()
      }
      expect(rows(db)).toEqual([])
      expect(events).toEqual([['scripts']])
      expect(trace).not.toContain('uuid')
    })
  })

  it('does no extra connection lifecycle or transaction work', () => {
    compare(({ db, set, trace }) => {
      seed(db)
      const guards = (
        ['exec', 'pragma', 'close', 'transaction', 'backup', 'defaultSafeIntegers'] as const
      ).map((method) =>
        vi.spyOn(db, method).mockImplementation(() => {
          throw new Error(`Unexpected ${method}`)
        }),
      )
      try {
        expect(set('script', 'key', 3)).toBe('value')
        expect(set('script', 'new', 4)).toBe(UUID)
      } finally {
        for (const guard of guards) guard.mockRestore()
      }
      expect(trace.filter((item) => item === 'getDb')).toHaveLength(2)
      expect(trace.filter((item) => item === 'clock')).toHaveLength(2)
      expect(trace.filter((item) => item === 'uuid')).toHaveLength(1)
    })
  })
})

describe('validation, failures and ID read order', () => {
  it.each([
    { scriptId: '', key: '', field: 'scriptId' },
    { scriptId: ' \t ', key: 'key', field: 'scriptId' },
    { scriptId: null, key: 'key', field: 'scriptId' },
    { scriptId: 'script', key: ' ', field: 'key' },
    { scriptId: 'script', key: 17, field: 'key' },
  ])('validates $field before JSON, handle or clock', ({ scriptId, key, field }) => {
    compare(({ set, trace, events }) => {
      const result = attempt(() =>
        set(scriptId as string, key as string, {
          toJSON: () => {
            throw new Error('Unexpected serialization')
          },
        }),
      )
      assert.ok(!result.ok)
      expect(result.error).toEqual(
        new TypeError(`Userscript runtime ${field} must be a non-empty string`),
      )
      expect(trace).toEqual([])
      expect(events).toEqual([])
      return comparable(result)
    })
  })

  it.each(['undefined', 'function', 'symbol', 'bigint', 'cycle', 'toJSON throw'] as const)(
    'preserves %s serialization failure before connection access',
    (kind) => {
      compare(({ set, trace, events }) => {
        const cycle: Record<string, unknown> = {}
        cycle.self = cycle
        const values = {
          undefined,
          function: () => 0,
          symbol: Symbol('value'),
          bigint: 1n,
          cycle,
          'toJSON throw': {
            toJSON() {
              throw new Error('json sentinel')
            },
          },
        }
        const result = attempt(() => set('script', 'key', values[kind]))
        assert.ok(!result.ok)
        expect(trace).toEqual([])
        expect(events).toEqual([])
        return comparable(result)
      })
    },
  )

  it.each([
    { stage: 'getDb', kind: 'update' },
    { stage: 'clock', kind: 'update' },
    { stage: 'prepare:select', kind: 'update' },
    { stage: 'get', kind: 'update' },
    { stage: 'prepare:update', kind: 'update' },
    { stage: 'run:update', kind: 'update' },
    { stage: 'uuid', kind: 'insert' },
    { stage: 'prepare:insert', kind: 'insert' },
    { stage: 'run:insert', kind: 'insert' },
  ] as const)('propagates exact $stage failure with no later write/event', ({ stage, kind }) => {
    const error = { sentinel: stage }
    compare(({ db, set, trace, events }) => {
      seed(db)
      const before = rows(db)
      if (stage === 'getDb')
        vi.mocked(connection.getDb).mockImplementation(() => {
          trace.push(stage)
          throw error
        })
      if (stage === 'clock')
        vi.mocked(Date.now).mockImplementation(() => {
          trace.push(stage)
          throw error
        })
      if (stage === 'uuid')
        vi.mocked(crypto.randomUUID).mockImplementation(() => {
          trace.push(stage)
          throw error
        })
      const tracking = observe(db, trace, { fail: { stage, error } })
      try {
        const result = attempt(() => set('script', kind === 'update' ? 'key' : 'missing', 9))
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
      } finally {
        tracking.restore()
      }
      const complete = [
        'getDb',
        'clock',
        'prepare:select',
        'get',
        ...(kind === 'insert' ? ['uuid'] : []),
        `prepare:${kind}`,
        `run:${kind}`,
      ]
      expect(trace).toEqual(complete.slice(0, complete.indexOf(stage) + 1))
      expect(events).toEqual([])
      expect(rows(db)).toEqual(before)
    })
  })

  it.each([0, 1, 2])(
    'diagnostic identity access #%s keeps eager prepare and post-event read',
    (throwAt) => {
      const error = { sentinel: 'id accessor', throwAt }
      compare(({ original, db, set, trace, events }) => {
        seed(db)
        let reads = 0
        let returnedId = 'value'
        const identity = {
          get id() {
            trace.push(`id:${++reads}`)
            if (reads === throwAt) throw error
            return returnedId
          },
        }
        const emit = vi.mocked(dataEvents.emitDataChanged).mockImplementation((tables) => {
          trace.push('event')
          events.push([...tables])
          returnedId = 'changed-by-event'
        })
        const originalPrepare = db.prepare.bind(db)
        const prepare = vi.spyOn(db, 'prepare').mockImplementation((query) => {
          const statement = originalPrepare(query)
          if (/SELECT/i.test(query)) {
            vi.spyOn(statement, 'get').mockImplementation(() => {
              trace.push('lookup')
              return identity
            })
          } else {
            trace.push('prepare:update')
            const run = statement.run.bind(statement)
            vi.spyOn(statement, 'run').mockImplementation((...args: unknown[]) => {
              trace.push('run:update')
              return run(...args)
            })
          }
          return statement
        })
        const lookup = original
          ? undefined
          : vi.spyOn(valueSet, 'findUserScriptValueIdentityRow').mockImplementation(() => {
              trace.push('lookup')
              return identity
            })
        let result: Outcome
        try {
          result = attempt(() => set('script', 'key', 9))
        } finally {
          prepare.mockRestore()
          lookup?.mockRestore()
          emit.mockRestore()
        }
        if (throwAt) {
          assert.ok(!result.ok)
          expect(result.error).toBe(error)
        } else {
          expect(result).toEqual({ ok: true, value: 'changed-by-event' })
        }
        const complete = [
          'getDb',
          'clock',
          'lookup',
          'prepare:update',
          'id:1',
          'run:update',
          'event',
          'id:2',
        ]
        expect(trace).toEqual(throwAt === 1 ? complete.slice(0, 5) : complete)
        expect(events).toEqual(throwAt === 1 ? [] : [['scripts']])
        expect(db.prepare('SELECT value_json FROM user_script_values').get()).toEqual({
          value_json: throwAt === 1 ? '"old"' : '9',
        })
        return result
      })
    },
  )

  it.each(['update', 'insert'] as const)(
    'emitter failure follows the successful %s and prevents return',
    (kind) => {
      const error = { sentinel: 'event' }
      compare(({ db, set, trace, events }) => {
        seed(db)
        vi.mocked(dataEvents.emitDataChanged).mockImplementation(() => {
          trace.push('event')
          throw error
        })
        const tracking = observe(db, trace)
        try {
          const result = attempt(() => set('script', kind === 'update' ? 'key' : 'missing', 9))
          assert.ok(!result.ok)
          expect(result.error).toBe(error)
        } finally {
          tracking.restore()
        }
        expect(events).toEqual([])
        expect(trace.at(-1)).toBe('event')
        expect(
          db
            .prepare('SELECT value_json FROM user_script_values WHERE value_key=?')
            .get(kind === 'update' ? 'key' : 'missing'),
        ).toEqual({ value_json: '9' })
      })
    },
  )
})

describe('finite causal counterexamples', () => {
  it.each(['IS NULL', 'key upsert'] as const)(
    'distinguishes ordinary NULL equality from %s',
    (wrong) => {
      const states = []
      for (const altered of [false, true]) {
        const db = initialize()
        try {
          seed(db, { id: null })
          if (!altered)
            oldPrepareUpdateUserScriptValueRow(db).run({ id: null, valueJson: '9', now: NOW })
          else if (wrong === 'IS NULL')
            db.prepare(
              'UPDATE user_script_values SET value_json=?,updated_at=? WHERE id IS NULL',
            ).run('9', NOW)
          else
            db.prepare(
              'INSERT INTO user_script_values VALUES (?,?,?,?,?,?) ON CONFLICT(script_id,value_key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at',
            ).run(UUID, 'script', 'key', '9', NOW, NOW)
          states.push(rows(db))
        } finally {
          db.close()
        }
      }
      expect(states[0]).toEqual([
        {
          id: null,
          script_id: 'script',
          value_key: 'key',
          value_json: '"old"',
          created_at: 0,
          updated_at: 1,
        },
      ])
      expect(states[1]).not.toEqual(states[0])
    },
  )
})
