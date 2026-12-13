import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import promises from 'node:fs/promises'
import path from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { app, dialog, ipcRenderer } from 'electron'
import { resetElectronMock } from '../electron/electronMock'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  getAllScripts,
  getScriptById,
  updateScript,
} from '../../electron/db/repositories/userScriptRepository'
import {
  getUserScriptUpdateState,
  listUserScriptResources,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import { persistUserScriptInstall } from '../../electron/scripts/UserScriptInstaller'
import {
  decideUserScriptImport,
  type UserScriptImportDecision,
} from '../../electron/scripts/userScriptImport'
import type { PreparedUserScriptResource } from '../../electron/scripts/UserScriptResourceCache'
import { UserScriptRemoteInstaller } from '../../electron/scripts/UserScriptRemoteInstaller'
import { PendingUserScriptInstallRegistry } from '../../electron/downloads/userScriptNavigation'
import { registerScriptsIpc } from '../../electron/ipc/registerScriptsIpc'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { IPC_CHANNELS } from '../../src/shared/constants/channels'
import { insert } from '../db/user-script-list-fixture'

vi.mock('../../electron/ipc/trustedSender', async () => {
  const { createTrustedSenderDouble } = await import('./trustedSenderDouble')
  return { getShellWindowOwner: () => null, ipcMain: createTrustedSenderDouble() }
})

const ROOT = path.resolve('tmp', 'user-script-create-callers')
const NOW = 1768443630123
const COPY_ID = '00000000-0000-4000-8000-000000000001'
const TEMP_ID = '00000000-0000-4000-8000-000000000002'
const ROW_ID = '00000000-0000-4000-8000-000000000003'
const SOURCE_URL = 'https://example.test/helper.user.js'
let run: string
let directory: string
let scriptsDirectory: string
const subscriptions: Array<() => void> = []

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}

beforeAll(() => {
  noLinks(ROOT)
  fs.mkdirSync(ROOT, { recursive: true })
  run = fs.mkdtempSync(path.join(ROOT, 'run-'))
  noLinks(run)
  assert.equal(path.dirname(fs.realpathSync.native(run)), fs.realpathSync.native(ROOT))
})

beforeEach(() => {
  resetElectronMock()
  directory = fs.mkdtempSync(path.join(run, 'case-'))
  noLinks(directory)
  assert.equal(path.dirname(fs.realpathSync.native(directory)), fs.realpathSync.native(run))
  scriptsDirectory = path.join(directory, 'userscripts')
  fs.mkdirSync(scriptsDirectory)
  vi.spyOn(app, 'getPath').mockReturnValue(directory)
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  initDbAtPath(path.join(directory, 'db.sqlite'))
})

afterEach(() => {
  for (const off of subscriptions.splice(0)) off()
  closeDb()
  vi.restoreAllMocks()
})

afterAll(() => console.log(`[EVIDENCE] Script-create caller fixtures retained: ${run}`))

function code(name = 'Helper', version = '1.0', directives: string[] = []): string {
  return [
    '// ==UserScript==',
    `// @name ${name}`,
    `// @version ${version}`,
    '// @match https://example.test/*',
    ...directives,
    '// ==/UserScript==',
    'void 0;',
  ].join('\n')
}

function decision(source = code()): UserScriptImportDecision {
  return decideUserScriptImport({ code: source, sourceFileName: 'source.user.js' })
}

function sourceFile(source: string): string {
  const file = path.join(directory, 'source.user.js')
  fs.writeFileSync(file, source, { flag: 'wx' })
  return file
}

function destination(incoming: UserScriptImportDecision): string {
  const file = path.resolve(scriptsDirectory, incoming.fileName)
  assert.equal(path.dirname(file), scriptsDirectory)
  return file
}

function resource(): PreparedUserScriptResource {
  return {
    kind: 'resource',
    key: 'asset',
    declarationOrder: 0,
    sourceUrl: 'https://example.test/asset',
    content: new Uint8Array([0, 1, 255]),
    contentEncoding: 'binary',
    contentType: 'application/octet-stream',
    integrity: null,
    fetchedAt: 17,
  }
}

