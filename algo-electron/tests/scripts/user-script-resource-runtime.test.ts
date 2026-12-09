import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { runInNewContext } from 'node:vm'
import type Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  listUserScriptResources,
  listUserScriptValues,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { UserScriptRuntime } from '../../electron/scripts/UserScriptRuntime'
import { UserScriptService } from '../../electron/scripts/UserScriptService'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScriptResources } from '../../src/main/db/schema'
import { script, silentLogger, source } from './user-script-list-fixture'

const ROOT = path.resolve('tmp', 'user-script-resource-runtime')
const URL = 'https://example.com/problem'
const DEPENDENCY_URL = 'https://cdn.example.com/dependency.js'
const RESOURCE_URL = 'https://cdn.example.com/data.bin'
const KEYS = [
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
type ResourceFixture = Record<(typeof KEYS)[number], unknown>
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
      VALUES (?,?,'resource-runtime',?,'["https://example.com/*"]','',0,1)`,
      )
      .run(id, id, id)
    getDb()
      .prepare('INSERT INTO user_script_values VALUES (?,?,?,?,?,?)')
      .run(`value-${id}`, id, 'cached', id === 'valid' ? '1' : '2', 0, 1)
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

function insert(overrides: Partial<ResourceFixture> = {}): void {
  const row: ResourceFixture = {
    id: 'require-row',
    script_id: 'valid',
    resource_kind: 'require',
    resource_key: 'require-0',
    declaration_order: 0,
    source_url: DEPENDENCY_URL,
    content_blob: Buffer.from('globalThis.loaded = true'),
    content_encoding: 'utf8',
    content_type: 'text/javascript',
    integrity: null,
    fetched_at: 0,
    created_at: 0,
    updated_at: -0.25,
    ...overrides,
  }
  getDb()
    .prepare(
      `INSERT INTO user_script_resources (${KEYS.join(',')}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(...KEYS.map((key) => row[key]))
}
function makeRuntime(
  code = source('Helper', '1.0.0', [`// @require ${DEPENDENCY_URL}`]),
  siblingCode = source('Sibling'),
) {
  const scripts = [script({ code }), script({ id: 'sibling', name: 'Sibling', code: siblingCode })]
  const service = new UserScriptService({
    getEnabledScripts: () => scripts,
    getEnabledSites: () => [],
  })
  const warn = vi.fn()
  const error = vi.fn()
  // Leave repository dependencies at their production defaults.
  const runtime = new UserScriptRuntime({
    userScriptService: service,
    logger: silentLogger({ warn, error }),
  })
  return { runtime, service, warn, error }
}
function snapshots(runtime: UserScriptRuntime) {
  return runtime.getNavigationSnapshot(URL, true).scripts
}
function requireValidSnapshot(runtime: UserScriptRuntime) {
  const snapshot = snapshots(runtime).find((row) => row.id === 'valid')
  assert.ok(snapshot)
  return snapshot
}

it('actual repository materializes NULL/empty IDs in require declaration order with exact binary/text output', () => {
  const first = 'globalThis.order.push("first")'
  const second = 'globalThis.order.push("second")'
  const digest = createHash('sha256').update(second).digest()
  const bytes = Buffer.from([0, 255, 128, 13, 10])
  const text = Buffer.from('中文😀\n', 'utf8')
  const code =
    source('Helper', '1.0.0', [
      `// @require ${DEPENDENCY_URL}`,
      `// @require https://cdn.example.com/second.js#sha256=${digest.toString('hex')}`,
      `// @resource binary ${RESOURCE_URL}`,
      '// @resource text https://cdn.example.com/text.txt',
    ]) + '\nglobalThis.order.push("script")'
  // Deliberately shuffled insertion order; runtime must receive the SQL declaration order.
  insert({
    id: 'text-row',
    resource_kind: 'resource',
    resource_key: 'text',
    declaration_order: 1,
    source_url: 'https://cdn.example.com/text.txt',
    content_blob: text,
    content_type: 'text/plain; charset=utf-8',
  })
  insert({
    id: '',
    resource_key: 'require-1',
    declaration_order: 1,
    source_url: 'https://cdn.example.com/second.js',
    content_blob: Buffer.from(second),
    integrity: `sha256-${digest.toString('base64')}`,
  })
  insert({
    id: 'binary-row',
    resource_kind: 'resource',
    resource_key: 'binary',
    source_url: RESOURCE_URL,
    content_blob: bytes,
    content_encoding: 'binary',
    content_type: null,
  })
  insert({ id: null, content_blob: Buffer.from(first) })
  const { runtime, warn, error } = makeRuntime(code)
  const events: unknown[] = []
  const generations: number[] = []
  const observed: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  const unlisten = runtime.addGenerationChangeListener((generation) => {
    generations.push(generation)
    observed.push(snapshots(runtime))
  })
  try {
    runtime.refresh()
    const snapshot = requireValidSnapshot(runtime)
    expect(snapshot.code).toBe([first, second, code].join('\n;\n'))
    const execution = { order: [] as string[] }
    runInNewContext(snapshot.code, execution, { timeout: 1000 })
    expect(execution.order).toEqual(['first', 'second', 'script'])
    expect(snapshot.resources).toEqual([
      { name: 'binary', contentType: null, dataBase64: bytes.toString('base64') },
      {
        name: 'text',
        contentType: 'text/plain; charset=utf-8',
        dataBase64: text.toString('base64'),
      },
    ])
    expect(snapshot.values).toEqual([['cached', 1]])
    expect(listUserScriptResources('valid').map((row) => row.id)).toEqual([
      null,
      '',
      'binary-row',
      'text-row',
    ])
    expect(listUserScriptResources('valid').every((row) => row.fetched_at === 0)).toBe(true)
    expect(runtime.getCatalogSnapshot()).toEqual(runtime.getNavigationSnapshot(URL, true))
    expect(observed).toEqual([snapshots(runtime)])
    expect(generations).toEqual([1])
    expect(events).toEqual([])
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  } finally {
    off()
    unlisten()
  }
})

it('zero-length require/resource Buffers stay truthy and fetched_at zero stays fetched', () => {
  const code = source('Helper', '1.0.0', [
    `// @require ${DEPENDENCY_URL}`,
    `// @resource empty ${RESOURCE_URL}`,
  ])
  insert({ id: null, content_blob: Buffer.alloc(0) })
  insert({
    id: '',
    resource_kind: 'resource',
    resource_key: 'empty',
    source_url: RESOURCE_URL,
    content_blob: Buffer.alloc(0),
    content_encoding: 'binary',
    content_type: '',
  })
  const { runtime, warn, error } = makeRuntime(code)
  runtime.refresh()
  const snapshot = requireValidSnapshot(runtime)
  expect(snapshot.code).toBe(['', code].join('\n;\n'))
  expect(snapshot.resources).toEqual([{ name: 'empty', contentType: '', dataBase64: '' }])
  expect(warn).not.toHaveBeenCalled()
  expect(error).not.toHaveBeenCalled()
})

it('per-script native resource failure clears the prior cache while values, sibling and finally listeners survive', () => {
  insert({ id: null })
  insert({
    id: 'sibling-require',
    script_id: 'sibling',
    content_blob: Buffer.from('globalThis.sibling = 1'),
  })
  const { runtime, service, error } = makeRuntime(
    undefined,
    source('Sibling', '1.0.0', [`// @require ${DEPENDENCY_URL}`]),
  )
  runtime.refresh()
  expect(snapshots(runtime).map((row) => row.id)).toEqual(['valid', 'sibling'])
  getDb().prepare('UPDATE user_script_values SET value_json=? WHERE script_id=?').run('3', 'valid')
  getDb()
    .prepare('UPDATE user_script_values SET value_json=? WHERE script_id=?')
    .run('4', 'sibling')
  getDb()
    .prepare('UPDATE user_script_resources SET content_blob=? WHERE script_id=?')
    .run(Buffer.from('globalThis.sibling = 2'), 'sibling')
  const failure = new Error('synthetic resource all failure')
  const handle = getDb()
  const originalPrepare = handle.prepare
  const resourceCalls: unknown[][] = []
  const generations: number[] = []
  const observed: unknown[] = []
  const events: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  const unlisten = runtime.addGenerationChangeListener((generation) => {
    generations.push(generation)
    observed.push(snapshots(runtime).map((row) => [row.id, row.values]))
  })
  handle.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, args: unknown[]) {
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      if (/\buser_script_resources\b/.test(String(args[0])))
        statement.all = new Proxy(statement.all, {
          apply(all, allReceiver, values: unknown[]) {
            resourceCalls.push(values)
            if (values[0] === 'valid') throw failure
            return Reflect.apply(all, allReceiver, values)
          },
        })
      return statement
    },
  })
  try {
    runtime.refresh()
    expect(resourceCalls).toEqual([['valid'], ['sibling']])
    expect(error.mock.calls).toEqual([
      ['userscript.runtime-resources-load-failed', { scriptId: 'valid', error: failure.message }],
    ])
    expect(snapshots(runtime).map((row) => [row.id, row.values])).toEqual([
      ['sibling', [['cached', 4]]],
    ])
    expect(snapshots(runtime)[0].code).toContain('globalThis.sibling = 2')
    expect(generations).toEqual([2])
    expect(observed).toEqual([[['sibling', [['cached', 4]]]]])
    expect(events).toEqual([])
    // Observe the already hydrated values without another refresh. An empty declared
    // resource list also makes a stale nonempty resource cache fail materialization.
    const matching = service.getMatchingScriptsWithMeta(URL)
    const inspectValues = vi
      .spyOn(service, 'getMatchingScriptsWithMeta')
      .mockReturnValueOnce(
        matching.map((entry) =>
          entry.script.id === 'valid' ? { ...entry, requires: [], resources: [] } : entry,
        ),
      )
    expect(snapshots(runtime).map((row) => [row.id, row.values])).toEqual([
      ['valid', [['cached', 3]]],
      ['sibling', [['cached', 4]]],
    ])
    inspectValues.mockRestore()
  } finally {
    handle.prepare = originalPrepare
    off()
    unlisten()
  }
  runtime.refresh()
  expect(runtime.generation).toBe(3)
  expect(snapshots(runtime).map((row) => row.id)).toEqual(['valid', 'sibling'])
})

