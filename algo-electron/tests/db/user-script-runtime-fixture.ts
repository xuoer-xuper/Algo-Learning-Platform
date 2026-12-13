import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import * as dataEvents from '../../electron/shared/dataEvents'
import type { DataChangedPayload } from '../../src/shared/types/data'

// Shared harness for the user-script runtime repository slices (resource upsert, host
// permissions, update state). Every scenario runs once against a frozen oracle and once
// against production on identical baseline databases, and all observations must match.
// Each statement handed to the native driver is recorded twice: a normalized `shape` for
// the old/new parity check, and the raw text so a slice can pin what production really sends.
const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const NOW = 1_768_443_630_123

export type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
export type Method = 'get' | 'all' | 'run'
export type Call = {
  /** Exact text passed to the native driver. */
  sql: string
  /** Quotes, table qualifiers, parentheses and whitespace removed; old and Drizzle agree here. */
  shape: string
  method?: Method
  args: unknown[]
  result?: unknown
  error?: unknown
}
export type Faults = Partial<Record<Method, unknown>>
export type Scenario = {
  db: Database.Database
  /** true for the frozen oracle run, false for production. */
  original: boolean
  trace: string[]
  events: DataChangedPayload[]
  calls: Call[]
  /** Arm a method before calling the function under test; its next call throws that value. */
  faults: Faults
  /** Prepares outside the recording, for observations the test itself makes. */
  peek: <T extends Database.Statement>(sql: string) => T
}
export type Observation = {
  result: Outcome
  trace: string[]
  events: DataChangedPayload[]
  calls: Omit<Call, 'sql'>[]
  state: ReturnType<typeof snapshot>
}
export type ResourceSeed = {
  id?: string | null
  scriptId: string
  kind?: 'require' | 'resource'
  key: string
  order?: number
  sourceUrl?: string
  content?: Uint8Array | null
  encoding?: 'binary' | 'utf8'
  contentType?: string | null
  integrity?: string | null
  fetchedAt?: number | null
  createdAt?: number
  updatedAt?: number
}

export function initialize(): Database.Database {
  const db = new Database(':memory:')
  db.exec(baseline)
  db.pragma('foreign_keys = ON')
  return db
}

export function attempt(run: () => unknown): Outcome {
  try {
    return { ok: true, value: run() }
  } catch (error) {
    return { ok: false, error }
  }
}

export function errorInfo(error: unknown): unknown {
  if (!(error instanceof Error)) return error
  return {
    name: error.name,
    message: error.message,
    constructor: error.constructor.name,
    ...('code' in error ? { code: error.code } : {}),
  }
}

/** Errors compare by name/message/code; successful values compare structurally. */
export function comparable(result: Outcome): Outcome {
  return result.ok ? result : { ok: false, error: errorInfo(result.error) }
}

export function normalize(query: string): string {
  return query
    .replace(/"\w+"\./g, '')
    .replaceAll('"', '')
    .replace(/[()]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ',')
    .trim()
    .toLowerCase()
}

