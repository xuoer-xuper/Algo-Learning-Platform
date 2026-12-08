import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import type Database from 'better-sqlite3'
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
  grantUserScriptHost,
  listUserScriptResources,
  setUserScriptValue,
  upsertUserScriptUpdateState,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import { persistUserScriptInstall } from '../../electron/scripts/UserScriptInstaller'
import {
  resolveUserScriptImportDecision,
  type UserScriptImportDecision,
} from '../../electron/scripts/userScriptImport'
import type { PreparedUserScriptResource } from '../../electron/scripts/UserScriptResourceCache'
import { UserScriptRemoteInstaller } from '../../electron/scripts/UserScriptRemoteInstaller'
import { UserScriptUpdateService } from '../../electron/scripts/UserScriptUpdateService'
import { PendingUserScriptInstallRegistry } from '../../electron/downloads/userScriptNavigation'
import { registerScriptsIpc } from '../../electron/ipc/registerScriptsIpc'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { IPC_CHANNELS } from '../../src/shared/constants/channels'
import { insert, RAW_KEYS } from '../db/user-script-list-fixture'

vi.mock('../../electron/ipc/trustedSender', async () => {
  const { createTrustedSenderDouble } = await import('./trustedSenderDouble')
  return { getShellWindowOwner: () => null, ipcMain: createTrustedSenderDouble() }
})

const ROOT = path.resolve('tmp', 'user-script-legacy-claim-callers')
const NOW = 1768443630123
const NAMESPACE = 'urn:legacy:test'
const SOURCE_URL = 'https://example.test/helper.user.js'
const OLD_URL = 'https://example.test/old.user.js'
const TABLES = [
  'user_scripts',
  'user_script_resources',
  'user_script_update_state',
  'user_script_values',
  'user_script_host_permissions',
] as const
let run: string, directory: string, scriptsDirectory: string
const subscriptions: Array<() => void> = []
const handles = new Set<Database.Database>()

function noLinks(target: string) {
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
  handles.add(initDbAtPath(path.join(directory, 'db.sqlite')))
})
afterEach(() => {
  for (const off of subscriptions.splice(0)) off()
  closeDb()
  vi.restoreAllMocks()
})
afterAll(() => {
  assert.equal([...handles].filter((db) => db.open).length, 0)
  console.log(
    `[EVIDENCE] Legacy-claim caller fixtures retained: ${run}; ${handles.size} handles closed`,
  )
})

