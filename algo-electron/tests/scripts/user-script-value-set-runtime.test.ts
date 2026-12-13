import assert from 'node:assert/strict'
import crypto from 'node:crypto'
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

const ROOT = path.resolve('tmp', 'user-script-value-set-runtime')
const NOW = 1_730_000_000_123
const UUID = '11111111-1111-4111-8111-111111111111'
const handles: Database.Database[] = []
const directories: string[] = []

beforeEach(() => {
  fs.mkdirSync(ROOT, { recursive: true })
  const directory = fs.mkdtempSync(path.join(ROOT, 'case-'))
  assert.equal(path.dirname(fs.realpathSync.native(directory)), fs.realpathSync.native(ROOT))
  directories.push(directory)
  handles.push(initDbAtPath(path.join(directory, 'runtime.sqlite')))
  for (const id of ['valid', 'sibling'])
    getDb()
      .prepare(
        `INSERT INTO user_scripts
      (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at)
      VALUES (?,?,'value-set-runtime',?,'["https://example.com/*"]','',0,1)`,
      )
      .run(id, id, id)
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  vi.spyOn(crypto, 'randomUUID').mockReturnValue(UUID)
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

function seed(id: string | null = 'value'): void {
  getDb()
    .prepare('INSERT INTO user_script_values VALUES (?,?,?,?,?,?)')
    .run(id, 'valid', 'key', '{"cached":true}', 0, 1)
  getDb()
    .prepare('INSERT INTO user_script_values VALUES (?,?,?,?,?,?)')
    .run('sibling-value', 'sibling', 'key', '7', 0, 1)
}

function makeRuntime() {
  let enabled = true
  const sibling = script({ id: 'sibling', name: 'Sibling' })
  const service = new UserScriptService({
    getEnabledScripts: () => (enabled ? [script(), sibling] : [sibling]),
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

function valueInCache(runtime: UserScriptRuntime, key: string): unknown {
  return runtime
    .getNavigationSnapshot('https://example.com/problem', true)
    .scripts.find((row) => row.id === 'valid')
    ?.values.find(([storedKey]) => storedKey === key)?.[1]
}

const INITIAL_CACHE = [
  ['valid', [['key', { cached: true }]]],
  ['sibling', [['key', 7]]],
]

it.each(['new-key', 'key'])(
  'actual setter for %s persists and notifies before cloning the ordinary runtime cache',
  (key) => {
    seed()
    const { runtime } = makeRuntime()
    const value = { nested: { count: 2 } }
    const clone = vi.spyOn(globalThis, 'structuredClone')
    const observations: unknown[] = []
    const generations: number[] = []
    const off = subscribeDataChanges((event) =>
      observations.push({
        event,
        row: getUserScriptValue('valid', key),
        cached: cached(runtime),
        clones: clone.mock.calls.length,
        generation: runtime.generation,
      }),
    )
    const unlisten = runtime.addGenerationChangeListener((generation) =>
      generations.push(generation),
    )
    try {
      expect(runtime.setValue('valid', key, value)).toBeUndefined()
      expect(observations).toEqual([
        {
          event: { tables: ['scripts'] },
          row: {
            id: key === 'key' ? 'value' : UUID,
            script_id: 'valid',
            value_key: key,
            value: { nested: { count: 2 } },
            created_at: key === 'key' ? 0 : NOW,
            updated_at: NOW,
          },
          cached: INITIAL_CACHE,
          clones: 0,
          generation: 1,
        },
      ])
      expect(clone).toHaveBeenCalledExactlyOnceWith(value)
      expect(valueInCache(runtime, key)).toEqual(value)
      expect(valueInCache(runtime, key)).not.toBe(value)
      value.nested.count = 99
      expect(valueInCache(runtime, key)).toEqual({ nested: { count: 2 } })
      expect(getUserScriptValue('valid', key)?.value).toEqual({ nested: { count: 2 } })
      expect(getUserScriptValue('sibling', 'key')?.value).toBe(7)
      expect(generations).toEqual([])
      expect(runtime.generation).toBe(1)
    } finally {
      off()
      unlisten()
    }
  },
)

it.each([null, ''])(
  'existing child ID %j still updates runtime cache after its original write and notification',
  (id) => {
    seed(id)
    const { runtime } = makeRuntime()
    const observations: unknown[] = []
    const off = subscribeDataChanges((event) =>
      observations.push({
        event,
        row: getUserScriptValue('valid', 'key'),
        cached: cached(runtime),
      }),
    )
    try {
      runtime.setValue('valid', 'key', { updated: true })
      expect(observations).toEqual([
        {
          event: { tables: ['scripts'] },
          row: {
            id,
            script_id: 'valid',
            value_key: 'key',
            value: id === null ? { cached: true } : { updated: true },
            created_at: 0,
            updated_at: id === null ? 1 : NOW,
          },
          cached: INITIAL_CACHE,
        },
      ])
      expect(valueInCache(runtime, 'key')).toEqual({ updated: true })
      expect(getUserScriptValue('valid', 'key')?.id).toBe(id)
      expect(getUserScriptValue('sibling', 'key')?.value).toBe(7)
      expect(runtime.generation).toBe(1)
      expect(crypto.randomUUID).not.toHaveBeenCalled()
    } finally {
      off()
    }
  },
)

it.each(['key', 'new-key'])('native SQL failure for %s preserves the old runtime cache', (key) => {
  seed()
  const { runtime } = makeRuntime()
  const db = getDb()
  const kind = key === 'key' ? 'UPDATE' : 'INSERT'
  db.exec(
    `CREATE TRIGGER refuse_value_set BEFORE ${kind} ON user_script_values BEGIN SELECT RAISE(ABORT,'value set refused'); END`,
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
  const clone = vi.spyOn(globalThis, 'structuredClone')
  const events: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  try {
    let caught: unknown
    try {
      runtime.setValue('valid', key, { rejected: true })
    } catch (error) {
      caught = error
    }
    expect(caught).toBe(nativeError)
    assert.ok(caught instanceof Error)
    expect(caught.message).toBe('value set refused')
    expect('code' in caught ? caught.code : undefined).toBe('SQLITE_CONSTRAINT_TRIGGER')
    expect(getUserScriptValue('valid', 'key')?.value).toEqual({ cached: true })
    expect(getUserScriptValue('valid', 'new-key')).toBeNull()
    expect(cached(runtime)).toEqual(INITIAL_CACHE)
    expect(clone).not.toHaveBeenCalled()
    expect(events).toEqual([])
    expect(runtime.generation).toBe(1)
  } finally {
    db.prepare = originalPrepare
    off()
  }
})

it('disabled script is rejected before repository preparation or cloning', () => {
  seed()
  const { runtime, disable } = makeRuntime()
  disable()
  runtime.refresh()
  const prepare = vi.spyOn(getDb(), 'prepare')
  const clone = vi.spyOn(globalThis, 'structuredClone')
  const events: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  try {
    expect(() => runtime.setValue('valid', 'key', 9)).toThrow('not enabled in the runtime cache')
    expect(prepare).not.toHaveBeenCalled()
    expect(clone).not.toHaveBeenCalled()
    expect(cached(runtime)).toEqual([['sibling', [['key', 7]]]])
    expect(events).toEqual([])
    expect(runtime.generation).toBe(2)
    prepare.mockRestore()
    expect(getUserScriptValue('valid', 'key')?.value).toEqual({ cached: true })
  } finally {
    off()
  }
})

it('existing outer transaction releases its topic after commit and completed cache writes', () => {
  seed()
  const { runtime } = makeRuntime()
  const db = getDb()
  const observations: unknown[] = []
  const inside: unknown[] = []
  const off = subscribeDataChanges((event) =>
    observations.push({
      event,
      inTransaction: db.inTransaction,
      row: getUserScriptValue('valid', 'key')?.value,
      cached: valueInCache(runtime, 'key'),
    }),
  )
  try {
    runUserScriptTransaction(() => {
      runtime.setValue('valid', 'key', { committed: true })
      inside.push({
        inTransaction: db.inTransaction,
        events: observations.length,
        row: getUserScriptValue('valid', 'key')?.value,
        cached: valueInCache(runtime, 'key'),
      })
    })
    expect(inside).toEqual([
      { inTransaction: true, events: 0, row: { committed: true }, cached: { committed: true } },
    ])
    expect(observations).toEqual([
      {
        event: { tables: ['scripts'] },
        inTransaction: false,
        row: { committed: true },
        cached: { committed: true },
      },
    ])
    expect(runtime.generation).toBe(1)
  } finally {
    off()
  }
})

it('reentrant refresh during notification removes the map and skips both clone and cache set', () => {
  seed()
  const { runtime, disable } = makeRuntime()
  const clone = vi.spyOn(globalThis, 'structuredClone')
  const value = { persisted: true, omittedByJson: () => true }
  const observations: unknown[] = []
  const generations: number[] = []
  const off = subscribeDataChanges((event) => {
    disable()
    runtime.refresh()
    observations.push({ event, cached: cached(runtime), generation: runtime.generation })
  })
  const unlisten = runtime.addGenerationChangeListener((generation) => generations.push(generation))
  try {
    // The direct runtime accepts unknown; the existing bridge has stricter JSON inputs.
    // A premature structuredClone of this value would throw before the refresh can remove its map.
    expect(() => runtime.setValue('valid', 'key', value)).not.toThrow()
    expect(clone).not.toHaveBeenCalled()
    expect(getUserScriptValue('valid', 'key')?.value).toEqual({ persisted: true })
    expect(observations).toEqual([
      { event: { tables: ['scripts'] }, cached: [['sibling', [['key', 7]]]], generation: 2 },
    ])
    expect(cached(runtime)).toEqual([['sibling', [['key', 7]]]])
    expect(generations).toEqual([2])
    expect(runtime.generation).toBe(2)
  } finally {
    off()
    unlisten()
  }
})

it.each([false, true])(
  'clone failure preserves the existing persistence and topic rules (outer transaction: %s)',
  (transactional) => {
    seed()
    const { runtime } = makeRuntime()
    const value = { persisted: true, omittedByJson: () => true }
    const originalClone = globalThis.structuredClone
    let cloneError: unknown
    const clone = vi.spyOn(globalThis, 'structuredClone').mockImplementation((input) => {
      try {
        return originalClone(input)
      } catch (error) {
        cloneError = error
        throw error
      }
    })
    const observations: unknown[] = []
    const off = subscribeDataChanges((event) =>
      observations.push({
        event,
        row: getUserScriptValue('valid', 'key')?.value,
        cached: cached(runtime),
        clones: clone.mock.calls.length,
      }),
    )
    try {
      let caught: unknown
      try {
        if (transactional) runUserScriptTransaction(() => runtime.setValue('valid', 'key', value))
        else runtime.setValue('valid', 'key', value)
      } catch (error) {
        caught = error
      }
      expect(caught).toBe(cloneError)
      assert.ok(caught instanceof Error)
      expect(caught.name).toBe('DataCloneError')
      expect(clone).toHaveBeenCalledExactlyOnceWith(value)
      expect(getUserScriptValue('valid', 'key')?.value).toEqual(
        transactional ? { cached: true } : { persisted: true },
      )
      expect(cached(runtime)).toEqual(INITIAL_CACHE)
      expect(observations).toEqual(
        transactional
          ? []
          : [
              {
                event: { tables: ['scripts'] },
                row: { persisted: true },
                cached: INITIAL_CACHE,
                clones: 0,
              },
            ],
      )
      expect(getDb().inTransaction).toBe(false)
      expect(runtime.generation).toBe(1)
    } finally {
      off()
    }
  },
)
