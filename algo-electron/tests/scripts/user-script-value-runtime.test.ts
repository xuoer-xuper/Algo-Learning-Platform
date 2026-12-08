import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { listUserScriptValues } from '../../electron/db/repositories/userScriptRuntimeRepository'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { UserScriptRuntime } from '../../electron/scripts/UserScriptRuntime'
import { UserScriptService } from '../../electron/scripts/UserScriptService'
import { script, silentLogger } from './user-script-list-fixture'

const ROOT = path.resolve('tmp', 'user-script-value-runtime')
const handles: ReturnType<typeof getDb>[] = []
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
         VALUES (?,?,'value-runtime',?,'["https://example.com/*"]','',0,1)`,
      )
      .run(id, id, id)
  }
})

afterEach(() => {
  closeDb()
  vi.restoreAllMocks()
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

function insert(scriptId: string, key: string, json: string, id: string | null = key): void {
  getDb()
    .prepare('INSERT INTO user_script_values VALUES (?,?,?,?,?,?)')
    .run(id, scriptId, key, json, 0, -0.25)
}

function makeRuntime() {
  const scripts = [script(), script({ id: 'sibling', name: 'Sibling' })]
  const service = new UserScriptService({
    getEnabledScripts: () => scripts,
    getEnabledSites: () => [],
  })
  const error = vi.fn()
  // Defaults deliberately exercise the actual value and resource repositories.
  const runtime = new UserScriptRuntime({
    userScriptService: service,
    logger: silentLogger({ error }),
  })
  return { runtime, service, error }
}

function values(runtime: UserScriptRuntime) {
  return runtime
    .getNavigationSnapshot('https://example.com/problem', true)
    .scripts.map((row) => [row.id, row.values])
}

it('actual repository hydrates NULL/empty child IDs and all JSON value kinds into the GM snapshot', () => {
  insert('valid', 'f-object', '{"nested":[1,false,null]}', null)
  insert('valid', 'a-null', 'null', '')
  insert('valid', 'e-string', '"中文😀"')
  insert('valid', 'c-number', '-1.25')
  insert('valid', 'd-array', '[0,"x"]')
  insert('valid', 'b-boolean', 'false')
  insert('sibling', 'a-null', '7', 'sibling-value')
  expect(listUserScriptValues('valid').map((row) => row.id)).toContain(null)
  const { runtime, error } = makeRuntime()
  const events: unknown[] = []
  const generations: number[] = []
  const observations: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  const unlisten = runtime.addGenerationChangeListener((generation) => {
    generations.push(generation)
    observations.push(values(runtime))
  })
  try {
    runtime.refresh()
    const expected = [
      [
        'valid',
        [
          ['a-null', null],
          ['b-boolean', false],
          ['c-number', -1.25],
          ['d-array', [0, 'x']],
          ['e-string', '中文😀'],
          ['f-object', { nested: [1, false, null] }],
        ],
      ],
      ['sibling', [['a-null', 7]]],
    ]
    expect(values(runtime)).toEqual(expected)
    expect(observations).toEqual([expected])
    expect(generations).toEqual([1])
    expect(events).toEqual([])
    expect(error).not.toHaveBeenCalled()
    expect(runtime.getCatalogSnapshot()).toEqual(
      runtime.getNavigationSnapshot('https://example.com/problem', true),
    )
  } finally {
    off()
    unlisten()
  }
})

it('diagnostic malformed JSON keeps the per-script log and empty Map while a valid sibling refreshes', () => {
  insert('valid', 'cached', '1', null)
  insert('sibling', 'cached', '2', 'sibling-value')
  const { runtime, error } = makeRuntime()
  const generations: number[] = []
  const observations: unknown[] = []
  const unlisten = runtime.addGenerationChangeListener((generation) => {
    generations.push(generation)
    observations.push(values(runtime))
  })
  try {
    runtime.refresh()
    expect(values(runtime)).toEqual([
      ['valid', [['cached', 1]]],
      ['sibling', [['cached', 2]]],
    ])
    expect(() => insert('valid', 'bad', '{')).toThrow()
    // Explicitly diagnostic: normal fixtures keep the schema's JSON CHECK intact.
    getDb().pragma('ignore_check_constraints=ON')
    try {
      getDb()
        .prepare('UPDATE user_script_values SET value_json=? WHERE script_id=?')
        .run('{', 'valid')
    } finally {
      getDb().pragma('ignore_check_constraints=OFF')
    }
    getDb()
      .prepare('UPDATE user_script_values SET value_json=? WHERE script_id=?')
      .run('3', 'sibling')
    let parseMessage = ''
    try {
      JSON.parse('{')
    } catch (cause) {
      assert.ok(cause instanceof Error)
      parseMessage = cause.message
    }
    runtime.refresh()
    const expected = [
      ['valid', []],
      ['sibling', [['cached', 3]]],
    ]
    expect(values(runtime)).toEqual(expected)
    expect(observations[1]).toEqual(expected)
    expect(generations).toEqual([1, 2])
    expect(error.mock.calls).toEqual([
      ['userscript.runtime-values-load-failed', { scriptId: 'valid', error: parseMessage }],
    ])
    expect(getDb().pragma('ignore_check_constraints', { simple: true })).toBe(0)
  } finally {
    unlisten()
  }
})

it('refresh failure clears stale values, preserves thrown identity and notifies the advanced generation in finally', () => {
  insert('valid', 'cached', '{"previous":true}', null)
  const { runtime, service, error } = makeRuntime()
  const generations: number[] = []
  const observations: unknown[] = []
  const unlisten = runtime.addGenerationChangeListener((generation) => {
    generations.push(generation)
    observations.push(values(runtime))
  })
  try {
    runtime.refresh()
    const failure = new Error('service refresh failed')
    const refresh = vi.spyOn(service, 'refresh').mockImplementationOnce(() => {
      throw failure
    })
    let caught: unknown
    try {
      runtime.refresh()
    } catch (cause) {
      caught = cause
    }
    expect(caught).toBe(failure)
    expect(runtime.generation).toBe(2)
    expect(values(runtime)).toEqual([
      ['valid', []],
      ['sibling', []],
    ])
    expect(observations[1]).toEqual([
      ['valid', []],
      ['sibling', []],
    ])
    expect(generations).toEqual([1, 2])
    expect(() => runtime.setValue('valid', 'must-not-persist', 1)).toThrow(
      'not enabled in the runtime cache',
    )
    expect(listUserScriptValues('valid').map((row) => row.value_key)).toEqual(['cached'])
    expect(error).not.toHaveBeenCalled()
    refresh.mockRestore()
    runtime.refresh()
    expect(generations).toEqual([1, 2, 3])
    expect(values(runtime)).toEqual([
      ['valid', [['cached', { previous: true }]]],
      ['sibling', []],
    ])
    unlisten()
    runtime.refresh()
    expect(generations).toEqual([1, 2, 3])
  } finally {
    unlisten()
  }
})