function code(version = '1.0', directives: string[] = []) {
  return [
    '// ==UserScript==',
    '// @name Helper',
    `// @namespace ${NAMESPACE}`,
    `// @version ${version}`,
    '// @match https://example.test/*',
    ...directives,
    '// ==/UserScript==',
    'void 0;',
  ].join('\n')
}
function resolve(source = code()) {
  return resolveUserScriptImportDecision({
    code: source,
    sourceFileName: 'source.user.js',
    existingScripts: getAllScripts().map((script) => ({
      id: script.id,
      namespace: script.namespace,
      identityName: script.identity_name,
      version: script.version,
      filePath: script.file_path,
    })),
  })
}
function incoming(source = code('2.0')) {
  const result = resolve(source)
  assert.equal(result.claimLegacy, true)
  assert.equal(result.decision.action, 'update')
  assert.equal(result.decision.existing?.namespace, null)
  return result.decision
}
function sourceFile(source: string) {
  const file = path.join(directory, 'source.user.js')
  fs.writeFileSync(file, source, { flag: 'wx' })
  return file
}
function destination(decision: UserScriptImportDecision) {
  const file = path.resolve(scriptsDirectory, decision.fileName)
  assert.equal(path.dirname(file), scriptsDirectory)
  return file
}
function resource(key = 'old', order = 0): PreparedUserScriptResource {
  return {
    kind: 'resource',
    key,
    declarationOrder: order,
    sourceUrl: `https://example.test/${key}`,
    content: new Uint8Array([0, order, 255]),
    contentEncoding: 'binary',
    contentType: 'application/octet-stream',
    integrity: null,
    fetchedAt: 17 + order,
  }
}
function rawRow(id: string) {
  return getDb()
    .prepare<[string], Record<string, unknown>>('SELECT * FROM user_scripts WHERE id=?')
    .get(id)
}
function rows() {
  return TABLES.map((table) => getDb().prepare(`SELECT * FROM ${table} ORDER BY rowid`).all())
}
function counts() {
  return TABLES.slice(0, 3).map((table) =>
    getDb().prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get(),
  )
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
function noTemporaryFiles() {
  assert.ok(fs.readdirSync(scriptsDirectory).every((name) => !name.endsWith('.tmp')))
}
function watchTransactions() {
  const db = getDb(),
    transaction = db.transaction,
    completed: unknown[] = []
  let started = 0
  db.transaction = new Proxy(transaction, {
    apply(target, receiver, args: unknown[]) {
      const callback = args[0]
      assert.ok(typeof callback === 'function')
      return Reflect.apply(target, receiver, [
        new Proxy(callback, {
          apply(operation, callbackReceiver, parameters: unknown[]) {
            started++
            const value: unknown = Reflect.apply(operation, callbackReceiver, parameters)
            completed.push({
              value,
              inTransaction: db.inTransaction,
              counts: counts(),
              versions: getAllScripts().map((script) => script.version),
            })
            return value
          },
        }),
        ...args.slice(1),
      ])
    },
  })
  return {
    completed,
    get started() {
      return started
    },
    restore() {
      db.transaction = transaction
    },
  }
}
async function seed(autoUpdate = false) {
  const previous = resolve().decision
  const id = await persistUserScriptInstall({
    decision: previous,
    resources: [resource()],
    scriptsDirectory,
    sourceUrl: OLD_URL,
    now: new Date(7),
  })
  updateScript(id, {
    name: 'User title',
    enabled: false,
    auto_update_enabled: autoUpdate,
    site_ids_json: '["kept"]',
  })
  getDb().prepare('UPDATE user_scripts SET namespace=NULL WHERE id=?').run(id)
  setUserScriptValue(id, 'kept', { value: 1 })
  grantUserScriptHost(id, 'kept.test')
  upsertUserScriptUpdateState({
    scriptId: id,
    lastCheckedAt: 3,
    nextCheckAt: 5,
    etag: '"old"',
    lastModified: 'old-modified',
    availableVersion: '9.0',
    status: 'error',
    lastError: 'old error',
  })
  return { id, previous, oldPath: destination(previous) }
}
type Failure = 'parent' | 'ignore' | 'resource' | 'state' | 'commit'
function addFailure(failure: Failure) {
  const db = getDb()
  if (failure === 'commit') {
    db.exec(
      "CREATE TABLE proof_parent(id TEXT PRIMARY KEY); CREATE TABLE proof_deferred(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED); CREATE TRIGGER proof_fail AFTER UPDATE OF code ON user_scripts BEGIN INSERT INTO proof_deferred VALUES ('missing'); END",
    )
    return 'FOREIGN KEY constraint failed'
  }
  if (failure === 'ignore') {
    db.exec(
      'CREATE TRIGGER proof_fail BEFORE UPDATE OF namespace ON user_scripts BEGIN SELECT RAISE(IGNORE); END',
    )
    return 'User script update failed'
  }
  const table =
    failure === 'parent'
      ? 'user_scripts'
      : failure === 'resource'
        ? 'user_script_resources'
        : 'user_script_update_state'
  db.exec(
    `CREATE TRIGGER proof_fail BEFORE ${failure === 'parent' ? 'UPDATE OF code' : 'INSERT'} ON ${table} ${failure === 'state' ? "WHEN NEW.status='current'" : ''} BEGIN SELECT RAISE(ABORT,'${failure} refused'); END`,
  )
  return failure === 'parent' ? 'User script update failed' : `${failure} refused`
}
function completeCode() {
  return code('2.0', [
    '// @description Complete replacement',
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
}

for (const sourceUrl of [undefined, null, '', SOURCE_URL])
  it(`real legacy installer preserves user settings and handles ${String(sourceUrl)} source URL while writing parent/resources/state in order`, async () => {
    const existing = await seed(),
      previous = rawRow(existing.id),
      before = rows(),
      decision = incoming(completeCode())
    const selected = sourceFile(decision.code),
      events = topics(),
      tx = watchTransactions(),
      order: unknown[] = []
    getDb().function('proof_phase', (phase) => {
      order.push({ phase, inTransaction: getDb().inTransaction })
      return 0
    })
    getDb().exec(
      "CREATE TRIGGER proof_claim AFTER UPDATE OF namespace ON user_scripts BEGIN SELECT proof_phase('claim'); END; CREATE TRIGGER proof_content AFTER UPDATE OF code ON user_scripts BEGIN SELECT proof_phase('content'); END; CREATE TRIGGER proof_resource_delete BEFORE DELETE ON user_script_resources BEGIN SELECT proof_phase('resource-delete'); END; CREATE TRIGGER proof_resource AFTER INSERT ON user_script_resources BEGIN SELECT proof_phase('resource'); END; CREATE TRIGGER proof_state BEFORE INSERT ON user_script_update_state BEGIN SELECT proof_phase('state'); END",
    )
    try {
      assert.equal(
        await persistUserScriptInstall({
          decision,
          claimLegacy: true,
          resources: [resource('second', 1), resource('first', 0)],
          scriptsDirectory,
          sourceFilePath: selected,
          sourceUrl,
          etag: '"new"',
          lastModified: 'new-modified',
          now: new Date(23),
        }),
        existing.id,
      )
    } finally {
      tx.restore()
    }
    assert.deepEqual(rawRow(existing.id), {
      ...previous,
      namespace: NAMESPACE,
      description: 'Complete replacement',
      version: '2.0',
      match_urls_json: '["https://example.test/*"]',
      include_rules_json: '["https://included.test/*"]',
      exclude_rules_json: '["https://example.test/private/*"]',
      exclude_match_rules_json: '["https://excluded.test/*"]',
      grant_json: '["GM_getValue"]',
      connect_json: '["api.example.test"]',
      noframes: 1,
      run_at: 'document-start',
      update_url: SOURCE_URL,
      download_url: SOURCE_URL,
      last_install_url: sourceUrl === undefined ? OLD_URL : sourceUrl,
      antifeature_json: '["ads"]',
      icon_url: 'https://example.test/icon.png',
      code: decision.code,
      file_path: destination(decision),
      updated_at: NOW,
    })
    assert.deepEqual(Object.keys(rawRow(existing.id) ?? {}), [...RAW_KEYS])
    assert.deepEqual(
      order,
      ['claim', 'content', 'resource-delete', 'resource', 'resource', 'state'].map((phase) => ({
        phase,
        inTransaction: true,
      })),
    )
    const cached = listUserScriptResources(existing.id)
    assert.deepEqual(
      cached.map((entry) => ({
        key: entry.resource_key,
        order: entry.declaration_order,
        content: Buffer.from(entry.content_blob ?? []),
      })),
      [
        { key: 'first', order: 0, content: Buffer.from([0, 0, 255]) },
        { key: 'second', order: 1, content: Buffer.from([0, 1, 255]) },
      ],
    )
    assert.deepEqual(getUserScriptUpdateState(existing.id), {
      script_id: existing.id,
      last_checked_at: 23,
      next_check_at: 86400023,
      etag: sourceUrl ? '"new"' : null,
      last_modified: sourceUrl ? 'new-modified' : null,
      available_version: null,
      status: 'current',
      last_error: null,
      updated_at: NOW,
    })
    assert.deepEqual(rows().slice(3), before.slice(3))
    assert.equal(tx.started, 2)
    assert.deepEqual(tx.completed, [
      { value: undefined, inTransaction: true, counts: [1, 1, 1], versions: ['2.0'] },
      { value: existing.id, inTransaction: true, counts: [1, 2, 1], versions: ['2.0'] },
    ])
    assert.deepEqual(events, [{ tables: ['scripts'], inTransaction: false, counts: [1, 2, 1] }])
    assert.equal(fs.readFileSync(destination(decision), 'utf8'), decision.code)
    assert.equal(fs.readFileSync(selected, 'utf8'), decision.code)
    assert.equal(fs.existsSync(existing.oldPath), false)
    noTemporaryFiles()
  })

for (const failure of ['parent', 'ignore', 'resource', 'state', 'commit'] as const)
  for (const reused of [false, true])
    it(`real legacy ${failure} failure rolls back both parent writes and all children and ${reused ? 'retains reused' : 'removes new'} destination`, async () => {
      const existing = await seed(),
        decision = incoming(),
        selected = sourceFile(decision.code),
        file = destination(decision)
      if (reused) fs.writeFileSync(file, decision.code, { flag: 'wx' })
      const previous = rows(),
        expected = addFailure(failure),
        events = topics(),
        tx = watchTransactions()
      try {
        await expect(
          persistUserScriptInstall({
            decision,
            claimLegacy: true,
            resources: [resource('new')],
            scriptsDirectory,
            sourceFilePath: selected,
            sourceUrl: SOURCE_URL,
            now: new Date(23),
          }),
        ).rejects.toThrow(expected)
      } finally {
        tx.restore()
      }
      assert.equal(tx.started, 2)
      assert.deepEqual(
        tx.completed,
        failure === 'parent' || failure === 'ignore'
          ? []
          : [
              { value: undefined, inTransaction: true, counts: [1, 1, 1], versions: ['2.0'] },
              ...(failure === 'commit'
                ? [
                    {
                      value: existing.id,
                      inTransaction: true,
                      counts: [1, 1, 1],
                      versions: ['2.0'],
                    },
                  ]
                : []),
            ],
      )
      assert.equal(getDb().inTransaction, false)
      assert.deepEqual(rows(), previous)
      assert.deepEqual(events, [])
      assert.equal(fs.existsSync(file), reused)
      if (reused) assert.equal(fs.readFileSync(file, 'utf8'), decision.code)
      assert.equal(fs.readFileSync(existing.oldPath, 'utf8'), existing.previous.code)
      assert.equal(fs.readFileSync(selected, 'utf8'), decision.code)
      noTemporaryFiles()
    })

for (const protection of [
  'unreferenced',
  'selected-source',
  'same-path',
  'surviving-reference',
  'unmanaged',
  'outside',
] as const)
  it(`successful legacy install keeps the ${protection} replaced-file policy`, async () => {
    const existing = await seed()
    let oldPath = existing.oldPath
    if (protection === 'unmanaged' || protection === 'outside') {
      oldPath =
        protection === 'unmanaged'
          ? path.join(scriptsDirectory, 'manual.user.js')
          : path.join(directory, path.basename(oldPath))
      assert.ok(path.resolve(oldPath).startsWith(`${path.resolve(directory)}${path.sep}`))
      fs.writeFileSync(oldPath, existing.previous.code, { flag: 'wx' })
      updateScript(existing.id, { file_path: oldPath })
    }
    if (protection === 'surviving-reference')
      insert(getDb(), { id: null, namespace: null, identity_name: 'Survivor', file_path: oldPath })
    const decision = incoming(protection === 'same-path' ? existing.previous.code : code('2.0')),
      events = topics()
    await persistUserScriptInstall({
      decision,
      claimLegacy: true,
      resources: [],
      scriptsDirectory,
      sourceFilePath: protection === 'selected-source' ? oldPath : null,
      now: new Date(23),
    })
    assert.equal(getScriptById(existing.id)?.file_path, destination(decision))
    assert.equal(getScriptById(existing.id)?.namespace, NAMESPACE)
    assert.equal(fs.existsSync(oldPath), protection !== 'unreferenced')
    if (protection !== 'unreferenced')
      assert.equal(fs.readFileSync(oldPath, 'utf8'), existing.previous.code)
    assert.equal(fs.readFileSync(destination(decision), 'utf8'), decision.code)
    assert.deepEqual(listUserScriptResources(existing.id), [])
    expect(getUserScriptUpdateState(existing.id)).toMatchObject({
      status: 'current',
      last_checked_at: 23,
      etag: null,
      last_modified: null,
    })
    assert.equal(events.length, 1)
    noTemporaryFiles()
  })

for (const action of ['update', 'copy', 'cancel', 'failure', 'refresh-failure'] as const)
  it(`registered local legacy confirmation ${action} persists before refreshing and protects source`, async () => {
    const existing = await seed(),
      decision = incoming(),
      selected = sourceFile(decision.code),
      previous = rows()
    vi.spyOn(dialog, 'showOpenDialog').mockResolvedValue({ canceled: false, filePaths: [selected] })
    const confirm = vi.spyOn(dialog, 'showMessageBox').mockResolvedValue({
      response: action === 'copy' ? 1 : action === 'cancel' ? 2 : 0,
      checkboxChecked: false,
    })
    if (action === 'failure') addFailure('parent')
    const trace: string[] = [],
      events = topics(trace)
    registerScriptsIpc({
      refreshUserScriptRuntime: () => {
        trace.push('refresh')
        if (action === 'refresh-failure') throw new Error('runtime refresh failed')
      },
    })
    const operation = ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.IMPORT_FILE)
    if (action === 'failure' || action === 'refresh-failure') {
      await expect(operation).rejects.toThrow(
        action === 'failure' ? 'User script update failed' : 'runtime refresh failed',
      )
    } else {
      const result: unknown = await operation
      if (action === 'cancel') assert.equal(result, null)
      else if (action === 'update') assert.equal(result, existing.id)
      else {
        assert.equal(typeof result, 'string')
        assert.notEqual(result, existing.id)
        const copy = getScriptById(result as string)
        assert.ok(copy)
        assert.ok(copy.namespace?.startsWith('local:'))
        assert.equal(copy.auto_update_enabled, false)
      }
    }
    expect(confirm).toHaveBeenCalledOnce()
    const changed = action !== 'cancel' && action !== 'failure'
    assert.deepEqual(trace, changed ? ['event', 'refresh'] : [])
    assert.equal(events.length, changed ? 1 : 0)
    if (!changed) assert.deepEqual(rows(), previous)
    else if (action === 'copy') {
      assert.deepEqual(rawRow(existing.id), previous[0][0])
      assert.equal(getAllScripts().length, 2)
    } else {
      expect(getScriptById(existing.id)).toMatchObject({
        namespace: NAMESPACE,
        identity_name: 'Helper',
        name: 'User title',
        version: '2.0',
        enabled: false,
        auto_update_enabled: false,
        site_ids_json: '["kept"]',
        last_install_url: OLD_URL,
      })
      assert.deepEqual(counts(), [1, 0, 1])
    }
    assert.equal(fs.readFileSync(selected, 'utf8'), decision.code)
    assert.equal(fs.existsSync(existing.oldPath), !changed || action === 'copy')
    noTemporaryFiles()
  })

async function remoteHarness(failure?: Failure | 'refresh') {
  const existing = await seed(),
    previous = rows()
  const source = code('2.0', [
    `// @updateURL ${SOURCE_URL}`,
    `// @downloadURL ${SOURCE_URL}`,
    '// @resource asset https://example.test/asset',
  ])
  const decision = incoming(source),
    registry = new PendingUserScriptInstallRegistry({ idFactory: () => 'remote-legacy' })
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
    events = topics(trace),
    stageConsume = remote.consume.bind(remote),
    registryConsume = registry.consume.bind(registry)
  vi.spyOn(remote, 'consume').mockImplementation((id) => {
    trace.push('stage-consume')
    return stageConsume(id)
  })
  vi.spyOn(registry, 'consume').mockImplementation((id) => {
    trace.push('registry-consume')
    return registryConsume(id)
  })
  registerScriptsIpc({
    getUserScriptInstallRegistry: () => registry,
    getUserScriptRemoteInstaller: () => remote,
    refreshUserScriptRuntime: () => {
      trace.push('refresh')
      if (failure === 'refresh') throw new Error('runtime refresh failed')
    },
  })
  const preview = () =>
    ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.GET_REMOTE_INSTALL_PREVIEW, route.request.installId)
  expect(await preview()).toMatchObject({
    action: 'update',
    existingScriptId: existing.id,
    installedVersion: '1.0',
  })
  assert.ok(remote.getPrepared(route.request.installId, SOURCE_URL))
  const expected = failure && failure !== 'refresh' ? addFailure(failure) : undefined
  const confirm = () =>
    ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.CONFIRM_REMOTE_INSTALL, {
      installId: route.request.installId,
      action: 'install',
    })
  return {
    existing,
    previous,
    source,
    decision,
    registry,
    route,
    remote,
    trace,
    events,
    expected,
    preview,
    confirm,
  }
}

