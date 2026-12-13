import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { deleteUserScriptResourceRows } from '../../electron/db/repositories/userScript/resource-delete'
import { deleteUserScriptResources } from '../../electron/db/repositories/userScriptRuntimeRepository'
import * as dataEvents from '../../electron/shared/dataEvents'
import type { DataChangedPayload } from '../../src/shared/types/data'
import {
  createUserScriptResourceDeleteOracle,
  oldDeleteUserScriptResourceRows,
} from './user-script-resource-delete-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Scenario = {
  db: Database.Database
  remove: typeof deleteUserScriptResources
  raw: typeof deleteUserScriptResourceRows
  trace: string[]
  events: DataChangedPayload[]
}

type ClusterRow = {
  id: string | null
  kind: 'require' | 'resource'
  key: string
  order: number
  content?: Uint8Array | null
  encoding?: 'binary' | 'utf8'
}
type RemainingRow = { script_id: string; resource_kind: string; resource_key: string }

// Both resource kinds, a NULL and an empty child ID, and a NULL BLOB under one parent.
const CLUSTER: readonly ClusterRow[] = [
  {
    id: 'require-row',
    kind: 'require',
    key: 'lib',
    order: 0,
    content: Buffer.from('void 0'),
    encoding: 'utf8',
  },
  { id: null, kind: 'resource', key: 'null-id', order: 0 },
  { id: '', kind: 'resource', key: 'empty-id', order: 1 },
  { id: 'binary-row', kind: 'resource', key: 'binary', order: 2 },
  { id: 'no-content', kind: 'resource', key: 'no-content', order: 3, content: null },
]

afterEach(() => vi.restoreAllMocks())

function attempt(run: () => unknown): Outcome {
  try {
    return { ok: true, value: run() }
  } catch (error) {
    return { ok: false, error }
  }
}

