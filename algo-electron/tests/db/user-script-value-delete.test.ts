import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { deleteUserScriptValueRow } from '../../electron/db/repositories/userScript/value-delete'
import { deleteUserScriptValue } from '../../electron/db/repositories/userScriptRuntimeRepository'
import * as dataEvents from '../../electron/shared/dataEvents'
import type { DataChangedPayload } from '../../src/shared/types/data'
import {
  createUserScriptValueDeleteOracle,
  oldDeleteUserScriptValueRow,
} from './user-script-value-delete-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Scenario = {
  db: Database.Database
  remove: typeof deleteUserScriptValue
  raw: typeof deleteUserScriptValueRow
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
  return !result.ok && result.error instanceof Error
    ? {
        ok: false,
        error: {
          name: result.error.name,
          message: result.error.message,
          constructor: result.error.constructor.name,
          ...('code' in result.error ? { code: result.error.code } : {}),
        },
      }
    : result
}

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
  db.prepare(
    `INSERT INTO user_script_values
     (id,script_id,value_key,value_json,created_at,updated_at) VALUES (?,?,?,'null',0,1)`,
  ).run(id, scriptId, key)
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
    transaction: db.inTransaction,
    pragmas: ['foreign_keys', 'query_only', 'schema_version', 'user_version'].map((key) => [
      key,
      db.pragma(key),
    ]),
  }
}