it('registered remote legacy update commits before consuming stage/registry and refreshing', async () => {
  const context = await remoteHarness()
  assert.deepEqual(await context.confirm(), { status: 'installed', scriptId: context.existing.id })
  expect(getScriptById(context.existing.id)).toMatchObject({
    namespace: NAMESPACE,
    identity_name: 'Helper',
    name: 'User title',
    version: '2.0',
    enabled: false,
    auto_update_enabled: false,
    site_ids_json: '["kept"]',
    last_install_url: SOURCE_URL,
  })
  const cached = listUserScriptResources(context.existing.id)
  assert.equal(cached.length, 1)
  assert.equal(cached[0].resource_key, 'asset')
  assert.deepEqual(Buffer.from(cached[0].content_blob ?? []), Buffer.from([0, 1, 255]))
  expect(getUserScriptUpdateState(context.existing.id)).toMatchObject({
    status: 'current',
    etag: '"remote"',
    last_modified: 'synthetic',
    last_error: null,
    available_version: null,
  })
  assert.deepEqual(context.trace, ['event', 'stage-consume', 'registry-consume', 'refresh'])
  assert.deepEqual(context.events, [
    { tables: ['scripts'], inTransaction: false, counts: [1, 1, 1] },
  ])
  assert.equal(context.registry.get(context.route.request.installId), null)
  assert.equal(context.remote.getPrepared(context.route.request.installId, SOURCE_URL), null)
  assert.equal(fs.existsSync(context.existing.oldPath), false)
  assert.equal(fs.readFileSync(destination(context.decision), 'utf8'), context.source)
  assert.equal(await context.confirm(), null)
  noTemporaryFiles()
})