function removed(result: Outcome): boolean {
  return result.ok && typeof result.value === 'number' && result.value > 0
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

function seedCluster(
  db: Database.Database,
  scriptId: string,
  deletedAt: number | null = null,
  suffix = '',
): void {
  db.prepare(
    `INSERT OR IGNORE INTO user_scripts
     (id,name,match_urls_json,code,created_at,updated_at,identity_name,deleted_at)
     VALUES (?,?,'[]','synthetic',0,1,?,?)`,
  ).run(scriptId, scriptId, scriptId, deletedAt)
  for (const { id, kind, key, order, content, encoding } of CLUSTER)
    db.prepare(
      `INSERT INTO user_script_resources
       (id,script_id,resource_kind,resource_key,declaration_order,source_url,
        content_blob,content_encoding,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,0,1)`,
    ).run(
      id === null ? null : id + suffix,
      scriptId,
      kind,
      key,
      order,
      `https://synthetic.invalid/${kind}/${key}`,
      content === undefined ? Buffer.from([0, 255, 13, 10]) : content,
      encoding ?? 'binary',
    )
}

function count(db: Database.Database, scriptId = 'script'): number {
  return db
    .prepare('SELECT COUNT(*) FROM user_script_resources WHERE script_id=?')
    .pluck()
    .get(scriptId) as number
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

// Runs one scenario against the frozen full wrapper and the production wrapper on
// freshly initialized baseline databases, then requires identical observations.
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
          ? createUserScriptResourceDeleteOracle({
              getDb: connection.getDb,
              emitDataChanged: (tables) => dataEvents.emitDataChanged(tables),
            }).deleteUserScriptResources
          : deleteUserScriptResources,
        raw: original ? oldDeleteUserScriptResourceRows : deleteUserScriptResourceRows,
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
        .replaceAll('"user_script_resources".', '')
        .replaceAll('"', '')
        .replace(/[()]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase(),
    ).toBe('delete from user_script_resources where script_id = ?')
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

function oneBinding(tracking: ReturnType<typeof observe>, scriptId: unknown) {
  expect(tracking.queries).toHaveLength(1)
  expect(tracking.bindings).toHaveLength(1)
  expect(tracking.bindings[0]).toHaveLength(1)
  expect(Object.is(tracking.bindings[0]?.[0], scriptId)).toBe(true)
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

function remaining(db: Database.Database): RemainingRow[] {
  return db
    .prepare<[], RemainingRow>(
      'SELECT script_id,resource_kind,resource_key FROM user_script_resources ORDER BY rowid',
    )
    .all()
}

describe('one resource DELETE on the supplied handle', () => {
  it('retains the public number and internal native-result signatures', () => {
    expectTypeOf(deleteUserScriptResources).toEqualTypeOf<(scriptId: string) => number>()
    expectTypeOf(deleteUserScriptResourceRows).toEqualTypeOf<
      (db: Database.Database, scriptId: string) => Database.RunResult
    >()
  })

  // The differential cases accept either wording on purpose. This one pins the statement the
  // wrapper and the helper actually hand to the native driver, so routing around the helper
  // back to the former raw SQL cannot stay green.
  it('hands the Drizzle-built DELETE to the native driver from both the wrapper and the helper', () => {
    const statement =
      'delete from "user_script_resources" where "user_script_resources"."script_id" = ?'
    const db = initialize()
    const trace: string[] = []
    const getter = vi.spyOn(connection, 'getDb').mockImplementation(() => db)
    try {
      seedCluster(db, 'script')
      const wrapped = observe(db, trace)
      try {
        expect(deleteUserScriptResources('script')).toBe(5)
      } finally {
        wrapped.restore()
      }
      expect(wrapped.queries).toEqual([statement])
      const direct = observe(db, trace)
      try {
        expect(deleteUserScriptResourceRows(db, 'script').changes).toBe(0)
      } finally {
        direct.restore()
      }
      expect(direct.queries).toEqual([statement])
    } finally {
      getter.mockRestore()
      db.close()
    }
  })

  it.each([
    { scriptId: 'script', deletedAt: null },
    { scriptId: 'deleted', deletedAt: 0 },
    { scriptId: ' spaced script ', deletedAt: null },
    { scriptId: "中文😀' OR 1=1 --", deletedAt: null },
  ])(
    'deletes both kinds beneath the literal script ID and returns the native multirow count %#',
    (options) => {
      compare(({ db, remove, trace, events }) => {
        seedCluster(db, options.scriptId, options.deletedAt)
        seedCluster(db, 'sibling', null, '-sibling')
        seedCluster(db, 'tombstone', 0, '-tombstone')
        const tracking = observe(db, trace)
        try {
          expect(remove(options.scriptId)).toBe(5)
          oneBinding(tracking, options.scriptId)
        } finally {
          tracking.restore()
        }
        expect(trace).toEqual(['getDb', 'prepare', 'run', 'event'])
        expect(events).toEqual([{ tables: ['scripts'] }])
        expect(remaining(db).map((row) => row.script_id)).toEqual([
          ...Array<string>(5).fill('sibling'),
          ...Array<string>(5).fill('tombstone'),
        ])
        const repeated = observe(db, trace)
        try {
          expect(remove(options.scriptId)).toBe(0)
          oneBinding(repeated, options.scriptId)
        } finally {
          repeated.restore()
        }
        expect(trace).toEqual(['getDb', 'prepare', 'run', 'event', 'getDb', 'prepare', 'run'])
        expect(events).toHaveLength(1)
      })
    },
  )

  it('executes missing and empty script IDs without preflight validation or notification', () => {
    compare(({ db, remove, trace, events }) => {
      seedCluster(db, 'script')
      for (const scriptId of ['missing', '']) {
        const tracking = observe(db, trace)
        try {
          expect(remove(scriptId)).toBe(0)
          oneBinding(tracking, scriptId)
        } finally {
          tracking.restore()
        }
      }
      expect(events).toEqual([])
      expect(trace).toEqual(['getDb', 'prepare', 'run', 'getDb', 'prepare', 'run'])
      expect(count(db)).toBe(5)
    })
  })

  it('diagnostic non-string scriptId retains the raw binding reference and native outcome', () => {
    for (const scriptId of [
      null,
      undefined,
      true,
      Buffer.from('script'),
      ['script'],
      { id: 'script' },
    ]) {
      compare(({ db, remove, trace, events }) => {
        seedCluster(db, 'script')
        const tracking = observe(db, trace)
        let result: Outcome
        try {
          result = attempt(() => Reflect.apply(remove, undefined, [scriptId]))
          oneBinding(tracking, scriptId)
        } finally {
          tracking.restore()
        }
        expect(events).toEqual(removed(result) ? [{ tables: ['scripts'] }] : [])
        return comparable(result)
      })
    }
  })

  it.each([false, true])('returns the identical native RunResult with safeIntegers=%s', (safe) => {
    compare(({ db, raw, trace, events }) => {
      seedCluster(db, 'script')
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
      expect(typeof result.changes).toBe('number')
      expect(result.changes).toBe(5)
      expect(typeof result.lastInsertRowid).toBe(safe ? 'bigint' : 'number')
      return Object.getOwnPropertyDescriptors(result)
    })
  })

  it('passes custom result descriptors/prototype without reading result properties', () => {
    const prototype = { marker: 'native-result' }
    compare(({ db, raw, trace, events }) => {
      seedCluster(db, 'script')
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
        const result = raw(db, 'script')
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
      seedCluster(db, 'script')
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
        expect(remove('script')).toBe(5)
        oneBinding(tracking, 'script')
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
    { first: 5, second: 0, event: true, returned: 0 },
    { first: 0, second: 2, event: false, returned: 2 },
    { first: -1, second: -1, event: false, returned: -1 },
    { first: 2n, second: 0n, event: true, returned: 0n },
    { first: '5', second: '7', event: true, returned: '7' },
    { first: undefined, second: NaN, event: false, returned: NaN },
  ])(
    'diagnostic changes getters remain independent: $first then $second',
    ({ first, second, event, returned }) => {
      compare(({ db, remove, trace, events }) => {
        seedCluster(db, 'script')
        let reads = 0
        const tracking = observe(db, trace, {
          transform: (result) =>
            changesResult(result, () => {
              trace.push(`changes${++reads}`)
              return reads === 1 ? first : second
            }),
        })
        try {
          expect(remove('script')).toBe(returned)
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
        seedCluster(db, 'script')
        if (stage === 'getDb')
          vi.mocked(connection.getDb).mockImplementation(() => {
            trace.push('getDb')
            throw error
          })
        const tracking = observe(db, trace, stage === 'getDb' ? {} : { fail: { stage, error } })
        try {
          const result = attempt(() => remove('script'))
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
        expect(count(db)).toBe(5)
      })
    },
  )

  it.each([
    { stage: 'getter', read: 1 },
    { stage: 'getter', read: 2 },
    { stage: 'coercion', read: 1 },
  ])(
    'diagnostic $stage failure at read $read keeps error identity and preceding event',
    ({ stage, read }) => {
      const error = { stage, read }
      compare(({ db, remove, trace, events }) => {
        seedCluster(db, 'script')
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
                  return 5
                },
              }
            }),
        })
        try {
          const result = attempt(() => remove('script'))
          assert.ok(!result.ok)
          expect(result.error).toBe(error)
        } finally {
          tracking.restore()
        }
        expect(reads).toBe(read)
        expect(events).toEqual(read === 2 ? [{ tables: ['scripts'] }] : [])
        expect(trace.at(-1)).toBe(stage === 'getter' ? `changes${read}` : `coerce${read}:number`)
        expect(count(db)).toBe(0)
      })
    },
  )

  it('propagates an emitter failure after the first changes read and before the second', () => {
    const error = { stage: 'emit' }
    compare(({ db, remove, trace, events }) => {
      seedCluster(db, 'script')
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
            return 5
          }),
      })
      try {
        const result = attempt(() => remove('script'))
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
      } finally {
        tracking.restore()
        emit.mockRestore()
      }
      expect(reads).toBe(1)
      expect(trace).toEqual(['getDb', 'prepare', 'run', 'changes1', 'emit'])
      expect(events).toEqual([])
      expect(count(db)).toBe(0)
    })
  })

  it('observes synchronous listener changes before its second result access', () => {
    compare(({ db, remove, trace, events }) => {
      seedCluster(db, 'script')
      let changes = 5
      const off = dataEvents.subscribeDataChanges(() => {
        changes = 0
      })
      const tracking = observe(db, trace, {
        transform: (result) => changesResult(result, () => changes),
      })
      try {
        expect(remove('script')).toBe(0)
      } finally {
        tracking.restore()
        off()
      }
      expect(events).toEqual([{ tables: ['scripts'] }])
    })
  })

  it.each(['script', 'missing'])(
    'query_only still fails for matched/missing script %s',
    (scriptId) => {
      compare(({ db, remove, trace, events }) => {
        seedCluster(db, 'script')
        db.pragma('query_only = ON')
        const tracking = observe(db, trace)
        let result: Outcome
        try {
          result = attempt(() => remove(scriptId))
          oneBinding(tracking, scriptId)
        } finally {
          tracking.restore()
        }
        assert.ok(!result.ok)
        expect(result.error).toHaveProperty('code', 'SQLITE_READONLY')
        expect(events).toEqual([])
        return comparable(result)
      })
    },
  )
})