it('service refresh failure clears stale resources and values and notifies the advanced generation in finally', () => {
  insert()
  const { runtime, service, error } = makeRuntime()
  runtime.refresh()
  expect(requireValidSnapshot(runtime).values).toEqual([['cached', 1]])
  const failure = new Error('synthetic service refresh failure')
  const refresh = vi.spyOn(service, 'refresh').mockImplementationOnce(() => {
    throw failure
  })
  const generations: number[] = []
  const observed: unknown[] = []
  const unlisten = runtime.addGenerationChangeListener((generation) => {
    generations.push(generation)
    observed.push(snapshots(runtime).map((row) => [row.id, row.values]))
  })
  try {
    expect(() => runtime.refresh()).toThrow(failure)
    expect(runtime.generation).toBe(2)
    expect(generations).toEqual([2])
    expect(observed).toEqual([[['sibling', []]]])
    expect(snapshots(runtime).map((row) => [row.id, row.values])).toEqual([['sibling', []]])
    expect(() => runtime.setValue('valid', 'must-not-write', 1)).toThrow(
      'not enabled in the runtime cache',
    )
    expect(listUserScriptValues('valid').map((row) => row.value_key)).toEqual(['cached'])
    expect(listUserScriptResources('valid')).toHaveLength(1)
    expect(error).not.toHaveBeenCalled()
    refresh.mockRestore()
    runtime.refresh()
    expect(generations).toEqual([2, 3])
    expect(requireValidSnapshot(runtime).values).toEqual([['cached', 1]])
  } finally {
    unlisten()
  }
})

