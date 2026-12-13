import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import type Database from 'better-sqlite3'
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { runUserScriptTransaction } from '../../electron/db/repositories/userScript/mutations'
import { getUserScriptValue } from '../../electron/db/repositories/userScriptRuntimeRepository'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { UserScriptRuntime } from '../../electron/scripts/UserScriptRuntime'
import { UserScriptService } from '../../electron/scripts/UserScriptService'
import { script, silentLogger } from './user-script-list-fixture'

const ROOT = path.resolve('tmp', 'user-script-value-delete-runtime')
const handles: Database.Database[] = []
const directories: string[] = []

beforeEach(() => {
  fs.mkdirSync(ROOT, { recursive: true })
  const directory = fs.mkdtempSync(path.join(ROOT, 'case-'))
  assert.equal(path.dirname(fs.realpathSync.native(directory)), fs.realpathSync.native(ROOT))
  directories.push(directory)
  handles.push(initDbAtPath(path.join(directory, 'runtime.sqlite')))
  for (const id of ['valid', 'sibling']) {
    getDb()
      .prepare(
        `INSERT INTO user_scripts
      (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at)
      VALUES (?,?,'value-delete-runtime',?,'["https://example.com/*"]','',0,1)`,
      )
      .run(id, id, id)
  }
})
afterEach(() => {
  vi.restoreAllMocks()
  closeDb()
  expect(handles.every((handle) => !handle.open)).toBe(true)
})
afterAll(() => {
  console.log(
    JSON.stringify({
      evidence: directories,
      handles: handles.length,
      closed: handles.filter((handle) => !handle.open).length,
    }),
  )
})

function insert(id: string | null = 'value'): void {
  getDb()
    .prepare('INSERT INTO user_script_values VALUES (?,?,?,?,?,?)')
    .run(id, 'valid', 'key', '{"cached":true}', 0, 1)
  getDb()
    .prepare('INSERT INTO user_script_values VALUES (?,?,?,?,?,?)')
    .run('sibling-value', 'sibling', 'key', '7', 0, 1)
}
function makeRuntime() {
  let enabled = true
  const service = new UserScriptService({
    getEnabledScripts: () =>
      enabled ? [script(), script({ id: 'sibling', name: 'Sibling' })] : [],
    getEnabledSites: () => [],
  })
  const runtime = new UserScriptRuntime({ userScriptService: service, logger: silentLogger() })
  runtime.refresh()
  return {
    runtime,
    disable: () => {
      enabled = false
    },
  }
}
function cached(runtime: UserScriptRuntime) {
  return runtime
    .getNavigationSnapshot('https://example.com/problem', true)
    .scripts.map((row) => [row.id, row.values])
}
const INITIAL_CACHE = [
  ['valid', [['key', { cached: true }]]],
  ['sibling', [['key', 7]]],
]
const DELETED_CACHE = [
  ['valid', []],
  ['sibling', [['key', 7]]],
]

it.each([null, ''])(
  'actual delete of child ID %j notifies after persistence and before cache removal without advancing generation',
  (id) => {
    insert(id)
    const { runtime } = makeRuntime()
    const observations: unknown[] = []
    const generations: number[] = []
    const off = subscribeDataChanges((event) =>
      observations.push({
        event,
        row: getUserScriptValue('valid', 'key'),
        cached: cached(runtime),
        generation: runtime.generation,
      }),
    )
    const unlisten = runtime.addGenerationChangeListener((generation) =>
      generations.push(generation),
    )
    try {
      expect(cached(runtime)).toEqual(INITIAL_CACHE)
      expect(runtime.deleteValue('valid', 'key')).toBeUndefined()
      expect(observations).toEqual([
        { event: { tables: ['scripts'] }, row: null, cached: INITIAL_CACHE, generation: 1 },
      ])
      expect(cached(runtime)).toEqual(DELETED_CACHE)
      expect(getUserScriptValue('sibling', 'key')?.value).toBe(7)
      runtime.deleteValue('valid', 'key')
      expect(observations).toHaveLength(1)
      expect(generations).toEqual([])
      expect(runtime.generation).toBe(1)
    } finally {
      off()
      unlisten()
    }
  },
)