// Every case runs the frozen oracle, the production implementation and one hand-written
// wrong implementation on identical databases. Production must match the oracle, and the
// wrong variant must differ, which is what lets the differential layers above detect it.
describe('finite causal counterexamples', () => {
  it.each([
    {
      label: 'child ID filter',
      sql: 'DELETE FROM user_script_resources WHERE script_id=? AND id IS NOT NULL',
    },
    {
      label: 'parent active filter',
      sql: 'DELETE FROM user_script_resources WHERE script_id=? AND script_id IN (SELECT id FROM user_scripts WHERE deleted_at IS NULL)',
    },
    {
      label: 'kind filter',
      sql: "DELETE FROM user_script_resources WHERE script_id=? AND resource_kind='resource'",
    },
    { label: 'child ID predicate', sql: 'DELETE FROM user_script_resources WHERE id=?' },
    {
      label: 'trimmed binding',
      sql: 'DELETE FROM user_script_resources WHERE script_id=trim(?)',
    },
  ])('detects $label through remaining rows', ({ sql }) => {
    const observations = []
    for (const variant of ['oracle', 'production', 'wrong'] as const) {
      const db = initialize()
      try {
        seedCluster(db, ' script ', 0)
        if (variant === 'production') deleteUserScriptResourceRows(db, ' script ')
        else
          db.prepare(
            variant === 'wrong' ? sql : 'DELETE FROM user_script_resources WHERE script_id = ?',
          ).run(' script ')
        observations.push(remaining(db))
      } finally {
        db.close()
      }
    }
    assert.deepStrictEqual(observations[0], [])
    assert.deepStrictEqual(observations[1], observations[0])
    expect(observations[2]).not.toEqual(observations[0])
  })

  it.each([
    { kind: 'copy result', wrong: 5 },
    { kind: 'cache changes', wrong: 5 },
    { kind: 'boolean result', wrong: true },
  ] as const)(
    'detects $kind losing the second post-event read or the multirow count',
    ({ kind, wrong: detected }) => {
      const observations = []
      for (const variant of ['oracle', 'production', 'wrong'] as const) {
        const db = initialize()
        let changes = 5
        const emit = () => {
          dataEvents.emitDataChanged(['scripts'])
        }
        try {
          seedCluster(db, 'script')
          // The native statement returns a result whose later reads observe the listener change.
          const statement = db.prepare('DELETE FROM user_script_resources WHERE script_id = ?')
          const nativeRun = statement.run.bind(statement)
          statement.run = new Proxy(nativeRun, {
            apply(target, receiver, args) {
              const native: Database.RunResult = Reflect.apply(target, receiver, args)
              return new Proxy(native, {
                get: (target, key, receiver) =>
                  key === 'changes' ? changes : Reflect.get(target, key, receiver),
              })
            },
          })
          const handle = { prepare: () => statement } as unknown as Database.Database
          const getter = vi.spyOn(connection, 'getDb').mockImplementation(() => handle)
          const off = dataEvents.subscribeDataChanges(() => {
            changes = 0
          })
          try {
            observations.push(
              variant === 'wrong'
                ? (() => {
                    const native = oldDeleteUserScriptResourceRows(handle, 'script')
                    if (kind === 'copy result') {
                      const copied = { ...native }
                      if (copied.changes > 0) emit()
                      return copied.changes
                    }
                    const count = native.changes
                    if (count > 0) emit()
                    return kind === 'cache changes' ? count : count > 0
                  })()
                : variant === 'oracle'
                  ? createUserScriptResourceDeleteOracle({
                      getDb: () => handle,
                      emitDataChanged: emit,
                    }).deleteUserScriptResources('script')
                  : deleteUserScriptResources('script'),
            )
          } finally {
            getter.mockRestore()
            off()
          }
        } finally {
          db.close()
        }
      }
      assert.deepStrictEqual(observations, [0, 0, detected])
    },
  )
})