it.each([
  { name: 'missing row', missing: true, fields: {} },
  { name: 'unfetched row', fields: { fetched_at: null } },
  { name: 'NULL content', fields: { content_blob: null } },
  { name: 'invalid UTF-8 require', fields: { content_blob: Buffer.from([0xc3, 0x28]) } },
  { name: 'binary require encoding', fields: { content_encoding: 'binary' } },
  { name: 'wrong declaration key', fields: { resource_key: 'require-wrong' } },
  { name: 'wrong declaration order', fields: { declaration_order: 1 } },
  { name: 'wrong declaration URL', fields: { source_url: 'https://cdn.example.com/other.js' } },
  { name: 'wrong integrity', fields: { integrity: 'sha256-wrong' } },
] satisfies Array<{ name: string; missing?: boolean; fields: Partial<ResourceFixture> }>)(
  'actual runtime suppresses $name with the existing warning while its sibling remains',
  ({ missing, fields }) => {
    if (!missing) insert(fields)
    const { runtime, warn, error } = makeRuntime()
    runtime.refresh()
    expect(snapshots(runtime).map((row) => row.id)).toEqual(['sibling'])
    expect(warn.mock.calls).toEqual([
      ['userscript.runtime-resource-cache-invalid', { scriptId: 'valid' }],
    ])
    expect(error).not.toHaveBeenCalled()
    expect(runtime.generation).toBe(1)
  },
)