function count(table = 'user_scripts'): unknown {
  return getDb().prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get()
}

function counts(): unknown[] {
  return ['user_scripts', 'user_script_resources', 'user_script_update_state'].map(count)
}

function topics(trace?: string[]) {
  const events: unknown[] = []
  subscriptions.push(
    subscribeDataChanges((event) => {
      trace?.push('event')
      events.push({ ...event, inTransaction: getDb().inTransaction, counts: counts() })
    }),
  )
  return events
}

function noTemporaryFiles(): void {
  assert.ok(fs.readdirSync(scriptsDirectory).every((name) => !name.endsWith('.tmp')))
}

function watchTransactions() {
  const db = getDb()
  const original = db.transaction
  const completed: unknown[] = []
  let started = 0
  db.transaction = new Proxy(original, {
    apply(target, receiver, args: unknown[]) {
      const callback = args[0]
      assert.equal(typeof callback, 'function')
      assert.ok(typeof callback === 'function')
      const wrapped = new Proxy(callback, {
        apply(operation, callbackReceiver, parameters: unknown[]) {
          started++
          const value: unknown = Reflect.apply(operation, callbackReceiver, parameters)
          completed.push({ value, inTransaction: db.inTransaction, counts: counts() })
          return value
        },
      })
      return Reflect.apply(target, receiver, [wrapped, ...args.slice(1)])
    },
  })
  return {
    completed,
    get started() {
      return started
    },
    restore() {
      db.transaction = original
    },
  }
}

type Failure = 'parent' | 'resource' | 'state' | 'commit'
function addFailure(failure: Failure): string {
  const db = getDb()
  if (failure === 'commit') {
    db.exec(
      "CREATE TABLE proof_parent(id TEXT PRIMARY KEY); CREATE TABLE proof_deferred(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED); CREATE TRIGGER proof_fail AFTER INSERT ON user_scripts BEGIN INSERT INTO proof_deferred VALUES ('missing'); END",
    )
    return 'FOREIGN KEY constraint failed'
  }
  const table =
    failure === 'parent'
      ? 'user_scripts'
      : failure === 'resource'
        ? 'user_script_resources'
        : 'user_script_update_state'
  db.exec(
    `CREATE TRIGGER proof_fail BEFORE INSERT ON ${table} BEGIN SELECT RAISE(ABORT,'${failure} refused'); END`,
  )
  return `${failure} refused`
}

