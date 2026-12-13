import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { after, before } from 'node:test'
import type Database from 'better-sqlite3'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'

// Shared harness for the real-Electron suites of the user-script runtime slices. It is
// bundled with esbuild and run with ELECTRON_RUN_AS_NODE, so it stays free of Vitest: the
// clock is fixed by assignment and statements are recorded by wrapping `db.prepare`.
// Every scenario runs once against a frozen oracle and once against production on copies
// of one frozen template database, and all observations must match.

export const NOW = 1_768_443_630_123
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
export type NativeState = {
  tables: Record<string, unknown[]>
  schema: unknown[]
  counters: unknown
  inTransaction: boolean
}
export type NativeScenario = {
  db: Database.Database
  /** true for the frozen oracle run, false for production. */
  original: boolean
  trace: string[]
  /** Scratch space for observations made inside the operation. */
  marks: unknown[]
  events: unknown[]
  /** Prepares outside the recording, for row reads the test itself makes. */
  peek: <T extends Database.Statement>(sql: string) => T
}
export type NativeObservation = {
  value: Outcome
  trace: string[]
  /** Quotes, table qualifiers, parentheses and whitespace removed; old and Drizzle agree here. */
  statements: string[]
  bindings: unknown[][]
  events: unknown[]
  marks: unknown[]
  state: NativeState
}

const handles = new Set<Database.Database>()
let run: string
let template: string
let tables: readonly string[] = []
let ordinal = 0

export function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}

export function tracked(handle: Database.Database): Database.Database {
  handles.add(handle)
  return handle
}

export function attempt(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
  } catch (error) {
    return { ok: false, error }
  }
}

/** Errors compare by name/message/code; successful values compare structurally. */
export function comparable(result: Outcome): Outcome {
  if (result.ok) return result
  const error = result.error
  return {
    ok: false,
    error:
      error instanceof Error
        ? {
            name: error.name,
            message: error.message,
            code: 'code' in error ? error.code : undefined,
          }
        : error,
  }
}

/** Every UUID belongs to the run that generated it; the template must contain none. */
export function scrub(value: unknown): unknown {
  if (typeof value === 'string') return UUID.test(value) ? '<generated>' : value
  if (Array.isArray(value)) return value.map(scrub)
  if (value instanceof Buffer) return value
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, scrub(item)]))
  return value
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

/**
 * Registers the suite lifecycle on node:test: one frozen template database seeded once by
 * `seed`, and an `after` that proves every handle the suite opened was closed.
 */
export function nativeSuite(options: {
  /** Scratch directory for this suite, created under tmp/. */
  root: string
  /** Tables compared after every scenario, each read in rowid order. */
  tables: readonly string[]
  seed: (db: Database.Database) => void
}): void {
  before(() => {
    assert.ok(process.versions.electron, 'Requires actual project Electron RUN_AS_NODE')
    assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
    assert.equal(path.basename(process.cwd()), 'algo-electron')
    const root = path.resolve('tmp', options.root)
    noLinks(root)
    fs.mkdirSync(root, { recursive: true })
    run = fs.mkdtempSync(path.join(root, 'run-'))
    noLinks(run)
    assert.equal(path.dirname(fs.realpathSync.native(run)), fs.realpathSync.native(root))
    template = path.join(run, 'template.sqlite')
    tables = options.tables
    const db = tracked(initDbAtPath(template))
    assert.equal(
      db.pragma('foreign_keys', { simple: true }),
      1,
      'real connections enforce foreign keys',
    )
    options.seed(db)
    closeDb()
  })
  after(() => {
    closeDb()
    for (const db of handles) if (db.open) db.close()
    assert.ok([...handles].every((db) => !db.open))
    console.log(
      JSON.stringify({
        evidence: run,
        electron: process.versions.electron,
        node: process.versions.node,
        modules: process.versions.modules,
        handles: handles.size,
        closed: [...handles].filter((db) => !db.open).length,
      }),
    )
  })
}