it('diagnostic TEXT require content remains a later fatal-decode suppression instead of becoming executable bytes', () => {
  const malformed = 'globalThis.mustStayText = true'
  insert({ content_blob: malformed })
  const rows = listUserScriptResources('valid')
  expect(Reflect.get(rows[0], 'content_blob')).toBe(malformed)
  const { runtime, warn, error } = makeRuntime()
  expect(() => runtime.refresh()).not.toThrow()
  expect(error).not.toHaveBeenCalled()
  expect(snapshots(runtime).map((row) => row.id)).toEqual(['sibling'])
  expect(warn.mock.calls).toEqual([
    ['userscript.runtime-resource-cache-invalid', { scriptId: 'valid' }],
  ])
  // The actual stock BLOB decoder is a causal counterexample: it silently creates
  // valid UTF-8 bytes from the same malformed persisted TEXT cell.
  const decoded = createDrizzleClient(getDb())
    .select({ content: userScriptResources.content_blob })
    .from(userScriptResources)
    .where(eq(userScriptResources.script_id, 'valid'))
    .get()
  assert.ok(decoded?.content)
  expect(Buffer.isBuffer(decoded.content)).toBe(true)
  expect(new TextDecoder('utf-8', { fatal: true }).decode(decoded.content)).toBe(malformed)
})

it('diagnostic numeric resource content loads successfully and retains the later Buffer.from exception stage', () => {
  insert({
    resource_kind: 'resource',
    resource_key: 'data',
    source_url: RESOURCE_URL,
    content_blob: 7,
    content_encoding: 'binary',
  })
  const { runtime, warn, error } = makeRuntime(
    source('Helper', '1.0.0', [`// @resource data ${RESOURCE_URL}`]),
  )
  const generations: number[] = []
  const unlisten = runtime.addGenerationChangeListener((generation) => generations.push(generation))
  try {
    expect(Reflect.get(listUserScriptResources('valid')[0], 'content_blob')).toBe(7)
    expect(() => runtime.refresh()).not.toThrow()
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    expect(generations).toEqual([1])
    expect(() => runtime.getNavigationSnapshot(URL, true)).toThrow(TypeError)
    expect(() => runtime.getCatalogSnapshot()).toThrow(TypeError)
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  } finally {
    unlisten()
  }
})