function compare(run: (scenario: Scenario) => unknown) {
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
    const off = dataEvents.subscribeDataChanges((event) => {
      events.push(event)
      trace.push('event')
    })
    try {
      const result = run({
        db,
        trace,
        events,
        remove: original
          ? createUserScriptValueDeleteOracle({
              getDb: connection.getDb,
              emitDataChanged: (tables) => dataEvents.emitDataChanged(tables),
            }).deleteUserScriptValue
          : deleteUserScriptValue,
        raw: original ? oldDeleteUserScriptValueRow : deleteUserScriptValueRow,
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
  assert.deepStrictEqual(observations[1], observations[0])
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
    expect(
      query
        .replaceAll('"user_script_values".', '')
        .replaceAll('"', '')
        .replace(/[()]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase(),
    ).toBe('delete from user_script_values where script_id = ? and value_key = ?')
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

function twoBindings(tracking: ReturnType<typeof observe>, scriptId: unknown, key: unknown) {
  expect(tracking.queries).toHaveLength(1)
  expect(tracking.bindings).toHaveLength(1)
  expect(tracking.bindings[0]).toHaveLength(2)
  expect(Object.is(tracking.bindings[0]?.[0], scriptId)).toBe(true)
  expect(Object.is(tracking.bindings[0]?.[1], key)).toBe(true)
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

describe('one value DELETE on the supplied handle', () => {
  it('retains the public string/boolean and internal native-result signatures', () => {
    expectTypeOf(deleteUserScriptValue).toEqualTypeOf<(scriptId: string, key: string) => boolean>()
    expectTypeOf(deleteUserScriptValueRow).toEqualTypeOf<
      (db: Database.Database, scriptId: string, key: string) => Database.RunResult
    >()
  })

  it.each([
    { scriptId: 'script', key: 'key', id: 'value', deletedAt: null },
    { scriptId: 'script', key: 'key', id: null, deletedAt: 0 },
    { scriptId: 'script', key: 'key', id: '', deletedAt: null },
    { scriptId: '', key: ' spaced ', id: 'value', deletedAt: null },
    { scriptId: '中文😀', key: "' OR 1=1 --", id: 'value', deletedAt: null },
  ])('deletes only the literal script/key and retains nullable identity behavior %#', (options) => {
    compare(({ db, remove, trace, events }) => {
      seed(db, options)
      seed(db, { scriptId: options.scriptId, key: options.key + ' adjacent', id: 'adjacent' })
      seed(db, { scriptId: 'other', key: options.key, id: 'other-value' })
      const tracking = observe(db, trace)
      try {
        expect(remove(options.scriptId, options.key)).toBe(true)
        twoBindings(tracking, options.scriptId, options.key)
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(['getDb', 'prepare', 'run', 'event'])
      expect(events).toEqual([{ tables: ['scripts'] }])
      expect(db.prepare('SELECT id FROM user_script_values ORDER BY id').all()).toEqual([
        { id: 'adjacent' },
        { id: 'other-value' },
      ])
      const repeated = observe(db, trace)
      try {
        expect(remove(options.scriptId, options.key)).toBe(false)
        twoBindings(repeated, options.scriptId, options.key)
      } finally {
        repeated.restore()
      }
      expect(events).toHaveLength(1)
    })
  })

  it('executes missing and empty keys without preflight validation or notification', () => {
    compare(({ db, remove, trace, events }) => {
      seed(db)
      for (const key of ['missing', '']) {
        const tracking = observe(db, trace)
        try {
          expect(remove('script', key)).toBe(false)
          twoBindings(tracking, 'script', key)
        } finally {
          tracking.restore()
        }
      }
      expect(events).toEqual([])
      expect(trace).toEqual(['getDb', 'prepare', 'run', 'getDb', 'prepare', 'run'])
    })
  })

  it('diagnostic non-string parameters retain both raw binding references and native outcomes', () => {
    for (const value of [
      null,
      undefined,
      true,
      Buffer.from('script'),
      ['script'],
      { key: 'key' },
    ]) {
      for (const args of [
        [value, 'key'],
        ['script', value],
      ]) {
        compare(({ db, remove, trace, events }) => {
          seed(db)
          const tracking = observe(db, trace)
          let result: Outcome
          try {
            result = attempt(() => Reflect.apply(remove, undefined, args))
            twoBindings(tracking, args[0], args[1])
          } finally {
            tracking.restore()
          }
          expect(events).toEqual(
            result.ok && result.value === true ? [{ tables: ['scripts'] }] : [],
          )
          return comparable(result)
        })
      }
    }
  })

  it.each([false, true])('returns the identical native RunResult with safeIntegers=%s', (safe) => {
    compare(({ db, raw, trace, events }) => {
      seed(db)
      db.defaultSafeIntegers(safe)
      const tracking = observe(db, trace)
      let result: Database.RunResult
      try {
        result = raw(db, 'script', 'key')
        expect(result).toBe(tracking.results[0])
        twoBindings(tracking, 'script', 'key')
      } finally {
        tracking.restore()
      }
      expect(events).toEqual([])
      expect(trace).toEqual(['prepare', 'run'])
      expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
      expect(typeof result.changes).toBe('number')
      expect(typeof result.lastInsertRowid).toBe(safe ? 'bigint' : 'number')
      return Object.getOwnPropertyDescriptors(result)
    })
  })

  it('passes custom result descriptors/prototype without reading result properties', () => {
    const prototype = { marker: 'native-result' }
    compare(({ db, raw, trace, events }) => {
      seed(db)
      let reads = 0
      const tracking = observe(db, trace, {
        transform(result) {
          Object.setPrototypeOf(result, prototype)
          Object.defineProperty(result, 'hidden', { value: 17, enumerable: false })
          return changesResult(result, () => {
            reads++
            throw new Error('Unexpected helper changes access')
          })
        },
      })
      try {
        const result = raw(db, 'script', 'key')
        expect(result).toBe(tracking.results[0])
        expect(Object.getPrototypeOf(result)).toBe(prototype)
        expect(Object.getOwnPropertyDescriptor(result, 'hidden')).toEqual({
          value: 17,
          enumerable: false,
          writable: false,
          configurable: false,
        })
        expect(reads).toBe(0)
      } finally {
        tracking.restore()
      }
      expect(events).toEqual([])
    })
  })

  it('acquires once without configuring, closing, parsing or transacting the handle', () => {
    compare(({ db, remove, trace }) => {
      seed(db)
      const guards = (
        [
          'exec',
          'pragma',
          'close',
          'transaction',
          'backup',
          'defaultSafeIntegers',
          'serialize',
        ] as const
      ).map((method) =>
        vi.spyOn(db, method).mockImplementation(() => {
          throw new Error(`Unexpected ${method}`)
        }),
      )
      const parse = vi.spyOn(JSON, 'parse').mockImplementation(() => {
        throw new Error('Unexpected parse')
      })
      const tracking = observe(db, trace)
      try {
        expect(remove('script', 'key')).toBe(true)
        twoBindings(tracking, 'script', 'key')
        expect(connection.getDb).toHaveBeenCalledTimes(1)
        expect(parse).not.toHaveBeenCalled()
        for (const guard of guards) expect(guard).not.toHaveBeenCalled()
      } finally {
        tracking.restore()
        parse.mockRestore()
        for (const guard of guards) guard.mockRestore()
      }
    })
  })
})

describe('dual changes reads and original failure stages', () => {
  it.each([
    { first: 1, second: 0, event: true, returned: false },
    { first: 0, second: 1, event: false, returned: true },
    { first: -1, second: -1, event: false, returned: false },
    { first: 2n, second: 0n, event: true, returned: false },
    { first: '1', second: '2', event: true, returned: true },
    { first: undefined, second: NaN, event: false, returned: false },
  ])(
    'diagnostic changes getters remain independent: $first then $second',
    ({ first, second, event, returned }) => {
      compare(({ db, remove, trace, events }) => {
        seed(db)
        let reads = 0
        const tracking = observe(db, trace, {
          transform: (result) =>
            changesResult(result, () => {
              trace.push(`changes${++reads}`)
              return reads === 1 ? first : second
            }),
        })
        try {
          expect(remove('script', 'key')).toBe(returned)
        } finally {
          tracking.restore()
        }
        expect(reads).toBe(2)
        expect(events).toEqual(event ? [{ tables: ['scripts'] }] : [])
        expect(trace).toEqual([
          'getDb',
          'prepare',
          'run',
          'changes1',
          ...(event ? ['event'] : []),
          'changes2',
        ])
      })
    },
  )

  it.each(['getDb', 'prepare', 'run'] as const)(
    'propagates the same %s error before later work',
    (stage) => {
      const error = { sentinel: stage }
      compare(({ db, remove, trace, events }) => {
        seed(db)
        if (stage === 'getDb')
          vi.mocked(connection.getDb).mockImplementation(() => {
            trace.push('getDb')
            throw error
          })
        const tracking = observe(db, trace, stage === 'getDb' ? {} : { fail: { stage, error } })
        try {
          const result = attempt(() => remove('script', 'key'))
          assert.ok(!result.ok)
          expect(result.error).toBe(error)
        } finally {
          tracking.restore()
        }
        expect(trace).toEqual([
          'getDb',
          ...(stage === 'getDb' ? [] : ['prepare']),
          ...(stage === 'run' ? ['run'] : []),
        ])
        expect(events).toEqual([])
        expect(db.prepare('SELECT id FROM user_script_values').all()).toEqual([{ id: 'value' }])
      })
    },
  )

  it.each([
    { stage: 'getter', read: 1 },
    { stage: 'getter', read: 2 },
    { stage: 'coercion', read: 1 },
    { stage: 'coercion', read: 2 },
  ])(
    'diagnostic $stage failure at read $read keeps error identity and preceding event',
    ({ stage, read }) => {
      const error = { stage, read }
      compare(({ db, remove, trace, events }) => {
        seed(db)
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
          const result = attempt(() => remove('script', 'key'))
          assert.ok(!result.ok)
          expect(result.error).toBe(error)
        } finally {
          tracking.restore()
        }
        expect(reads).toBe(read)
        expect(events).toEqual(read === 2 ? [{ tables: ['scripts'] }] : [])
        expect(trace.at(-1)).toBe(stage === 'getter' ? `changes${read}` : `coerce${read}:number`)
        expect(db.prepare('SELECT * FROM user_script_values').all()).toEqual([])
      })
    },
  )

  it('propagates an emitter failure after the first changes read and before the second', () => {
    const error = { stage: 'emit' }
    compare(({ db, remove, trace, events }) => {
      seed(db)
      let reads = 0
      const emit = vi.spyOn(dataEvents, 'emitDataChanged').mockImplementation((tables) => {
        expect(tables).toEqual(['scripts'])
        trace.push('emit')
        throw error
      })
      const tracking = observe(db, trace, {
        transform: (result) =>
          changesResult(result, () => {
            trace.push(`changes${++reads}`)
            return 1
          }),
      })
      try {
        const result = attempt(() => remove('script', 'key'))
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
      } finally {
        tracking.restore()
        emit.mockRestore()
      }
      expect(reads).toBe(1)
      expect(trace).toEqual(['getDb', 'prepare', 'run', 'changes1', 'emit'])
      expect(events).toEqual([])
      expect(db.prepare('SELECT * FROM user_script_values').all()).toEqual([])
    })
  })

  it('observes synchronous listener changes before its second result access', () => {
    compare(({ db, remove, trace, events }) => {
      seed(db)
      let changes = 1
      const off = dataEvents.subscribeDataChanges(() => {
        changes = 0
      })
      const tracking = observe(db, trace, {
        transform: (result) => changesResult(result, () => changes),
      })
      try {
        expect(remove('script', 'key')).toBe(false)
      } finally {
        tracking.restore()
        off()
      }
      expect(events).toEqual([{ tables: ['scripts'] }])
    })
  })

  it.each(['key', 'missing'])('query_only still fails for matched/missing key %s', (key) => {
    compare(({ db, remove, trace, events }) => {
      seed(db)
      db.pragma('query_only = ON')
      const tracking = observe(db, trace)
      let result: Outcome
      try {
        result = attempt(() => remove('script', key))
        twoBindings(tracking, 'script', key)
      } finally {
        tracking.restore()
      }
      assert.ok(!result.ok)
      expect(result.error).toHaveProperty('code', 'SQLITE_READONLY')
      expect(events).toEqual([])
      return comparable(result)
    })
  })
})

describe('finite causal counterexamples', () => {
  it.each([
    {
      label: 'child ID filter',
      sql: 'DELETE FROM user_script_values WHERE script_id=? AND value_key=? AND id IS NOT NULL',
    },
    {
      label: 'parent active filter',
      sql: 'DELETE FROM user_script_values WHERE script_id=? AND value_key=? AND script_id IN (SELECT id FROM user_scripts WHERE deleted_at IS NULL)',
    },
    {
      label: 'wrong key predicate',
      sql: 'DELETE FROM user_script_values WHERE script_id=? AND value_key<>?',
    },
  ])('detects $label through remaining rows', ({ sql }) => {
    const observations = []
    for (const wrong of [false, true]) {
      const db = initialize()
      try {
        seed(db, { id: null, deletedAt: 0 })
        seed(db, { key: 'other-key', id: 'other-value' })
        if (wrong) db.prepare(sql).run('script', 'key')
        else oldDeleteUserScriptValueRow(db, 'script', 'key')
        observations.push(
          db.prepare('SELECT id,value_key FROM user_script_values ORDER BY value_key').all(),
        )
      } finally {
        db.close()
      }
    }
    expect(observations[0]).toEqual([{ id: 'other-value', value_key: 'other-key' }])
    expect(observations[1]).not.toEqual(observations[0])
  })

  it.each(['copy result', 'cache changes'] as const)(
    'detects %s losing the second post-event observation',
    (kind) => {
      const observations = []
      for (const wrong of [false, true]) {
        const db = initialize()
        const trace: string[] = []
        let changes = 1
        const tracking = observe(db, trace, {
          transform: (result) =>
            new Proxy(result, {
              get: (target, key, receiver) =>
                key === 'changes' ? changes : Reflect.get(target, key, receiver),
            }),
        })
        const emit = () => {
          changes = 0
        }
        try {
          const result = wrong
            ? (() => {
                const native = oldDeleteUserScriptValueRow(db, 'script', 'key')
                const copied = kind === 'copy result' ? { ...native } : native
                const changed = copied.changes > 0
                if (changed) emit()
                return kind === 'copy result' ? copied.changes > 0 : changed
              })()
            : createUserScriptValueDeleteOracle({
                getDb: () => db,
                emitDataChanged: emit,
              }).deleteUserScriptValue('script', 'key')
          observations.push(result)
        } finally {
          tracking.restore()
          db.close()
        }
      }
      expect(observations).toEqual([false, true])
    },
  )
})