/** Opens a fresh copy of the template as the process's connection. */
export function openTemplate(): { db: Database.Database; file: string } {
  closeDb()
  const file = path.resolve(run, `${++ordinal}.sqlite`)
  assert.equal(path.dirname(file), run)
  noLinks(file)
  fs.copyFileSync(template, file, fs.constants.COPYFILE_EXCL)
  const db = tracked(initDbAtPath(file))
  assert.equal(getDb(), db)
  return { db, file }
}

function snapshot(db: Database.Database): NativeState {
  return {
    tables: Object.fromEntries(
      tables.map((table) => [
        table,
        db.prepare(`SELECT * FROM "${table.replaceAll('"', '""')}" ORDER BY rowid`).all(),
      ]),
    ),
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    counters: db.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    inTransaction: db.inTransaction,
  }
}

// A fixed clock, a traced UUID source and a recording prepare, so the oracle and
// production see the same time and every statement handed to the native driver, every
// UUID request and every notification can be compared in order.
function controlled<T>(trace: string[], operation: (sql: string[], bindings: unknown[][]) => T) {
  const sql: string[] = []
  const bindings: unknown[][] = []
  const originalNow = Date.now
  const originalUuid = crypto.randomUUID
  const db = getDb()
  const originalPrepare = db.prepare
  db.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, args: unknown[]) {
      trace.push('prepare')
      sql.push(String(args[0]))
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      const methods = statement as unknown as Record<'get' | 'all' | 'run', unknown>
      for (const method of ['get', 'all', 'run'] as const) {
        methods[method] = new Proxy(statement[method] as (...args: unknown[]) => unknown, {
          apply(native, nativeReceiver, values: unknown[]) {
            trace.push(method)
            bindings.push(values)
            return Reflect.apply(native, nativeReceiver, values)
          },
        })
      }
      return statement
    },
  })
  Date.now = () => {
    trace.push('clock')
    return NOW
  }
  crypto.randomUUID = () => {
    trace.push('uuid')
    return originalUuid()
  }
  try {
    return {
      value: attempt(() => operation(sql, bindings)),
      sql,
      statements: sql.map(normalize),
      bindings,
    }
  } finally {
    db.prepare = originalPrepare
    Date.now = originalNow
    crypto.randomUUID = originalUuid
  }
}

/**
 * Runs `setup` unrecorded on a fresh copy of the template, then `run` once against the
 * oracle (original = true) and once against production. The result, trace, statement
 * shapes, bindings, events and every listed table must be identical. The raw text
 * production sent is returned separately as `sql`: the normalized shape drops parentheses,
 * so only `sql` can pin what production really handed to the driver.
 */
export function compareNative(options: {
  setup?: (db: Database.Database) => void
  run: (scenario: NativeScenario) => unknown
}): NativeObservation & { sql: string[] } {
  const observations: NativeObservation[] = []
  const raw: string[][] = []
  for (const original of [true, false]) {
    const { db } = openTemplate()
    const trace: string[] = []
    const events: unknown[] = []
    const marks: unknown[] = []
    const nativePrepare = db.prepare.bind(db)
    const off = subscribeDataChanges((event) => {
      events.push({ ...event, inTransaction: db.inTransaction })
      trace.push('event')
    })
    try {
      options.setup?.(db)
      const observed = controlled(trace, (sql, bindings) =>
        options.run({
          db,
          original,
          trace,
          marks,
          events,
          peek: <T extends Database.Statement>(query: string): T =>
            nativePrepare(query) as unknown as T,
        }),
      )
      raw.push(observed.sql)
      observations.push({
        value: observed.value.ok
          ? { ok: true, value: scrub(observed.value.value) }
          : comparable(observed.value),
        trace,
        statements: observed.statements,
        bindings: scrub(observed.bindings) as unknown[][],
        events,
        marks: scrub(marks) as unknown[],
        state: scrub(snapshot(db)) as NativeState,
      })
    } finally {
      off()
      closeDb()
    }
  }
  assert.deepEqual(observations[1], observations[0])
  return { ...observations[1], sql: raw[1] ?? [] }
}

export function succeeded<T>(observation: NativeObservation): T {
  assert.equal(observation.value.ok, true)
  return observation.value.value as T
}