export function snapshot(db: Database.Database) {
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

let ordinal = 0

export function seedScript(
  db: Database.Database,
  id: string,
  deletedAt: number | null = null,
): void {
  db.prepare(
    `INSERT OR IGNORE INTO user_scripts
     (id,name,match_urls_json,code,created_at,updated_at,identity_name,deleted_at)
     VALUES (?,?,'[]','synthetic',0,1,?,?)`,
  ).run(id, id, id, deletedAt)
}

export function seedResource(db: Database.Database, seed: ResourceSeed): void {
  const id = seed.id === undefined ? `row-${++ordinal}` : seed.id
  const kind = seed.kind ?? 'resource'
  db.prepare(
    `INSERT INTO user_script_resources
     (id,script_id,resource_kind,resource_key,declaration_order,source_url,
      content_blob,content_encoding,content_type,integrity,fetched_at,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    id,
    seed.scriptId,
    kind,
    seed.key,
    seed.order ?? 0,
    seed.sourceUrl ?? `https://synthetic.invalid/${kind}/${seed.key}`,
    seed.content === undefined ? Buffer.from([0, 255, 13, 10]) : seed.content,
    seed.encoding ?? 'binary',
    seed.contentType ?? null,
    seed.integrity ?? null,
    seed.fetchedAt ?? null,
    seed.createdAt ?? 1,
    seed.updatedAt ?? 1,
  )
}

function record(db: Database.Database, trace: string[], calls: Call[], faults: Faults) {
  const nativePrepare = db.prepare.bind(db)
  const restores: (() => void)[] = []
  const preparation = vi.spyOn(db, 'prepare').mockImplementation((query) => {
    trace.push('prepare')
    const call: Call = { sql: query, shape: normalize(query), args: [] }
    calls.push(call)
    const statement = nativePrepare(query)
    for (const method of ['get', 'all', 'run'] as const) {
      const native = statement[method].bind(statement)
      const spy = vi.spyOn(statement, method).mockImplementation((...args: unknown[]) => {
        trace.push(method)
        call.method = method
        call.args = args
        if (method in faults) {
          const error = faults[method]
          delete faults[method]
          call.error = errorInfo(error)
          throw error
        }
        try {
          const result: unknown = Reflect.apply(native, statement, args)
          // Only run results are recorded: Drizzle reads selects through the statement's raw
          // mode, so a native get/all result is an array there and an object for raw SQL.
          if (method === 'run') call.result = result
          return result
        } catch (error) {
          call.error = errorInfo(error)
          throw error
        }
      })
      restores.push(() => spy.mockRestore())
    }
    return statement
  })
  return {
    restore() {
      preparation.mockRestore()
      for (const restore of restores) restore()
    },
  }
}

/**
 * Runs `setup` unrecorded on a fresh baseline database, then `run` once against the oracle
 * (original = true) and once against production on identical databases. The result, trace,
 * events, statement shapes/bindings/results and the whole database state must be identical.
 * The raw SQL that production sent is returned separately as `statements`.
 */
export function compare(options: {
  setup?: (db: Database.Database) => void
  run: (scenario: Scenario) => unknown
}): { production: Observation & { statements: string[] }; oracle: Observation } {
  const observations: Observation[] = []
  const statements: string[][] = []
  for (const original of [true, false]) {
    const db = initialize()
    const trace: string[] = []
    const events: DataChangedPayload[] = []
    const calls: Call[] = []
    const faults: Faults = {}
    const getter = vi.spyOn(connection, 'getDb').mockImplementation(() => {
      trace.push('getDb')
      return db
    })
    let clocks = 0
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
      trace.push('clock')
      return NOW + clocks++
    })
    let uuids = 0
    const uuid = vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
      trace.push('uuid')
      return `00000000-0000-4000-8000-${String(++uuids).padStart(12, '0')}`
    })
    const off = dataEvents.subscribeDataChanges((event) => {
      events.push(event)
      trace.push('event')
    })
    let recording: ReturnType<typeof record> | undefined
    try {
      options.setup?.(db)
      const nativePrepare = db.prepare.bind(db)
      recording = record(db, trace, calls, faults)
      const result = attempt(() =>
        options.run({
          db,
          original,
          trace,
          events,
          calls,
          faults,
          peek: <T extends Database.Statement>(sql: string): T =>
            nativePrepare(sql) as unknown as T,
        }),
      )
      // Stop recording before the state snapshot so its own reads stay out of the trace.
      recording.restore()
      recording = undefined
      statements.push(calls.map((call) => call.sql))
      observations.push({
        result: comparable(result),
        trace,
        events,
        calls: calls.map(({ shape, method, args, result, error }) => ({
          shape,
          method,
          args,
          result,
          error,
        })),
        state: snapshot(db),
      })
    } finally {
      recording?.restore()
      off()
      getter.mockRestore()
      clock.mockRestore()
      uuid.mockRestore()
      if (db.open) db.close()
    }
  }
  assert.deepStrictEqual(observations[1], observations[0])
  return {
    production: { ...observations[1], statements: statements[1] },
    oracle: observations[0],
  }
}

export { NOW }