it('actual installer creates explicit empty canonical namespace with complete metadata/resources/state in one committed event', async () => {
  const source = code('Complete', '2.0', [
    '// @description Complete metadata',
    '// @include https://included.test/*',
    '// @exclude https://example.test/private/*',
    '// @exclude-match https://excluded.test/*',
    '// @grant GM_getValue',
    '// @connect api.example.test',
    '// @noframes',
    '// @run-at document-start',
    `// @updateURL ${SOURCE_URL}`,
    `// @downloadURL ${SOURCE_URL}`,
    '// @antifeature ads',
    '// @icon https://example.test/icon.png',
  ])
  const incoming = decision(source)
  const selected = sourceFile(source)
  const events = topics()
  const tx = watchTransactions()
  let id: string
  try {
    id = await persistUserScriptInstall({
      decision: incoming,
      resources: [resource()],
      scriptsDirectory,
      sourceFilePath: selected,
      sourceUrl: SOURCE_URL,
      etag: '"v2"',
      lastModified: 'synthetic',
      now: new Date(23),
    })
  } finally {
    tx.restore()
  }
  const stored = getScriptById(id)
  assert.ok(stored)
  expect(stored).toMatchObject({
    namespace: '',
    identity_name: 'Complete',
    name: 'Complete',
    description: 'Complete metadata',
    version: '2.0',
    match_urls_json: '["https://example.test/*"]',
    include_rules_json: '["https://included.test/*"]',
    exclude_rules_json: '["https://example.test/private/*"]',
    exclude_match_rules_json: '["https://excluded.test/*"]',
    grant_json: '["GM_getValue"]',
    connect_json: '["api.example.test"]',
    noframes: true,
    run_at: 'document-start',
    update_url: SOURCE_URL,
    download_url: SOURCE_URL,
    last_install_url: SOURCE_URL,
    antifeature_json: '["ads"]',
    icon_url: 'https://example.test/icon.png',
    enabled: true,
    auto_update_enabled: true,
    code: source,
    file_path: destination(incoming),
    site_ids_json: '[]',
    created_at: NOW,
    updated_at: NOW,
    deleted_at: null,
  })
  const cached = listUserScriptResources(id)
  assert.equal(cached.length, 1)
  expect(cached[0]).toMatchObject({
    script_id: id,
    resource_kind: 'resource',
    resource_key: 'asset',
    declaration_order: 0,
    source_url: 'https://example.test/asset',
    content_encoding: 'binary',
    fetched_at: 17,
  })
  assert.deepEqual(Buffer.from(cached[0].content_blob ?? []), Buffer.from([0, 1, 255]))
  expect(getUserScriptUpdateState(id)).toMatchObject({
    script_id: id,
    status: 'current',
    last_checked_at: 23,
    next_check_at: 86400023,
    etag: '"v2"',
    last_modified: 'synthetic',
    available_version: null,
    last_error: null,
  })
  assert.deepEqual(tx.completed, [{ value: id, inTransaction: true, counts: [1, 1, 1] }])
  assert.deepEqual(events, [{ tables: ['scripts'], inTransaction: false, counts: [1, 1, 1] }])
  assert.equal(fs.readFileSync(selected, 'utf8'), source)
  assert.equal(fs.readFileSync(destination(incoming), 'utf8'), source)
  noTemporaryFiles()
})

it('actual local copy keeps namespace UUID separate from temp and repository UUID and disables updates', async () => {
  const uuid = vi
    .spyOn(crypto, 'randomUUID')
    .mockReturnValueOnce(COPY_ID)
    .mockReturnValueOnce(TEMP_ID)
    .mockReturnValueOnce(ROW_ID)
  const incoming = decideUserScriptImport({
    code: code(),
    sourceFileName: 'copy.user.js',
    mode: 'copy',
  })
  const events = topics()
  const id = await persistUserScriptInstall({ decision: incoming, resources: [], scriptsDirectory })
  assert.equal(id, ROW_ID)
  assert.equal(uuid.mock.calls.length, 3)
  expect(getScriptById(id)).toMatchObject({
    namespace: `local:${COPY_ID}`,
    identity_name: 'Helper',
    auto_update_enabled: false,
    last_install_url: null,
  })
  assert.ok(incoming.code.includes(`// @namespace   local:${COPY_ID}`))
  assert.equal(fs.readFileSync(destination(incoming), 'utf8'), incoming.code)
  assert.deepEqual(events, [{ tables: ['scripts'], inTransaction: false, counts: [1, 0, 0] }])
})

it('a destination collision fails before the actual database transaction and preserves source/destination', async () => {
  const incoming = decision(),
    selected = sourceFile(incoming.code),
    file = destination(incoming)
  fs.writeFileSync(file, 'different existing contents')
  const events = topics(),
    tx = watchTransactions()
  try {
    await expect(
      persistUserScriptInstall({
        decision: incoming,
        resources: [],
        scriptsDirectory,
        sourceFilePath: selected,
      }),
    ).rejects.toThrow('destination hash collision')
  } finally {
    tx.restore()
  }
  assert.equal(tx.started, 0)
  assert.deepEqual(counts(), [0, 0, 0])
  assert.deepEqual(events, [])
  assert.equal(fs.readFileSync(selected, 'utf8'), incoming.code)
  assert.equal(fs.readFileSync(file, 'utf8'), 'different existing contents')
  noTemporaryFiles()
})