for (const failure of ['parent', 'ignore', 'resource', 'state', 'commit'] as const)
  it(`registered remote legacy ${failure} failure retains stage/registry and releases lock for retry`, async () => {
    const context = await remoteHarness(failure),
      tx = watchTransactions()
    try {
      await expect(context.confirm()).rejects.toThrow(context.expected)
    } finally {
      tx.restore()
    }
    assert.equal(tx.started, 2)
    assert.equal(
      tx.completed.length,
      failure === 'commit' ? 2 : failure === 'parent' || failure === 'ignore' ? 0 : 1,
    )
    assert.deepEqual(rows(), context.previous)
    assert.deepEqual(context.trace, [])
    assert.deepEqual(context.events, [])
    assert.ok(context.registry.get(context.route.request.installId))
    assert.ok(context.remote.getPrepared(context.route.request.installId, SOURCE_URL))
    assert.equal(fs.existsSync(destination(context.decision)), false)
    assert.equal(fs.readFileSync(context.existing.oldPath, 'utf8'), context.existing.previous.code)
    getDb().exec('DROP TRIGGER proof_fail')
    assert.deepEqual(await context.confirm(), {
      status: 'installed',
      scriptId: context.existing.id,
    })
    assert.deepEqual(context.trace, ['event', 'stage-consume', 'registry-consume', 'refresh'])
    assert.equal(getScriptById(context.existing.id)?.namespace, NAMESPACE)
    assert.equal(context.registry.get(context.route.request.installId), null)
    assert.equal(context.remote.getPrepared(context.route.request.installId, SOURCE_URL), null)
    assert.equal(fs.existsSync(context.existing.oldPath), false)
    assert.equal(fs.readFileSync(destination(context.decision), 'utf8'), context.source)
    noTemporaryFiles()
  })

