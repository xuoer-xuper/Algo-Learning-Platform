import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { deleteScript } from '../../electron/db/repositories/userScript/mutations'
import { deleteUserScriptRow } from '../../electron/db/repositories/userScript/delete'
import { emitDataChanged, subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import type { DataChangedPayload } from '../../src/shared/types/data'
import { createUserScriptDeleteOracle, oldDeleteUserScriptRow } from './user-script-delete-oracle'
import { insert, snapshot } from './user-script-list-fixture'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Scenario = {
  db: Database.Database
  remove: typeof deleteScript
  raw: typeof deleteUserScriptRow
  trace: string[]
  events: DataChangedPayload[]
}

afterEach(() => vi.restoreAllMocks())

function attempt(run: () => unknown): Outcome {
  try {
    return { ok: true, value: run() }
  } catch (error) {
    return { ok: false, error }
  }
}

function comparable(result: Outcome) {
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

function initialize(): Database.Database {
  const db = new Database(':memory:')
  db.exec(baseline)
  db.pragma('foreign_keys = ON')
  return db
}

function compare(run: (scenario: Scenario) => unknown): void {
  const observations = []
  for (const original of [true, false]) {
    const db = initialize()
    const trace: string[] = []
    const events: DataChangedPayload[] = []
    const getter = vi.spyOn(connection, 'getDb').mockImplementation(() => {
      trace.push('getDb')
      return db
    })
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('Unexpected delete clock')
    })
    const uuid = vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
      throw new Error('Unexpected delete UUID')
    })
    const off = subscribeDataChanges((event) => {
      events.push(event)
      trace.push('event')
    })
    try {
      const result = run({
        db,
        trace,
        events,
        remove: original
          ? createUserScriptDeleteOracle({ getDb: connection.getDb, emitDataChanged }).deleteScript
          : deleteScript,
        raw: original ? oldDeleteUserScriptRow : deleteUserScriptRow,
      })
      expect(clock).not.toHaveBeenCalled()
      expect(uuid).not.toHaveBeenCalled()
      observations.push({ result, trace, events, state: snapshot(db) })
    } finally {
      off()
      getter.mockRestore()
      clock.mockRestore()
      uuid.mockRestore()
      if (db.open) db.close()
    }
  }
  expect(observations[1]).toEqual(observations[0])
}

function observe(
  db: Database.Database,
  trace: string[],
  options: {
    fail?: { stage: 'prepare' | 'run'; error: unknown }
    transform?: (result: Database.RunResult) => Database.RunResult
  } = {},
) {
  const queries: string[] = []
  const bindings: unknown[][] = []
  const results: Database.RunResult[] = []
  const restores: (() => void)[] = []
  const nativePrepare = db.prepare.bind(db)
  const preparation = vi.spyOn(db, 'prepare').mockImplementation((query) => {
    trace.push('prepare')
    queries.push(query)
    if (options.fail?.stage === 'prepare') throw options.fail.error
    const statement = nativePrepare(query)
    const nativeRun = statement.run.bind(statement)
    const execution = vi.spyOn(statement, 'run').mockImplementation((...args: unknown[]) => {
      trace.push('run')
      bindings.push(args)
      if (options.fail?.stage === 'run') throw options.fail.error
      const result = nativeRun(...args)
      const returned = options.transform ? options.transform(result) : result
      results.push(returned)
      return returned
    })
    restores.push(() => execution.mockRestore())
    return statement
  })
  return {
    queries,
    bindings,
    results,
    restore() {
      preparation.mockRestore()
      for (const restore of restores) restore()
    },
  }
}

function oneBinding(tracking: ReturnType<typeof observe>, id: unknown): void {
  expect(tracking.queries).toHaveLength(1)
  expect(tracking.bindings).toHaveLength(1)
  expect(tracking.bindings[0]).toHaveLength(1)
  expect(Object.is(tracking.bindings[0]?.[0], id)).toBe(true)
}