for (const failure of ['parent', 'resource', 'state', 'commit'] as const)
  for (const reused of [false, true])
    it(`actual installer ${failure} failure rolls back and ${reused ? 'retains reused' : 'removes new'} destination, preserving selected source`, async () => {
      const incoming = decision(),
        selected = sourceFile(incoming.code),
        file = destination(incoming)
      if (reused) fs.writeFileSync(file, incoming.code)
      const expected = addFailure(failure),
        events = topics(),
        tx = watchTransactions()
      const atParent: unknown[] = []
      getDb().function('proof_file_ready', () => {
        atParent.push({
          file: fs.existsSync(file),
          source: fs.existsSync(selected),
          inTransaction: getDb().inTransaction,
        })
        return 0
      })
      getDb().exec(
        'CREATE TRIGGER proof_file BEFORE INSERT ON user_scripts BEGIN SELECT proof_file_ready(); END',
      )
      try {
        await expect(
          persistUserScriptInstall({
            decision: incoming,
            resources: [resource()],
            scriptsDirectory,
            sourceFilePath: selected,
            sourceUrl: SOURCE_URL,
          }),
        ).rejects.toThrow(expected)
      } finally {
        tx.restore()
      }
      assert.deepEqual(atParent, [{ file: true, source: true, inTransaction: true }])
      assert.equal(tx.started, 1)
      if (failure === 'commit') {
        assert.equal(tx.completed.length, 1)
        expect(tx.completed[0]).toMatchObject({ inTransaction: true, counts: [1, 1, 1] })
      } else assert.deepEqual(tx.completed, [])
      assert.equal(getDb().inTransaction, false)
      assert.deepEqual(counts(), [0, 0, 0])
      assert.deepEqual(events, [])
      assert.equal(fs.existsSync(file), reused)
      if (reused) assert.equal(fs.readFileSync(file, 'utf8'), incoming.code)
      assert.equal(fs.readFileSync(selected, 'utf8'), incoming.code)
      noTemporaryFiles()
    })

it('actual cleanup error replaces the earlier parent error while database/topic rollback stays intact', async () => {
  const incoming = decision(),
    selected = sourceFile(incoming.code),
    file = destination(incoming)
  addFailure('parent')
  const cleanup = Object.assign(new Error('destination cleanup refused'), { code: 'EACCES' })
  const original = promises.unlink
  vi.spyOn(promises, 'unlink').mockImplementation(async (target) => {
    if (String(target) === file) throw cleanup
    return original(target)
  })
  const events = topics()
  await expect(
    persistUserScriptInstall({
      decision: incoming,
      resources: [],
      scriptsDirectory,
      sourceFilePath: selected,
    }),
  ).rejects.toBe(cleanup)
  assert.deepEqual(counts(), [0, 0, 0])
  assert.deepEqual(events, [])
  assert.equal(fs.readFileSync(file, 'utf8'), incoming.code)
  assert.equal(fs.readFileSync(selected, 'utf8'), incoming.code)
})

for (const sourceUrl of [undefined, null, ''] as const)
  it(`actual IGNORE with empty resources and ${String(sourceUrl)} source URL returns phantom ID/event`, async () => {
    getDb().exec(
      'CREATE TRIGGER proof_ignore BEFORE INSERT ON user_scripts BEGIN SELECT RAISE(IGNORE); END',
    )
    const incoming = decision(),
      events = topics()
    const id = await persistUserScriptInstall({
      decision: incoming,
      resources: [],
      scriptsDirectory,
      sourceUrl,
    })
    assert.equal(typeof id, 'string')
    assert.equal(getScriptById(id), null)
    assert.deepEqual(counts(), [0, 0, 0])
    assert.deepEqual(events, [{ tables: ['scripts'], inTransaction: false, counts: [0, 0, 0] }])
    assert.equal(fs.readFileSync(destination(incoming), 'utf8'), incoming.code)
  })