it('registered remote legacy preview is revalidated before claim and can be prepared again', async () => {
  const context = await remoteHarness()
  updateScript(context.existing.id, { version: '1.5' })
  const previous = rows()
  context.trace.splice(0)
  context.events.splice(0)
  assert.deepEqual(await context.confirm(), { status: 'stale' })
  assert.deepEqual(rows(), previous)
  assert.deepEqual(context.trace, [])
  assert.deepEqual(context.events, [])
  assert.equal(getScriptById(context.existing.id)?.namespace, null)
  assert.equal(context.remote.getPrepared(context.route.request.installId, SOURCE_URL), null)
  assert.ok(context.registry.get(context.route.request.installId))
  assert.equal(fs.existsSync(destination(context.decision)), false)
  expect(await context.preview()).toMatchObject({ action: 'update', installedVersion: '1.5' })
  assert.deepEqual(await context.confirm(), { status: 'installed', scriptId: context.existing.id })
  assert.deepEqual(context.trace, ['event', 'stage-consume', 'registry-consume', 'refresh'])
  assert.equal(getScriptById(context.existing.id)?.namespace, NAMESPACE)
  noTemporaryFiles()
})

it('registered remote refresh failure keeps committed legacy claim and consumed stage/registry', async () => {
  const context = await remoteHarness('refresh')
  await expect(context.confirm()).rejects.toThrow('runtime refresh failed')
  assert.deepEqual(context.trace, ['event', 'stage-consume', 'registry-consume', 'refresh'])
  assert.equal(getScriptById(context.existing.id)?.namespace, NAMESPACE)
  assert.equal(getScriptById(context.existing.id)?.version, '2.0')
  assert.equal(context.registry.get(context.route.request.installId), null)
  assert.equal(context.remote.getPrepared(context.route.request.installId, SOURCE_URL), null)
  assert.equal(fs.existsSync(context.existing.oldPath), false)
  assert.equal(fs.readFileSync(destination(context.decision), 'utf8'), context.source)
  assert.equal(await context.confirm(), null)
  noTemporaryFiles()
})