it('repository false still removes a cached key when its persistent row already disappeared', () => {
  insert()
  const { runtime } = makeRuntime()
  getDb()
    .prepare('DELETE FROM user_script_values WHERE script_id=? AND value_key=?')
    .run('valid', 'key')
  expect(cached(runtime)).toEqual(INITIAL_CACHE)
  const events: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  try {
    runtime.deleteValue('valid', 'key')
    expect(cached(runtime)).toEqual(DELETED_CACHE)
    expect(events).toEqual([])
    expect(runtime.generation).toBe(1)
  } finally {
    off()
  }
})

it('native trigger failure propagates its original error and preserves the cached value', () => {
  insert()
  const { runtime } = makeRuntime()
  const db = getDb()
  db.exec(
    "CREATE TRIGGER refuse_value_delete BEFORE DELETE ON user_script_values BEGIN SELECT RAISE(ABORT,'value delete refused'); END",
  )
  const originalPrepare = db.prepare
  let nativeError: unknown
  db.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, args: unknown[]) {
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      statement.run = new Proxy(statement.run, {
        apply(run, runReceiver, bindings: unknown[]) {
          try {
            return Reflect.apply(run, runReceiver, bindings)
          } catch (error) {
            nativeError = error
            throw error
          }
        },
      })
      return statement
    },
  })
  const events: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  try {
    let caught: unknown
    try {
      runtime.deleteValue('valid', 'key')
    } catch (error) {
      caught = error
    }
    expect(caught).toBe(nativeError)
    assert.ok(caught instanceof Error)
    expect(caught.message).toBe('value delete refused')
    expect('code' in caught ? caught.code : undefined).toBe('SQLITE_CONSTRAINT_TRIGGER')
    expect(getUserScriptValue('valid', 'key')?.value).toEqual({ cached: true })
    expect(cached(runtime)).toEqual(INITIAL_CACHE)
    expect(events).toEqual([])
    expect(runtime.generation).toBe(1)
  } finally {
    db.prepare = originalPrepare
    off()
  }
})

it('disabled runtime rejects before any repository prepare and leaves persistence intact', () => {
  insert()
  const { runtime, disable } = makeRuntime()
  disable()
  runtime.refresh()
  const db = getDb()
  const prepare = vi.spyOn(db, 'prepare')
  const events: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  try {
    expect(() => runtime.deleteValue('valid', 'key')).toThrow('not enabled in the runtime cache')
    expect(prepare).not.toHaveBeenCalled()
    expect(cached(runtime)).toEqual([])
    expect(events).toEqual([])
    expect(runtime.generation).toBe(2)
    prepare.mockRestore()
    expect(getUserScriptValue('valid', 'key')?.value).toEqual({ cached: true })
  } finally {
    off()
  }
})

it('existing transaction scope delivers notification after commit and runtime cache removal', () => {
  insert()
  const { runtime } = makeRuntime()
  const db = getDb()
  const observations: unknown[] = []
  const inside: unknown[] = []
  const off = subscribeDataChanges((event) =>
    observations.push({
      event,
      inTransaction: db.inTransaction,
      row: getUserScriptValue('valid', 'key'),
      cached: cached(runtime),
    }),
  )
  try {
    runUserScriptTransaction(() => {
      runtime.deleteValue('valid', 'key')
      inside.push({
        inTransaction: db.inTransaction,
        events: observations.length,
        row: getUserScriptValue('valid', 'key'),
        cached: cached(runtime),
      })
    })
    expect(inside).toEqual([{ inTransaction: true, events: 0, row: null, cached: DELETED_CACHE }])
    expect(observations).toEqual([
      { event: { tables: ['scripts'] }, inTransaction: false, row: null, cached: DELETED_CACHE },
    ])
    expect(runtime.generation).toBe(1)
  } finally {
    off()
  }
})