for (const child of ['resource', 'state'] as const)
  it(`actual IGNORE followed by ${child} FK write fails and removes new destination`, async () => {
    getDb().exec(
      'CREATE TRIGGER proof_ignore BEFORE INSERT ON user_scripts BEGIN SELECT RAISE(IGNORE); END',
    )
    const incoming = decision(),
      selected = sourceFile(incoming.code),
      events = topics()
    await expect(
      persistUserScriptInstall({
        decision: incoming,
        resources: child === 'resource' ? [resource()] : [],
        scriptsDirectory,
        sourceFilePath: selected,
        sourceUrl: child === 'state' ? SOURCE_URL : undefined,
      }),
    ).rejects.toThrow('FOREIGN KEY constraint failed')
    assert.deepEqual(counts(), [0, 0, 0])
    assert.deepEqual(events, [])
    assert.equal(fs.existsSync(destination(incoming)), false)
    assert.equal(fs.readFileSync(selected, 'utf8'), incoming.code)
  })

for (const protection of ['unreferenced', 'null-survivor', 'selected-source'] as const)
  it(`existing update route preserves settings and ${protection} replaced-file policy`, async () => {
    const previous = decision()
    const id = await persistUserScriptInstall({
      decision: previous,
      resources: [],
      scriptsDirectory,
    })
    updateScript(id, {
      enabled: false,
      auto_update_enabled: false,
      site_ids_json: '["kept"]',
      name: 'User title',
    })
    const oldPath = destination(previous)
    if (protection === 'null-survivor')
      insert(getDb(), { id: null, namespace: null, identity_name: 'Other', file_path: oldPath })
    const incoming = decideUserScriptImport({
      code: code('Helper', '2.0'),
      sourceFileName: 'update.user.js',
      existingScripts: [
        { id, namespace: '', identityName: 'Helper', version: '1.0', filePath: oldPath },
      ],
    })
    assert.equal(incoming.action, 'update')
    const events = topics()
    let inserts = 0
    const db = getDb(),
      prepare = db.prepare
    db.prepare = new Proxy(prepare, {
      apply(target, receiver, args: unknown[]) {
        if (
          /^\s*(?:insert into user_scripts|with ["`]?user_script_create_values)/i.test(
            String(args[0]),
          )
        )
          inserts++
        return Reflect.apply(target, receiver, args)
      },
    })
    try {
      assert.equal(
        await persistUserScriptInstall({
          decision: incoming,
          resources: [resource()],
          scriptsDirectory,
          sourceFilePath: protection === 'selected-source' ? oldPath : null,
        }),
        id,
      )
    } finally {
      db.prepare = prepare
    }
    assert.equal(inserts, 0)
    expect(getScriptById(id)).toMatchObject({
      name: 'User title',
      version: '2.0',
      enabled: false,
      auto_update_enabled: false,
      site_ids_json: '["kept"]',
      file_path: destination(incoming),
    })
    assert.equal(fs.existsSync(oldPath), protection !== 'unreferenced')
    if (protection !== 'unreferenced') assert.equal(fs.readFileSync(oldPath, 'utf8'), previous.code)
    assert.equal(fs.readFileSync(destination(incoming), 'utf8'), incoming.code)
    assert.equal(events.length, 1)
    noTemporaryFiles()
  })

for (const outcome of ['success', 'parent-failure', 'refresh-failure'] as const)
  it(`registered local import ${outcome} uses actual installer with commit-before-refresh ordering`, async () => {
    const source = code(),
      incoming = decision(source),
      selected = sourceFile(source)
    vi.spyOn(dialog, 'showOpenDialog').mockResolvedValue({ canceled: false, filePaths: [selected] })
    if (outcome === 'parent-failure') addFailure('parent')
    const trace: string[] = [],
      events = topics(trace),
      refresh = vi.fn(() => {
        trace.push('refresh')
        if (outcome === 'refresh-failure') throw new Error('runtime refresh failed')
      })
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    const operation = ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.IMPORT_FILE)
    if (outcome === 'success') {
      const id: unknown = await operation
      assert.equal(typeof id, 'string')
      assert.ok(typeof id === 'string')
      assert.equal(getScriptById(id)?.namespace, '')
    } else
      await expect(operation).rejects.toThrow(
        outcome === 'parent-failure' ? 'parent refused' : 'runtime refresh failed',
      )
    assert.deepEqual(trace, outcome === 'parent-failure' ? [] : ['event', 'refresh'])
    assert.equal(count(), outcome === 'parent-failure' ? 0 : 1)
    assert.equal(events.length, outcome === 'parent-failure' ? 0 : 1)
    assert.equal(fs.existsSync(destination(incoming)), outcome !== 'parent-failure')
    assert.equal(fs.readFileSync(selected, 'utf8'), source)
    noTemporaryFiles()
  })

