import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type Database from 'better-sqlite3'
import { and, asc, eq, getTableColumns, isNotNull, isNull, ne, sql } from 'drizzle-orm'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import {
  listUserScriptResourceRows,
  listUserScriptResourceRowsByKind,
  type UserScriptResourceDatabaseRow,
  type UserScriptResourceEncoding,
  type UserScriptResourceKind,
} from '../../electron/db/repositories/userScript/resource-reads'
import {
  listUserScriptResources,
  type UserScriptResource,
  type UserScriptResourceEncoding as PublicEncoding,
  type UserScriptResourceKind as PublicKind,
  type UserScriptResourceWriteInput,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import * as dataEvents from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScriptResources, userScripts } from '../../src/main/db/schema'
import {
  createUserScriptResourceReadsOracle,
  oldListUserScriptResourceRows,
  oldListUserScriptResourceRowsByKind,
  type UserScriptResourceWriteInput as OriginalWriteInput,
} from './user-script-resource-reads-oracle'

// Independent frozen physical order: expected rows never come from the schema.
const keys = [
  'id',
  'script_id',
  'resource_kind',
  'resource_key',
  'declaration_order',
  'source_url',
  'content_blob',
  'content_encoding',
  'content_type',
  'integrity',
  'fetched_at',
  'created_at',
  'updated_at',
] as const
type NativeRow = Record<(typeof keys)[number], unknown>
type Fault = { stage: 'getDb' | 'prepare' | 'raw' | 'all' | 'binding'; error: unknown }
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Lookup = { scriptId: unknown; kind?: unknown }

afterEach(() => vi.restoreAllMocks())

function row(overrides: Partial<NativeRow> = {}): NativeRow {
  return {
    id: 'resource-row',
    script_id: ' script ',
    resource_kind: 'require',
    resource_key: '0',
    declaration_order: 0,
    source_url: 'https://synthetic.invalid/require.js',
    content_blob: Buffer.from([0, 255, 128, 13, 10]),
    content_encoding: 'utf8',
    content_type: 'text/javascript; charset=utf-8',
    integrity: 'sha256-synthetic',
    fetched_at: 0,
    created_at: 1_760_000_000_123,
    updated_at: 1_760_000_000_456,
    ...overrides,
  }
}

function attempt(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
  } catch (error) {
    return { ok: false, error }
  }
}

// This adapter records the real installed builder's public native calls. It does
// not pretend to execute SQLite predicates; actual SQL/data parity is tested in
// the separate Electron-native suite. raw() is an added Drizzle adapter step.
function recordingDatabase(rows: NativeRow[], fault?: Fault) {
  const trace: string[] = []
  const queries: string[] = []
  const bindings: unknown[][] = []
  const forbidden = (name: string) =>
    vi.fn(() => {
      trace.push(name)
      throw new Error(`Unexpected resource read operation: ${name}`)
    })
  const prepare = vi.fn((query: string) => {
    trace.push('prepare')
    queries.push(query)
    if (fault?.stage === 'prepare') throw fault.error
    let rawMode = false
    const statement = {
      raw: vi.fn(() => {
        trace.push('raw')
        if (fault?.stage === 'raw') throw fault.error
        rawMode = true
        return statement
      }),
      all: vi.fn((...values: unknown[]) => {
        trace.push('all')
        bindings.push(values)
        if (fault?.stage === 'all' || fault?.stage === 'binding') throw fault.error
        return rawMode ? rows.map((entry) => keys.map((key) => entry[key])) : rows
      }),
      get: forbidden('get'),
      run: forbidden('run'),
      iterate: forbidden('iterate'),
      bind: forbidden('bind'),
    }
    return statement
  })
  const db = {
    prepare,
    exec: forbidden('exec'),
    pragma: forbidden('pragma'),
    transaction: forbidden('transaction'),
    close: forbidden('close'),
    backup: forbidden('backup'),
  } as unknown as Database.Database
  return { db, trace, queries, bindings }
}