function changesResult(result: Database.RunResult, read: () => unknown): Database.RunResult {
  return new Proxy(result, {
    get(target, key, receiver) {
      if (key === 'changes') return read()
      if (key === 'lastInsertRowid') throw new Error('Unexpected result rowid access')
      return Reflect.get(target, key, receiver)
    },
  })
}

describe('physical user-script deletion', () => {
  it('keeps the public string/boolean and internal native-result types', () => {
    expectTypeOf(deleteScript).toEqualTypeOf<(id: string) => boolean>()
    expectTypeOf(deleteUserScriptRow).toEqualTypeOf<
      (db: Database.Database, id: string) => Database.RunResult
    >()
  })

  it.each(['script', '', "quote'_%\\", '中文😀', 'with\0nul', '\ud800'])(
    'physically deletes the literal ID %j and preserves the original one argument',
    (id) => {
      compare(({ db, remove, trace, events }) => {
        insert(db, { id })
        insert(db, { id: 'untouched', identity_name: 'untouched' })
        const tracking = observe(db, trace)
        try {
          expect(remove(id)).toBe(true)
          oneBinding(tracking, id)
          expect(tracking.results[0]?.changes).toBe(1)
        } finally {
          tracking.restore()
        }
        expect(trace).toEqual(['getDb', 'prepare', 'run', 'event'])
        expect(events).toEqual([{ tables: ['scripts'] }])
        expect(db.prepare('SELECT id FROM user_scripts').all()).toEqual([{ id: 'untouched' }])
        expect(remove(id)).toBe(false)
        expect(events).toHaveLength(1)
      })
    },
  )

  it.each([0, 1, -1])('physically deletes tombstone timestamp %s', (deletedAt) => {
    compare(({ db, remove, events }) => {
      insert(db, { deleted_at: deletedAt })
      expect(remove('script')).toBe(true)
      expect(db.prepare('SELECT * FROM user_scripts').all()).toEqual([])
      expect(events).toEqual([{ tables: ['scripts'] }])
    })
  })

  it.each([null, undefined, 'missing'])(
    'executes bound equality for %s without deleting anonymous rows',
    (id) => {
      compare(({ db, remove, trace, events }) => {
        insert(db, { id: null })
        insert(db, { id: null, identity_name: 'second anonymous' })
        const tracking = observe(db, trace)
        try {
          expect(Reflect.apply(remove, undefined, [id])).toBe(false)
          oneBinding(tracking, id)
        } finally {
          tracking.restore()
        }
        expect(trace).toEqual(['getDb', 'prepare', 'run'])
        expect(events).toEqual([])
        expect(db.prepare('SELECT id FROM user_scripts').all()).toEqual([
          { id: null },
          { id: null },
        ])
      })
    },
  )

  it.each([
    { name: 'number', id: 7 },
    { name: 'bigint', id: 7n },
    { name: 'buffer', id: Buffer.from('script') },
    { name: 'empty array', id: [] },
    { name: 'single array', id: ['script'] },
    { name: 'multiple array', id: ['script', 'extra'] },
    { name: 'nested array', id: [['script']] },
    { name: 'plain object', id: {} },
    { name: 'named object', id: { id: 'script' } },
    { name: 'boolean', id: true },
    { name: 'symbol', id: Symbol('script') },
  ])('preserves the native $name binding outcome and reference', ({ id }) => {
    compare(({ db, remove, trace, events }) => {
      insert(db)
      insert(db, { id: '7', identity_name: 'numeric' })
      const tracking = observe(db, trace)
      let result: Outcome
      try {
        result = attempt(() => Reflect.apply(remove, undefined, [id]))
        oneBinding(tracking, id)
      } finally {
        tracking.restore()
      }
      expect(events).toEqual(result.ok && result.value === true ? [{ tables: ['scripts'] }] : [])
      return comparable(result)
    })
  })

  it.each([false, true])('returns the exact native result with safeIntegers=%s', (safe) => {
    compare(({ db, raw, trace, events }) => {
      insert(db)
      db.defaultSafeIntegers(safe)
      const tracking = observe(db, trace)
      let result: Database.RunResult
      try {
        result = raw(db, 'script')
        expect(result).toBe(tracking.results[0])
        oneBinding(tracking, 'script')
      } finally {
        tracking.restore()
      }
      expect(events).toEqual([])
      expect(trace).toEqual(['prepare', 'run'])
      expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
      return Object.getOwnPropertyDescriptors(result)
    })
  })

  it('passes through result prototype/descriptors without reading either result property', () => {
    const prototype = { marker: 'native-result' }
    compare(({ db, raw, trace, events }) => {
      insert(db)
      let reads = 0
      const tracking = observe(db, trace, {
        transform(result) {
          Object.setPrototypeOf(result, prototype)
          Object.defineProperty(result, 'private', { value: 42, enumerable: false })
          return changesResult(result, () => {
            reads++
            throw new Error('Unexpected changes read in helper')
          })
        },
      })
      try {
        const result = raw(db, 'script')
        expect(result).toBe(tracking.results[0])
        expect(Object.getPrototypeOf(result)).toBe(prototype)
        expect(Object.getOwnPropertyDescriptor(result, 'private')).toEqual({
          value: 42,
          writable: false,
          enumerable: false,
          configurable: false,
        })
        expect(reads).toBe(0)
      } finally {
        tracking.restore()
      }
      expect(events).toEqual([])
    })
  })

  it('acquires once and uses only prepare/run without configuring or transacting the handle', () => {
    compare(({ db, remove, trace }) => {
      insert(db)
      const forbidden = [
        vi.spyOn(db, 'exec'),
        vi.spyOn(db, 'pragma'),
        vi.spyOn(db, 'close'),
        vi.spyOn(db, 'transaction'),
        vi.spyOn(db, 'backup'),
        vi.spyOn(db, 'defaultSafeIntegers'),
        vi.spyOn(db, 'serialize'),
      ]
      const tracking = observe(db, trace)
      try {
        expect(remove('script')).toBe(true)
        oneBinding(tracking, 'script')
        expect(connection.getDb).toHaveBeenCalledTimes(1)
        for (const method of forbidden) expect(method).not.toHaveBeenCalled()
      } finally {
        tracking.restore()
        for (const method of forbidden) method.mockRestore()
      }
    })
  })
})