it('registered local copy confirmation retains canonical and creates a separate disabled-auto-update identity', async () => {
  insert(getDb(), { id: 'canonical', namespace: '', identity_name: 'Helper', version: '1.0' })
  const source = code(),
    selected = sourceFile(source)
  vi.spyOn(dialog, 'showOpenDialog').mockResolvedValue({ canceled: false, filePaths: [selected] })
  vi.spyOn(dialog, 'showMessageBox').mockResolvedValue({ response: 1, checkboxChecked: false })
  vi.spyOn(crypto, 'randomUUID')
    .mockReturnValueOnce(COPY_ID)
    .mockReturnValueOnce(TEMP_ID)
    .mockReturnValueOnce(ROW_ID)
  const refresh = vi.fn(),
    events = topics()
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  assert.equal(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.IMPORT_FILE), ROW_ID)
  assert.equal(count(), 2)
  assert.equal(getScriptById('canonical')?.namespace, '')
  expect(getScriptById(ROW_ID)).toMatchObject({
    namespace: `local:${COPY_ID}`,
    auto_update_enabled: false,
  })
  assert.equal(refresh.mock.calls.length, 1)
  assert.equal(events.length, 1)
  assert.equal(fs.readFileSync(selected, 'utf8'), source)
})

async function remoteHarness(
  options: { failure?: Failure | 'refresh' | 'ignore'; action?: 'install' | 'copy' } = {},
) {
  const source = code('Remote', '2.0', [
    `// @updateURL ${SOURCE_URL}`,
    `// @downloadURL ${SOURCE_URL}`,
    '// @resource asset https://example.test/asset',
  ])
  const registry = new PendingUserScriptInstallRegistry({ idFactory: () => 'remote-install' })
  const route = registry.register(SOURCE_URL)
  assert.ok(route)
  const remote = new UserScriptRemoteInstaller({
    fetch: async (url) =>
      url === SOURCE_URL
        ? new Response(source, { headers: { etag: '"remote"', 'last-modified': 'synthetic' } })
        : new Response(new Uint8Array([0, 1, 255]), {
            headers: { 'content-type': 'application/octet-stream' },
          }),
  })
  const trace: string[] = [],
    events = topics(trace)
  const stageConsume = remote.consume.bind(remote),
    registryConsume = registry.consume.bind(registry)
  vi.spyOn(remote, 'consume').mockImplementation((id) => {
    trace.push('stage-consume')
    return stageConsume(id)
  })
  vi.spyOn(registry, 'consume').mockImplementation((id) => {
    trace.push('registry-consume')
    return registryConsume(id)
  })
  const refresh = vi.fn(() => {
    trace.push('refresh')
    if (options.failure === 'refresh') throw new Error('runtime refresh failed')
  })
  registerScriptsIpc({
    getUserScriptInstallRegistry: () => registry,
    getUserScriptRemoteInstaller: () => remote,
    refreshUserScriptRuntime: refresh,
  })
  await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.GET_REMOTE_INSTALL_PREVIEW, route.request.installId)
  assert.ok(remote.getPrepared(route.request.installId, SOURCE_URL))
  if (options.failure === 'ignore')
    getDb().exec(
      'CREATE TRIGGER proof_fail BEFORE INSERT ON user_scripts BEGIN SELECT RAISE(IGNORE); END',
    )
  else if (options.failure && options.failure !== 'refresh') addFailure(options.failure)
  const confirm = () =>
    ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.CONFIRM_REMOTE_INSTALL, {
      installId: route.request.installId,
      action: options.action ?? 'install',
    })
  return { registry, remote, route, trace, events, refresh, confirm, source }
}