function observe(original: boolean, rows: NativeRow[], lookup: Lookup, fault?: Fault, raw = false) {
  const observed = recordingDatabase(rows, fault)
  const getDb = vi.spyOn(connection, 'getDb').mockImplementation(() => {
    observed.trace.push('getDb')
    if (fault?.stage === 'getDb') throw fault.error
    return observed.db
  })
  const clock = vi.spyOn(Date, 'now')
  const uuid = vi.spyOn(crypto, 'randomUUID')
  const event = vi.spyOn(dataEvents, 'emitDataChanged')
  try {
    const result = attempt(() => {
      if (raw) {
        if (lookup.kind) {
          return Reflect.apply(
            original ? oldListUserScriptResourceRowsByKind : listUserScriptResourceRowsByKind,
            undefined,
            [observed.db, lookup.scriptId, lookup.kind],
          )
        }
        return Reflect.apply(
          original ? oldListUserScriptResourceRows : listUserScriptResourceRows,
          undefined,
          [observed.db, lookup.scriptId],
        )
      }
      const read = original
        ? createUserScriptResourceReadsOracle({ getDb: connection.getDb }).listUserScriptResources
        : listUserScriptResources
      return Reflect.apply(read, undefined, [lookup.scriptId, lookup.kind])
    })
    expect(clock).not.toHaveBeenCalled()
    expect(uuid).not.toHaveBeenCalled()
    expect(event).not.toHaveBeenCalled()
    return { ...observed, result }
  } finally {
    getDb.mockRestore()
    clock.mockRestore()
    uuid.mockRestore()
    event.mockRestore()
  }
}