describe('original failure and changes-read stages', () => {
  it('preserves acquisition error identity before preparing', () => {
    const error = { stage: 'getDb' }
    compare(({ db, remove, trace, events }) => {
      vi.mocked(connection.getDb).mockImplementation(() => {
        trace.push('getDb')
        throw error
      })
      const tracking = observe(db, trace)
      try {
        const outcome = attempt(() => remove('script'))
        assert.ok(!outcome.ok)
        expect(outcome.error).toBe(error)
        expect(tracking.queries).toEqual([])
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(['getDb'])
      expect(events).toEqual([])
    })
  })

  it.each(['prepare', 'run'] as const)('keeps %s thrown identity and earlier effects', (stage) => {
    const error = new Error(`synthetic ${stage}`)
    compare(({ db, remove, trace, events }) => {
      insert(db)
      const tracking = observe(db, trace, { fail: { stage, error } })
      try {
        const outcome = attempt(() => remove('script'))
        assert.ok(!outcome.ok)
        expect(outcome.error).toBe(error)
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(['getDb', 'prepare', ...(stage === 'run' ? ['run'] : [])])
      expect(events).toEqual([])
      expect(db.prepare('SELECT id FROM user_scripts').all()).toEqual([{ id: 'script' }])
    })
  })

  it.each([
    [1, 0],
    [0, 1],
    [0, 0],
    [1, 1],
    ['1', -1],
    [1n, 0n],
    [null, '2'],
    [undefined, NaN],
  ])('keeps independent changes comparisons for %s then %s', (first, second) => {
    compare(({ db, remove, trace, events }) => {
      insert(db)
      let reads = 0
      const tracking = observe(db, trace, {
        transform: (result) =>
          changesResult(result, () => {
            trace.push(`changes${++reads}`)
            return reads === 1 ? first : second
          }),
      })
      let outcome: Outcome
      try {
        outcome = attempt(() => remove('script'))
      } finally {
        tracking.restore()
      }
      expect(outcome.ok).toBe(true)
      expect(reads).toBe(2)
      const eventExpected = first === 1 || first === '1' || first === 1n
      expect(trace).toEqual([
        'getDb',
        'prepare',
        'run',
        'changes1',
        ...(eventExpected ? ['event'] : []),
        'changes2',
      ])
      expect(events).toEqual(eventExpected ? [{ tables: ['scripts'] }] : [])
      expect(outcome).toEqual({ ok: true, value: second === 1 || second === '2' })
      return outcome
    })
  })

  it.each([
    { stage: 'getter', read: 1 },
    { stage: 'getter', read: 2 },
    { stage: 'coercion', read: 1 },
    { stage: 'coercion', read: 2 },
  ])('preserves $stage failure at changes read $read', ({ stage, read }) => {
    const error = { stage, read }
    compare(({ db, remove, trace, events }) => {
      insert(db)
      let reads = 0
      const tracking = observe(db, trace, {
        transform: (result) =>
          changesResult(result, () => {
            trace.push(`changes${++reads}`)
            if (stage === 'getter' && reads === read) throw error
            return {
              [Symbol.toPrimitive](hint: string) {
                trace.push(`coerce${reads}:${hint}`)
                if (stage === 'coercion' && reads === read) throw error
                return 1
              },
            }
          }),
      })
      try {
        const outcome = attempt(() => remove('script'))
        assert.ok(!outcome.ok)
        expect(outcome.error).toBe(error)
      } finally {
        tracking.restore()
      }
      expect(reads).toBe(read)
      expect(events).toEqual(read === 2 ? [{ tables: ['scripts'] }] : [])
      expect(trace.at(-1)).toBe(stage === 'getter' ? `changes${read}` : `coerce${read}:number`)
      expect(db.prepare('SELECT * FROM user_scripts').all()).toEqual([])
    })
  })

  it('reads changes again after a synchronous listener changes the observed result', () => {
    compare(({ db, remove, trace, events }) => {
      insert(db)
      let change = 1
      const listener = subscribeDataChanges(() => {
        change = 0
      })
      const tracking = observe(db, trace, {
        transform: (result) => changesResult(result, () => change),
      })
      try {
        expect(remove('script')).toBe(false)
      } finally {
        tracking.restore()
        listener()
      }
      expect(events).toEqual([{ tables: ['scripts'] }])
    })
  })

  it.each(['script', 'missing'])(
    'preserves the native query_only error for matched/missing ID %s',
    (id) => {
      compare(({ db, remove, trace, events }) => {
        insert(db)
        db.pragma('query_only = ON')
        const tracking = observe(db, trace)
        let outcome: Outcome
        try {
          outcome = attempt(() => remove(id))
          oneBinding(tracking, id)
        } finally {
          tracking.restore()
        }
        assert.ok(!outcome.ok)
        expect(outcome.error).toHaveProperty('code', 'SQLITE_READONLY')
        expect(events).toEqual([])
        return comparable(outcome)
      })
    },
  )
})

describe('behavioral negative controls', () => {
  function control(
    seed: (db: Database.Database) => void,
    wrong: (db: Database.Database) => unknown,
    id: unknown = 'script',
  ) {
    const observations = []
    for (const original of [true, false]) {
      const db = initialize()
      try {
        seed(db)
        const outcome = attempt(() =>
          original ? Reflect.apply(oldDeleteUserScriptRow, undefined, [db, id]) : wrong(db),
        )
        observations.push({ outcome: comparable(outcome), state: snapshot(db) })
      } finally {
        db.close()
      }
    }
    expect(observations[1]).not.toEqual(observations[0])
    return observations
  }

  it('detects an added active predicate and a soft-delete substitution', () => {
    control(
      (db) => {
        insert(db, { deleted_at: 0 })
      },
      (db) =>
        createDrizzleClient(db)
          .delete(userScripts)
          .where(and(eq(userScripts.id, sql.placeholder('id')), isNull(userScripts.deleted_at)))
          .prepare()
          .run({ id: 'script' }),
    )
    control(
      (db) => {
        insert(db)
      },
      (db) => db.prepare('UPDATE user_scripts SET deleted_at=1 WHERE id=?').run('script'),
    )
  })

  it.each(['prelookup', 'null shortcut'] as const)(
    'detects %s suppressing a write error',
    (kind) => {
      const id = kind === 'null shortcut' ? null : 'missing'
      const observations = control(
        (db) => {
          insert(db)
          db.pragma('query_only = ON')
        },
        (db) => {
          if (kind === 'null shortcut' && id === null) return { changes: 0, lastInsertRowid: 1 }
          const row = db.prepare('SELECT 1 FROM user_scripts WHERE id=?').get(id)
          return row
            ? Reflect.apply(oldDeleteUserScriptRow, undefined, [db, id])
            : { changes: 0, lastInsertRowid: 1 }
        },
        id,
      )
      expect(observations[0]?.outcome).toMatchObject({
        ok: false,
        error: { code: 'SQLITE_READONLY' },
      })
      expect(observations[1]?.outcome.ok).toBe(true)
    },
  )

  it('detects manually cascading when the supplied handle has foreign keys disabled', () => {
    control(
      (db) => {
        insert(db)
        db.prepare(
          "INSERT INTO user_script_values(id,script_id,value_key,value_json,created_at,updated_at) VALUES ('value','script','key','null',0,0)",
        ).run()
        db.pragma('foreign_keys = OFF')
      },
      (db) => {
        db.prepare('DELETE FROM user_script_values WHERE script_id=?').run('script')
        return oldDeleteUserScriptRow(db, 'script')
      },
    )
  })

  it('detects an extra raw binding without weakening the successful original', () => {
    const observations = control(
      (db) => {
        insert(db)
      },
      (db) => db.prepare('DELETE FROM user_scripts WHERE id=?').run('script', null),
    )
    expect(observations[0]?.outcome.ok).toBe(true)
    expect(observations[1]?.outcome.ok).toBe(false)
  })

  it('detects copying a native result or caching changes before the event', () => {
    for (const copy of [true, false]) {
      const observations = []
      for (const original of [true, false]) {
        const db = initialize()
        const trace: string[] = []
        const events: string[] = []
        let changes = 1
        const tracking = observe(db, trace, {
          transform: (result) =>
            new Proxy(result, {
              get(target, key, receiver) {
                return key === 'changes' ? changes : Reflect.get(target, key, receiver)
              },
            }),
        })
        const emit = () => {
          events.push('scripts')
          changes = 0
        }
        try {
          const remove = createUserScriptDeleteOracle({
            getDb: () => db,
            emitDataChanged: emit,
          }).deleteScript
          const returned = original
            ? remove('script')
            : (() => {
                const native = oldDeleteUserScriptRow(db, 'script')
                const info = copy ? { ...native } : native
                const changed = info.changes > 0
                if (changed) emit()
                return copy ? info.changes > 0 : changed
              })()
          observations.push({ returned, events })
        } finally {
          tracking.restore()
          db.close()
        }
      }
      expect(observations).toEqual([
        { returned: false, events: ['scripts'] },
        { returned: true, events: ['scripts'] },
      ])
    }
  })
})