for (const action of ['install', 'copy'] as const)
  it(`registered remote ${action} commits resources/state before consuming stage/registry and refreshing`, async () => {
    const context = await remoteHarness({ action })
    const result: unknown = await context.confirm()
    assert.ok(
      result &&
        typeof result === 'object' &&
        'scriptId' in result &&
        typeof result.scriptId === 'string',
    )
    const stored = getScriptById(result.scriptId)
    assert.ok(stored)
    assert.equal(stored.auto_update_enabled, action === 'install')
    assert.equal(stored.namespace?.startsWith('local:'), action === 'copy')
    assert.equal(stored.last_install_url, SOURCE_URL)
    assert.equal(listUserScriptResources(result.scriptId).length, 1)
    expect(getUserScriptUpdateState(result.scriptId)).toMatchObject({
      status: 'current',
      etag: '"remote"',
    })
    assert.deepEqual(context.trace, ['event', 'stage-consume', 'registry-consume', 'refresh'])
    assert.deepEqual(context.events, [
      { tables: ['scripts'], inTransaction: false, counts: [1, 1, 1] },
    ])
    assert.equal(context.registry.get(context.route.request.installId), null)
    assert.equal(context.remote.getPrepared(context.route.request.installId, SOURCE_URL), null)
    assert.equal(await context.confirm(), null)
  })

for (const failure of ['parent', 'resource', 'state', 'commit', 'ignore'] as const)
  it(`registered remote ${failure} failure keeps stage and registry for retry and releases confirmation lock`, async () => {
    const context = await remoteHarness({ failure })
    await expect(context.confirm()).rejects.toThrow(
      failure === 'commit' || failure === 'ignore'
        ? 'FOREIGN KEY constraint failed'
        : `${failure} refused`,
    )
    assert.deepEqual(context.trace, [])
    assert.deepEqual(context.events, [])
    assert.deepEqual(counts(), [0, 0, 0])
    assert.ok(context.registry.get(context.route.request.installId))
    assert.ok(context.remote.getPrepared(context.route.request.installId, SOURCE_URL))
    assert.deepEqual(fs.readdirSync(scriptsDirectory), [])
    getDb().exec('DROP TRIGGER proof_fail')
    const result: unknown = await context.confirm()
    expect(result).toMatchObject({ status: 'installed' })
    assert.deepEqual(context.trace, ['event', 'stage-consume', 'registry-consume', 'refresh'])
    assert.deepEqual(counts(), [1, 1, 1])
  })

it('registered remote refresh failure follows committed files/database and already-consumed install stage', async () => {
  const context = await remoteHarness({ failure: 'refresh' })
  await expect(context.confirm()).rejects.toThrow('runtime refresh failed')
  assert.deepEqual(context.trace, ['event', 'stage-consume', 'registry-consume', 'refresh'])
  assert.deepEqual(counts(), [1, 1, 1])
  const stored = getAllScripts()[0]
  assert.ok(stored?.file_path)
  assert.equal(fs.readFileSync(stored.file_path, 'utf8'), context.source)
  assert.equal(context.registry.get(context.route.request.installId), null)
  assert.equal(context.remote.getPrepared(context.route.request.installId, SOURCE_URL), null)
  assert.equal(await context.confirm(), null)
})