function normalized(query: string) {
  return query
    .replaceAll('"user_script_resources".', '')
    .replaceAll('"', '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function assertQuery(query: string, kind: unknown, original: boolean) {
  const columns = original ? '*' : keys.join(', ')
  const predicate = kind
    ? original
      ? 'script_id = ? and resource_kind = ?'
      : '(script_id = ? and resource_kind = ?)'
    : 'script_id = ?'
  const order = kind
    ? 'declaration_order asc, id asc'
    : 'resource_kind asc, declaration_order asc, id asc'
  expect(normalized(query)).toBe(
    `select ${columns} from user_script_resources where ${predicate} order by ${order}`,
  )
}

function parity(rows: NativeRow[], lookup: Lookup, raw = false, fault?: Fault) {
  const original = observe(true, rows, lookup, fault, raw)
  const candidate = observe(false, rows, lookup, fault, raw)
  expect(candidate.trace.filter((stage) => stage !== 'raw')).toEqual(original.trace)
  for (const [old, observation] of [
    [true, original],
    [false, candidate],
  ] as const) {
    expect(observation.queries).toHaveLength(fault?.stage === 'getDb' ? 0 : 1)
    for (const query of observation.queries) assertQuery(query, lookup.kind, old)
    const executed = observation.trace.includes('all')
    expect(observation.bindings).toHaveLength(executed ? 1 : 0)
    const expected = lookup.kind ? [lookup.scriptId, lookup.kind] : [lookup.scriptId]
    for (const bound of observation.bindings) {
      expect(bound).toHaveLength(expected.length)
      bound.forEach((value, index) => expect(Object.is(value, expected[index])).toBe(true))
    }
    if (fault) {
      assert.ok(!observation.result.ok)
      expect(observation.result.error).toBe(fault.error)
    } else {
      assert.ok(observation.result.ok)
      assert.deepStrictEqual(observation.result.value, rows)
      assert.ok(Array.isArray(observation.result.value))
      observation.result.value.forEach((value: unknown, index) => {
        assert.ok(typeof value === 'object' && value !== null)
        const expectedRow = rows[index]
        assert.ok(expectedRow)
        expect(Reflect.ownKeys(value)).toEqual(keys)
        expect(Object.getPrototypeOf(value)).toBe(Object.prototype)
        for (const key of keys) {
          expect(Object.is(Reflect.get(value, key), expectedRow[key])).toBe(true)
        }
      })
    }
  }
  return candidate
}

describe('resource reads through the real installed Drizzle builder', () => {
  it('retains public union/write types and derives nullable read identity from schema', () => {
    expectTypeOf<UserScriptResourceDatabaseRow['id']>().toEqualTypeOf<string | null>()
    expectTypeOf<UserScriptResource>().toEqualTypeOf<UserScriptResourceDatabaseRow>()
    expectTypeOf<PublicKind>().toEqualTypeOf<UserScriptResourceKind>()
    expectTypeOf<PublicEncoding>().toEqualTypeOf<UserScriptResourceEncoding>()
    expectTypeOf<UserScriptResourceWriteInput>().toEqualTypeOf<OriginalWriteInput>()
    expectTypeOf<UserScriptResource['content_blob']>().toEqualTypeOf<Uint8Array | null>()
    expectTypeOf<UserScriptResource['fetched_at']>().toEqualTypeOf<number | null>()
    expectTypeOf<UserScriptResource['created_at']>().toEqualTypeOf<number>()
    expectTypeOf<UserScriptResource['updated_at']>().toEqualTypeOf<number>()
    expectTypeOf(listUserScriptResources).returns.toEqualTypeOf<UserScriptResource[]>()
    expectTypeOf(listUserScriptResources).parameters.toEqualTypeOf<
      [string, UserScriptResourceKind?]
    >()
  })

  it.each([undefined, 'require', 'resource'])(
    'keeps all thirteen ordered fields for kind %s',
    (kind) => {
      const rows = [
        row({ id: null }),
        row({ id: '', declaration_order: 1, content_blob: Buffer.alloc(0), integrity: null }),
        row({
          id: 'last',
          declaration_order: 2,
          content_blob: null,
          content_type: null,
          fetched_at: null,
        }),
      ]
      for (const raw of [false, true]) {
        const actual = parity(rows, { scriptId: ' script ', kind }, raw)
        expect(actual.trace).toEqual([...(raw ? [] : ['getDb']), 'prepare', 'raw', 'all'])
      }
    },
  )

  it.each([undefined, 'require', 'resource'])(
    'still prepares and executes an empty result for %s',
    (kind) => {
      const observed = parity([], { scriptId: '', kind })
      expect(observed.trace).toEqual(['getDb', 'prepare', 'raw', 'all'])
    },
  )

  it.each([
    { label: 'empty', kind: '' },
    { label: 'null', kind: null },
    { label: 'zero', kind: 0 },
    { label: 'false', kind: false },
    { label: 'unsupported', kind: 'unsupported' },
    { label: 'whitespace', kind: ' require ' },
    { label: 'uppercase', kind: 'REQUIRE' },
    { label: 'number', kind: 7 },
  ])('preserves diagnostic $label kind truthiness and binding', ({ kind }) => {
    parity([], { scriptId: ' raw script ', kind })
  })

  it('does not coerce diagnostic script/kind objects before native binding', () => {
    const uncoercible = {
      toString() {
        throw new Error('Unexpected toString')
      },
      [Symbol.toPrimitive]() {
        throw new Error('Unexpected primitive conversion')
      },
    }
    parity([], { scriptId: uncoercible, kind: uncoercible }, false, {
      stage: 'binding',
      error: new TypeError('synthetic native binding error'),
    })
  })

  it.each([
    { label: 'text', value: 'diagnostic text is not decoded here' },
    { label: 'integer', value: 23 },
    { label: 'zero', value: 0 },
    { label: 'null', value: null },
    { label: 'bytes', value: Buffer.from([0xff, 0, 0x80]) },
    { label: 'empty bytes', value: Buffer.alloc(0) },
  ])('keeps the raw $label BLOB cell and all three diagnostic times', ({ value }) => {
    parity(
      [row({ content_blob: value, fetched_at: 'raw fetched', created_at: -0.5, updated_at: 0 })],
      { scriptId: 'script', kind: 'require' },
    )
  })

  it('returns adapter row order without application sorting or child filtering', () => {
    // Deliberately non-SQL order isolates wrapper/helper postprocessing behavior.
    parity(
      [
        row({ id: 'z', resource_kind: 'resource', declaration_order: 5 }),
        row({ id: null, resource_kind: 'require', declaration_order: 3 }),
        row({ id: '', resource_kind: 'resource', declaration_order: 0 }),
      ],
      { scriptId: 'tombstoned-parent' },
    )
  })

  it.each(['getDb', 'prepare', 'all', 'binding'] as const)(
    'propagates %s errors at the original boundary',
    (stage) => {
      for (const kind of [undefined, 'require']) {
        const error = new Error(`synthetic ${stage} failure`)
        const actual = parity([], { scriptId: 'script', kind }, false, { stage, error })
        const expected =
          stage === 'getDb'
            ? ['getDb']
            : stage === 'prepare'
              ? ['getDb', 'prepare']
              : ['getDb', 'prepare', 'raw', 'all']
        expect(actual.trace).toEqual(expected)
      }
    },
  )

  it('propagates a failure of the additional adapter raw step without executing all', () => {
    const error = new Error('synthetic adapter raw failure')
    const actual = observe(false, [], { scriptId: 'script' }, { stage: 'raw', error })
    assert.ok(!actual.result.ok)
    expect(actual.result.error).toBe(error)
    expect(actual.trace).toEqual(['getDb', 'prepare', 'raw'])
    expect(actual.bindings).toEqual([])
  })

  it('uses each newly acquired current handle without caching', () => {
    const first = recordingDatabase([row({ id: 'first' })])
    const next = recordingDatabase([row({ id: null })])
    const getter = vi
      .spyOn(connection, 'getDb')
      .mockReturnValueOnce(first.db)
      .mockReturnValueOnce(next.db)
    expect(listUserScriptResources('script')[0]?.id).toBe('first')
    expect(listUserScriptResources('script')[0]?.id).toBeNull()
    expect(getter).toHaveBeenCalledTimes(2)
    expect(first.trace).toEqual(['prepare', 'raw', 'all'])
    expect(next.trace).toEqual(['prepare', 'raw', 'all'])
  })

  it('does not acquire a global handle when passed an explicit handle', () => {
    const getter = vi.spyOn(connection, 'getDb').mockImplementation(() => {
      throw new Error('Unexpected global handle')
    })
    const first = recordingDatabase([])
    const next = recordingDatabase([])
    expect(listUserScriptResourceRows(first.db, 'script')).toEqual([])
    expect(listUserScriptResourceRowsByKind(next.db, 'script', 'require')).toEqual([])
    expect(getter).not.toHaveBeenCalled()
    expect(first.trace).toEqual(['prepare', 'raw', 'all'])
    expect(next.trace).toEqual(['prepare', 'raw', 'all'])
  })
})

describe('bounded counterexamples for resource read regressions', () => {
  it('distinguishes stock BLOB/time decoders from the frozen raw result', () => {
    const originalRow = row({ content_blob: 'diagnostic require text' })
    const candidate = parity([originalRow], { scriptId: 'script' })
    const stockDb = recordingDatabase([originalRow])
    const stock = createDrizzleClient(stockDb.db).select().from(userScriptResources).all()
    expect(stock[0]?.content_blob).toEqual(Buffer.from('diagnostic require text'))
    expect(stock[0]?.fetched_at).toBeInstanceOf(Date)
    expect(stock[0]?.created_at).toBeInstanceOf(Date)
    expect(stock[0]?.updated_at).toBeInstanceOf(Date)
    assert.ok(candidate.result.ok)
    expect(stock).not.toEqual(candidate.result.value)

    const numeric = recordingDatabase([row({ content_blob: 23 })])
    expect(() => createDrizzleClient(numeric.db).select().from(userScriptResources).all()).toThrow(
      TypeError,
    )
    parity([row({ content_blob: 23 })], { scriptId: 'script' })
  })

  it('detects a dropped or reordered projection rather than accepting shape assertions', () => {
    const original = row({ id: null })
    const dropped = recordingDatabase([original])
    const columns = getTableColumns(userScriptResources)
    const { content_blob: omittedBlob, ...withoutBlob } = columns
    const { updated_at: updatedAt, ...withoutUpdatedAt } = columns
    expect(omittedBlob.name).toBe('content_blob')
    const reordered = { updated_at: updatedAt, ...withoutUpdatedAt }
    for (const selection of [withoutBlob, reordered]) {
      const actual = createDrizzleClient(dropped.db)
        .select(selection)
        .from(userScriptResources)
        .all()
      expect(Object.keys(actual[0] ?? {})).not.toEqual(keys)
    }
    parity([original], { scriptId: 'script' })
  })

  it.each(['drop-order', 'wrong-kind', 'child-id', 'parent-tombstone'] as const)(
    'detects the %s SQL alternative',
    (variant) => {
      const candidate = parity([], { scriptId: 'script' })
      const wrong = recordingDatabase([])
      const query = createDrizzleClient(wrong.db).select().from(userScriptResources)
      const basePredicate = eq(userScriptResources.script_id, sql.placeholder('scriptId'))
      if (variant === 'parent-tombstone') {
        query
          .innerJoin(userScripts, eq(userScriptResources.script_id, userScripts.id))
          .where(and(basePredicate, isNull(userScripts.deleted_at)))
          .all({ scriptId: 'script' })
      } else {
        query
          .where(
            variant === 'wrong-kind'
              ? and(basePredicate, eq(userScriptResources.resource_kind, 'require'))
              : variant === 'child-id'
                ? and(
                    basePredicate,
                    isNotNull(userScriptResources.id),
                    ne(userScriptResources.id, ''),
                  )
                : basePredicate,
          )
          .orderBy(
            ...(variant === 'drop-order'
              ? []
              : [asc(userScriptResources.declaration_order), asc(userScriptResources.id)]),
          )
          .all({ scriptId: 'script' })
      }
      const expected = candidate.queries[0]
      const actual = wrong.queries[0]
      assert.ok(expected && actual)
      // Explicit versus select-all projections normalize away here so that the
      // control differs because of its predicate/join/order, not its column list.
      const tail = (queryText: string) => normalized(queryText).split(' from ')[1]
      expect(tail(actual)).not.toBe(tail(expected))
    },
  )

  it('detects kind/script normalization at the native binding boundary', () => {
    const lookup = { scriptId: ' script ', kind: ' REQUIRE ' }
    const candidate = parity([], lookup)
    const wrong = observe(false, [], {
      scriptId: lookup.scriptId.trim(),
      kind: lookup.kind.trim().toLowerCase(),
    })
    expect(wrong.bindings).not.toEqual(candidate.bindings)
    expect(candidate.bindings).toEqual([[' script ', ' REQUIRE ']])
  })
})