for (const failure of [undefined, 'parent', 'ignore', 'resource', 'state', 'commit'] as const)
  it(`actual UpdateService legacy ${failure ?? 'success'} preserves independent checking/available/error status writes`, async () => {
    const existing = await seed(true)
    updateScript(existing.id, { last_install_url: SOURCE_URL })
    const before = rows(),
      previous = rawRow(existing.id)
    const source = code('2.0', [
      `// @updateURL ${SOURCE_URL}`,
      `// @downloadURL ${SOURCE_URL}`,
      '// @resource asset https://example.test/asset',
    ])
    const decision = incoming(source),
      expected = failure ? addFailure(failure) : undefined
    const events: unknown[] = []
    subscriptions.push(
      subscribeDataChanges((event) => {
        events.push({
          ...event,
          inTransaction: getDb().inTransaction,
          namespace: getScriptById(existing.id)?.namespace,
          status: getUserScriptUpdateState(existing.id)?.status,
        })
      }),
    )
    const fetched: string[] = [],
      updated = vi.fn()
    const service = new UserScriptUpdateService({
      scriptsDirectory,
      clock: () => new Date(23),
      onUpdated: updated,
      fetch: async (url) => {
        fetched.push(url)
        return url === SOURCE_URL
          ? new Response(source, {
              headers: { etag: '"service"', 'last-modified': 'service-modified' },
            })
          : new Response(new Uint8Array([0, 1, 255]), {
              headers: { 'content-type': 'application/octet-stream' },
            })
      },
    })
    const tx = watchTransactions()
    let result: Awaited<ReturnType<UserScriptUpdateService['checkScript']>>
    try {
      const [first, repeated] = await Promise.all([
        service.checkScript(existing.id),
        service.checkScript(existing.id),
      ])
      assert.deepEqual(first, repeated)
      result = first
    } finally {
      tx.restore()
      service.stop()
    }
    assert.deepEqual(fetched, [SOURCE_URL, 'https://example.test/asset'])
    assert.equal(tx.started, 2)
    assert.equal(
      tx.completed.length,
      failure === undefined || failure === 'commit'
        ? 2
        : failure === 'parent' || failure === 'ignore'
          ? 0
          : 1,
    )
    assert.deepEqual(events, [
      { tables: ['scripts'], inTransaction: false, namespace: null, status: 'checking' },
      { tables: ['scripts'], inTransaction: false, namespace: null, status: 'available' },
      {
        tables: ['scripts'],
        inTransaction: false,
        namespace: failure ? null : NAMESPACE,
        status: failure ? 'error' : 'current',
      },
    ])
    if (failure) {
      assert.equal(result.status, 'error')
      assert.equal(result.error, expected)
      assert.deepEqual(rawRow(existing.id), previous)
      assert.deepEqual(
        rows().filter((_, index) => index !== 2),
        before.filter((_, index) => index !== 2),
      )
      assert.deepEqual(getUserScriptUpdateState(existing.id), {
        script_id: existing.id,
        last_checked_at: 23,
        next_check_at: 86400023,
        etag: '"old"',
        last_modified: 'old-modified',
        available_version: '2.0',
        status: 'error',
        last_error: expected,
        updated_at: NOW,
      })
      expect(updated).not.toHaveBeenCalled()
      assert.equal(fs.existsSync(destination(decision)), false)
      assert.equal(fs.readFileSync(existing.oldPath, 'utf8'), existing.previous.code)
      getDb().exec('DROP TRIGGER proof_fail')
      const retry = await service.checkAll(true)
      assert.equal(retry.updated, 1)
      assert.equal(retry.failed, 0)
      expect(updated).toHaveBeenCalledOnce()
    } else {
      assert.equal(result.status, 'updated')
      assert.equal(result.previousVersion, '1.0')
      assert.equal(result.version, '2.0')
      expect(updated).toHaveBeenCalledOnce()
      assert.deepEqual(rows().slice(3), before.slice(3))
    }
    expect(getScriptById(existing.id)).toMatchObject({
      namespace: NAMESPACE,
      identity_name: 'Helper',
      name: 'User title',
      version: '2.0',
      enabled: false,
      auto_update_enabled: true,
      site_ids_json: '["kept"]',
    })
    expect(getUserScriptUpdateState(existing.id)).toMatchObject({
      status: 'current',
      etag: '"service"',
      last_modified: 'service-modified',
      available_version: null,
      last_error: null,
    })
    assert.equal(listUserScriptResources(existing.id).length, 1)
    assert.equal(fs.readFileSync(destination(decision), 'utf8'), source)
    assert.equal(fs.existsSync(existing.oldPath), false)
    noTemporaryFiles()
  })
