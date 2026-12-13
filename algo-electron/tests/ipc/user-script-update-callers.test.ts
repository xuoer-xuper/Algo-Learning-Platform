import assert from 'node:assert/strict'
import fs from 'node:fs'
import promises from 'node:fs/promises'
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
  decideUserScriptImport,
  type UserScriptImportDecision,
} from '../../electron/scripts/userScriptImport'
import type { PreparedUserScriptResource } from '../../electron/scripts/UserScriptResourceCache'
import { UserScriptRemoteInstaller } from '../../electron/scripts/UserScriptRemoteInstaller'
import { PendingUserScriptInstallRegistry } from '../../electron/downloads/userScriptNavigation'
import { registerScriptsIpc } from '../../electron/ipc/registerScriptsIpc'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { IPC_CHANNELS } from '../../src/shared/constants/channels'
import { insert, RAW_KEYS } from '../db/user-script-list-fixture'

vi.mock('../../electron/ipc/trustedSender', async () => {
  const { createTrustedSenderDouble } = await import('./trustedSenderDouble')
  return { getShellWindowOwner: () => null, ipcMain: createTrustedSenderDouble() }
})

const ROOT = path.resolve('tmp', 'user-script-update-callers')
const NOW = 1768443630123
const SOURCE_URL = 'https://example.test/helper.user.js'
const OLD_URL = 'https://example.test/old.user.js'
const CHILDREN = [
  'user_script_resources',
  'user_script_update_state',
  'user_script_values',
  'user_script_host_permissions',
] as const
let run: string, directory: string, scriptsDirectory: string
const subscriptions: Array<() => void> = []
const handles = new Set<Database.Database>()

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
    `[EVIDENCE] Script-update caller fixtures retained: ${run}; ${handles.size} handles closed`,
  )
})

function code(version = '1.0', directives: string[] = []): string {
  return [
    '// ==UserScript==',
    '// @name Helper',
    '// @namespace urn:update:test',
    `// @version ${version}`,
    '// @match https://example.test/*',
    ...directives,
    '// ==/UserScript==',
    'void 0;',
  ].join('\n')
}
function decision(source = code()): UserScriptImportDecision {
  return decideUserScriptImport({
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
  return ['user_scripts', ...CHILDREN].map((table) =>
    getDb().prepare(`SELECT * FROM ${table} ORDER BY rowid`).all(),
  )
}
function counts() {
  return ['user_scripts', 'user_script_resources', 'user_script_update_state'].map((table) =>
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
function selectedColumns() {
  getDb().exec('CREATE TABLE proof_columns(target TEXT)')
  for (const key of RAW_KEYS)
    getDb().exec(
      `CREATE TRIGGER proof_of_${key} AFTER UPDATE OF ${key} ON user_scripts BEGIN INSERT INTO proof_columns VALUES ('${key}'); END`,
    )
  return () =>
    getDb()
      .prepare<[], { target: string }>('SELECT target FROM proof_columns ORDER BY target')
      .all()
      .map((row) => row.target)
}
function watchTransactions() {
  const db = getDb(),
    original = db.transaction,
    completed: unknown[] = []
  let started = 0
  db.transaction = new Proxy(original, {
    apply(target, receiver, args: unknown[]) {
      const callback = args[0]
      assert.ok(typeof callback === 'function')
      const wrapped = new Proxy(callback, {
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
async function seed() {
  const previous = decision()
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
    auto_update_enabled: false,
    site_ids_json: '["kept"]',
  })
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
  const oldPath = destination(previous)
  return { id, previous, oldPath }
}
type Failure = 'parent' | 'ignore' | 'resource' | 'state' | 'commit'
function addFailure(failure: Failure): string {
  const db = getDb()
  if (failure === 'commit') {
    db.exec(
      "CREATE TABLE proof_parent(id TEXT PRIMARY KEY); CREATE TABLE proof_deferred(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED); CREATE TRIGGER proof_fail AFTER UPDATE ON user_scripts BEGIN INSERT INTO proof_deferred VALUES ('missing'); END",
    )
    return 'FOREIGN KEY constraint failed'
  }
  if (failure === 'ignore') {
    db.exec(
      'CREATE TRIGGER proof_fail BEFORE UPDATE ON user_scripts BEGIN SELECT RAISE(IGNORE); END',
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
    `CREATE TRIGGER proof_fail BEFORE ${failure === 'parent' ? 'UPDATE' : 'INSERT'} ON ${table} BEGIN SELECT RAISE(ABORT,'${failure} refused'); END`,
  )
  return `${failure} refused`
}

it('registered SAVE updates only name/sites/time, canonicalizes allowed site IDs and emits before refresh', async () => {
  insert(getDb())
  const previous = rawRow('script'),
    columns = selectedColumns(),
    trace: string[] = [],
    events = topics(trace)
  const refresh = vi.fn(() => trace.push('refresh'))
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  const result: unknown = await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.SAVE, {
    id: 'script',
    data: { name: ' New title ', site_ids_json: ' [ "unknown-site", " " ] ' },
  })
  assert.equal(result, 'script')
  assert.deepEqual(rawRow('script'), {
    ...previous,
    name: ' New title ',
    site_ids_json: '["unknown-site"," "]',
    updated_at: NOW,
  })
  assert.deepEqual(columns(), ['name', 'site_ids_json', 'updated_at'])
  assert.deepEqual(trace, ['event', 'refresh'])
  assert.deepEqual(events, [{ tables: ['scripts'], inTransaction: false, counts: [1, 0, 0] }])
})

it('registered SAVE rejects malformed/extra/missing input and invalid site arrays before any write or refresh', async () => {
  insert(getDb())
  const previous = rows(),
    columns = selectedColumns(),
    refresh = vi.fn(),
    events = topics()
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  const valid = { id: 'script', data: { name: 'Title', site_ids_json: '[]' } }
  const invalid: unknown[] = [
    undefined,
    null,
    {},
    'script',
    { ...valid, id: '' },
    { ...valid, id: ' ' },
    { ...valid, id: 'x'.repeat(201) },
    { ...valid, extra: true },
    { id: 'script', data: {} },
    { id: 'script', data: { name: 'Title' } },
    { id: 'script', data: { site_ids_json: '[]' } },
    { id: 'script', data: { ...valid.data, name: '' } },
    { id: 'script', data: { ...valid.data, name: ' ' } },
    { id: 'script', data: { ...valid.data, name: 4 } },
    { id: 'script', data: { ...valid.data, name: 'x'.repeat(201) } },
    { id: 'script', data: { ...valid.data, enabled: true } },
    ...['', 'x'.repeat(8193), '[', '{}', 'null', '[""]', '[1]', '[null]', '["same","same"]'].map(
      (site_ids_json) => ({ id: 'script', data: { name: 'Title', site_ids_json } }),
    ),
  ]
  for (const input of invalid)
    await expect(ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.SAVE, input)).rejects.toThrow()
  assert.deepEqual(rows(), previous)
  assert.deepEqual(columns(), [])
  assert.deepEqual(events, [])
  assert.equal(refresh.mock.calls.length, 0)
})

for (const channel of ['SAVE', 'TOGGLE'] as const)
  for (const target of ['missing', 'tombstone', 'ignore'] as const)
    it(`registered ${channel} ${target} rejects/returns false without refresh or notification`, async () => {
      if (target !== 'missing') insert(getDb(), { deleted_at: target === 'tombstone' ? 0 : null })
      if (target === 'ignore') addFailure('ignore')
      const previous = rows(),
        columns = selectedColumns(),
        events = topics(),
        refresh = vi.fn()
      registerScriptsIpc({ refreshUserScriptRuntime: refresh })
      const operation = ipcRenderer.invoke(
        IPC_CHANNELS.SCRIPTS[channel],
        channel === 'SAVE'
          ? { id: 'script', data: { name: 'Title', site_ids_json: '[]' } }
          : { id: 'script', enabled: false },
      )
      if (channel === 'SAVE')
        await expect(operation).rejects.toThrow('User script was not found or could not be updated')
      else assert.equal(await operation, false)
      assert.deepEqual(rows(), previous)
      assert.deepEqual(columns(), [])
      assert.deepEqual(events, [])
      assert.equal(refresh.mock.calls.length, 0)
    })

it('registered TOGGLE preserves same-value native changes and changes only enabled/time', async () => {
  insert(getDb(), { updated_at: NOW })
  const previous = rawRow('script'),
    columns = selectedColumns(),
    trace: string[] = [],
    events = topics(trace)
  registerScriptsIpc({ refreshUserScriptRuntime: () => trace.push('refresh') })
  assert.equal(
    await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.TOGGLE, { id: 'script', enabled: true }),
    true,
  )
  assert.deepEqual(rawRow('script'), previous)
  assert.deepEqual(columns(), ['enabled', 'updated_at'])
  assert.deepEqual(trace, ['event', 'refresh'])
  assert.equal(events.length, 1)
  assert.equal(
    await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.TOGGLE, { id: 'script', enabled: false }),
    true,
  )
  assert.deepEqual(rawRow('script'), { ...previous, enabled: 0 })
  assert.deepEqual(trace, ['event', 'refresh', 'event', 'refresh'])
})

it('registered TOGGLE rejects malformed shapes and nonboolean enabled before any write', async () => {
  insert(getDb())
  const previous = rows(),
    columns = selectedColumns(),
    events = topics(),
    refresh = vi.fn()
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  for (const input of [
    undefined,
    null,
    {},
    'script',
    { id: 'script' },
    { id: '', enabled: true },
    { id: ' ', enabled: true },
    { id: 'x'.repeat(201), enabled: true },
    { id: 'script', enabled: 1 },
    { id: 'script', enabled: 'false' },
    { id: 'script', enabled: null },
    { id: 'script', enabled: true, extra: 0 },
  ])
    await expect(ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.TOGGLE, input)).rejects.toThrow()
  assert.deepEqual(rows(), previous)
  assert.deepEqual(columns(), [])
  assert.deepEqual(events, [])
  assert.equal(refresh.mock.calls.length, 0)
})

for (const channel of ['SAVE', 'TOGGLE'] as const)
  it(`registered ${channel} refresh failure preserves the committed update/event`, async () => {
    insert(getDb())
    const previous = rawRow('script'),
      trace: string[] = [],
      events = topics(trace)
    registerScriptsIpc({
      refreshUserScriptRuntime: () => {
        trace.push('refresh')
        throw new Error('runtime refresh failed')
      },
    })
    await expect(
      ipcRenderer.invoke(
        IPC_CHANNELS.SCRIPTS[channel],
        channel === 'SAVE'
          ? { id: 'script', data: { name: 'Title', site_ids_json: '[]' } }
          : { id: 'script', enabled: false },
      ),
    ).rejects.toThrow('runtime refresh failed')
    assert.deepEqual(rawRow('script'), {
      ...previous,
      ...(channel === 'SAVE' ? { name: 'Title', site_ids_json: '[]' } : { enabled: 0 }),
      updated_at: NOW,
    })
    assert.deepEqual(trace, ['event', 'refresh'])
    assert.equal(events.length, 1)
    assert.equal(getDb().inTransaction, false)
  })

function completeCode(): string {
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
  it(`actual ordinary installer update replaces full metadata/resources/state with ${String(sourceUrl)} source URL and preserves user settings`, async () => {
    const existing = await seed(),
      previous = rawRow(existing.id),
      before = rows(),
      incoming = decision(completeCode())
    const selected = sourceFile(incoming.code),
      columns = selectedColumns(),
      events = topics(),
      tx = watchTransactions()
    assert.equal(incoming.action, 'update')
    assert.equal(incoming.existing?.id, existing.id)
    assert.equal(incoming.existing?.namespace, 'urn:update:test')
    getDb().exec(
      "CREATE TRIGGER proof_no_create BEFORE INSERT ON user_scripts BEGIN SELECT RAISE(ABORT,'unexpected create'); END; CREATE TRIGGER proof_no_claim BEFORE UPDATE OF namespace,identity_name ON user_scripts BEGIN SELECT RAISE(ABORT,'unexpected identity claim'); END",
    )
    const replacements = [resource('second', 1), resource('first', 0)]
    try {
      assert.equal(
        await persistUserScriptInstall({
          decision: incoming,
          resources: replacements,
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
      code: incoming.code,
      file_path: destination(incoming),
      updated_at: NOW,
    })
    assert.deepEqual(
      columns(),
      [
        'description',
        'version',
        'match_urls_json',
        'include_rules_json',
        'exclude_rules_json',
        'exclude_match_rules_json',
        'grant_json',
        'connect_json',
        'noframes',
        'run_at',
        'update_url',
        'download_url',
        ...(sourceUrl === undefined ? [] : ['last_install_url']),
        'antifeature_json',
        'icon_url',
        'code',
        'file_path',
        'updated_at',
      ].sort(),
    )
    const cached = listUserScriptResources(existing.id)
    assert.equal(cached.length, 2)
    for (const [index, item] of cached.entries()) {
      assert.equal(typeof item.id, 'string')
      assert.deepEqual(
        { ...item, content_blob: Buffer.from(item.content_blob ?? []) },
        {
          id: item.id,
          script_id: existing.id,
          resource_kind: 'resource',
          resource_key: index === 0 ? 'first' : 'second',
          declaration_order: index,
          source_url: `https://example.test/${index === 0 ? 'first' : 'second'}`,
          content_blob: Buffer.from([0, index, 255]),
          content_encoding: 'binary',
          content_type: 'application/octet-stream',
          integrity: null,
          fetched_at: 17 + index,
          created_at: NOW,
          updated_at: NOW,
        },
      )
    }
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
    assert.deepEqual(tx.completed, [
      { value: existing.id, inTransaction: true, counts: [1, 2, 1], versions: ['2.0'] },
    ])
    assert.deepEqual(events, [{ tables: ['scripts'], inTransaction: false, counts: [1, 2, 1] }])
    assert.equal(fs.readFileSync(destination(incoming), 'utf8'), incoming.code)
    assert.equal(fs.readFileSync(selected, 'utf8'), incoming.code)
    assert.equal(fs.existsSync(existing.oldPath), false)
    noTemporaryFiles()
  })

it('ordinary update with empty resources and absent URL still replaces update state and clears old resources', async () => {
  const existing = await seed(),
    incoming = decision(code('2.0')),
    events = topics()
  await persistUserScriptInstall({
    decision: incoming,
    resources: [],
    scriptsDirectory,
    now: new Date(23),
  })
  assert.deepEqual(listUserScriptResources(existing.id), [])
  assert.deepEqual(getUserScriptUpdateState(existing.id), {
    script_id: existing.id,
    last_checked_at: 23,
    next_check_at: 86400023,
    etag: null,
    last_modified: null,
    available_version: null,
    status: 'current',
    last_error: null,
    updated_at: NOW,
  })
  assert.equal(getScriptById(existing.id)?.last_install_url, OLD_URL)
  assert.deepEqual(events, [{ tables: ['scripts'], inTransaction: false, counts: [1, 0, 1] }])
})

for (const failure of ['parent', 'ignore', 'resource', 'state', 'commit'] as const)
  for (const reused of [false, true])
    it(`actual ordinary update ${failure} failure rolls back old rows and ${reused ? 'retains reused' : 'removes new'} destination`, async () => {
      const existing = await seed(),
        incoming = decision(code('2.0')),
        selected = sourceFile(incoming.code),
        file = destination(incoming)
      if (reused) fs.writeFileSync(file, incoming.code, { flag: 'wx' })
      const previous = rows(),
        expected = addFailure(failure),
        events = topics(),
        tx = watchTransactions(),
        atParent: unknown[] = []
      getDb().function('proof_file_ready', () => {
        atParent.push({
          file: fs.existsSync(file),
          source: fs.existsSync(selected),
          old: fs.existsSync(existing.oldPath),
          inTransaction: getDb().inTransaction,
        })
        return 0
      })
      getDb().exec(
        'CREATE TRIGGER proof_file BEFORE UPDATE ON user_scripts BEGIN SELECT proof_file_ready(); END',
      )
      try {
        await expect(
          persistUserScriptInstall({
            decision: incoming,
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
      assert.deepEqual(atParent, [{ file: true, source: true, old: true, inTransaction: true }])
      assert.equal(tx.started, 1)
      assert.deepEqual(
        tx.completed,
        failure === 'commit'
          ? [{ value: existing.id, inTransaction: true, counts: [1, 1, 1], versions: ['2.0'] }]
          : [],
      )
      assert.equal(getDb().inTransaction, false)
      assert.deepEqual(rows(), previous)
      assert.deepEqual(events, [])
      assert.equal(fs.existsSync(file), reused)
      if (reused) assert.equal(fs.readFileSync(file, 'utf8'), incoming.code)
      assert.equal(fs.readFileSync(existing.oldPath, 'utf8'), existing.previous.code)
      assert.equal(fs.readFileSync(selected, 'utf8'), incoming.code)
      noTemporaryFiles()
    })

it('ordinary update cleanup-error precedence preserves rolled-back rows while retaining refused destination', async () => {
  const existing = await seed(),
    incoming = decision(code('2.0')),
    selected = sourceFile(incoming.code),
    file = destination(incoming)
  const previous = rows(),
    events = topics()
  addFailure('parent')
  const cleanup = Object.assign(new Error('destination cleanup refused'), { code: 'EACCES' }),
    original = promises.unlink
  vi.spyOn(promises, 'unlink').mockImplementation(async (target) => {
    if (String(target) === file) throw cleanup
    return original(target)
  })
  await expect(
    persistUserScriptInstall({
      decision: incoming,
      resources: [],
      scriptsDirectory,
      sourceFilePath: selected,
    }),
  ).rejects.toBe(cleanup)
  assert.deepEqual(rows(), previous)
  assert.deepEqual(events, [])
  assert.equal(fs.readFileSync(existing.oldPath, 'utf8'), existing.previous.code)
  assert.equal(fs.readFileSync(file, 'utf8'), incoming.code)
  assert.equal(fs.readFileSync(selected, 'utf8'), incoming.code)
  noTemporaryFiles()
})

for (const protection of [
  'unreferenced',
  'selected-source',
  'null-survivor',
  'unmanaged',
  'outside',
] as const)
  it(`ordinary successful update applies ${protection} replaced-file policy`, async () => {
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
    if (protection === 'null-survivor')
      insert(getDb(), { id: null, namespace: null, identity_name: 'Survivor', file_path: oldPath })
    const incoming = decision(code('2.0')),
      events = topics()
    await persistUserScriptInstall({
      decision: incoming,
      resources: [],
      scriptsDirectory,
      sourceFilePath: protection === 'selected-source' ? oldPath : null,
    })
    assert.equal(getScriptById(existing.id)?.file_path, destination(incoming))
    assert.equal(fs.existsSync(oldPath), protection !== 'unreferenced')
    if (protection !== 'unreferenced')
      assert.equal(fs.readFileSync(oldPath, 'utf8'), existing.previous.code)
    assert.equal(fs.readFileSync(destination(incoming), 'utf8'), incoming.code)
    if (protection === 'null-survivor')
      assert.equal(getAllScripts().filter((script) => script.id === null).length, 1)
    assert.equal(events.length, 1)
    noTemporaryFiles()
  })

for (const outcome of ['success', 'parent-failure', 'refresh-failure'] as const)
  it(`registered local ordinary import ${outcome} uses actual update and commits before refresh`, async () => {
    const existing = await seed(),
      incoming = decision(code('2.0')),
      selected = sourceFile(incoming.code),
      previous = rows()
    vi.spyOn(dialog, 'showOpenDialog').mockResolvedValue({ canceled: false, filePaths: [selected] })
    vi.spyOn(dialog, 'showMessageBox').mockResolvedValue({ response: 0, checkboxChecked: false })
    if (outcome === 'parent-failure') addFailure('parent')
    const trace: string[] = [],
      events = topics(trace),
      refresh = vi.fn(() => {
        trace.push('refresh')
        if (outcome === 'refresh-failure') throw new Error('runtime refresh failed')
      })
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    const operation = ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.IMPORT_FILE)
    if (outcome === 'success') assert.equal(await operation, existing.id)
    else
      await expect(operation).rejects.toThrow(
        outcome === 'parent-failure' ? 'parent refused' : 'runtime refresh failed',
      )
    assert.deepEqual(trace, outcome === 'parent-failure' ? [] : ['event', 'refresh'])
    assert.equal(events.length, outcome === 'parent-failure' ? 0 : 1)
    assert.equal(fs.existsSync(destination(incoming)), outcome !== 'parent-failure')
    assert.equal(fs.existsSync(existing.oldPath), outcome === 'parent-failure')
    assert.equal(fs.readFileSync(selected, 'utf8'), incoming.code)
    if (outcome === 'parent-failure') assert.deepEqual(rows(), previous)
    else {
      expect(getScriptById(existing.id)).toMatchObject({
        namespace: 'urn:update:test',
        identity_name: 'Helper',
        name: 'User title',
        version: '2.0',
        enabled: false,
        auto_update_enabled: false,
        site_ids_json: '["kept"]',
        last_install_url: OLD_URL,
      })
      assert.deepEqual(counts(), [1, 0, 1])
      expect(getUserScriptUpdateState(existing.id)).toMatchObject({
        status: 'current',
        etag: null,
        last_modified: null,
        last_error: null,
      })
    }
    noTemporaryFiles()
  })

async function remoteHarness(failure?: Failure | 'refresh') {
  const existing = await seed(),
    previous = rows(),
    source = code('2.0', [
      `// @updateURL ${SOURCE_URL}`,
      `// @downloadURL ${SOURCE_URL}`,
      '// @resource asset https://example.test/asset',
    ])
  const incoming = decision(source),
    registry = new PendingUserScriptInstallRegistry({ idFactory: () => 'remote-update' })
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
  const refresh = vi.fn(() => {
    trace.push('refresh')
    if (failure === 'refresh') throw new Error('runtime refresh failed')
  })
  registerScriptsIpc({
    getUserScriptInstallRegistry: () => registry,
    getUserScriptRemoteInstaller: () => remote,
    refreshUserScriptRuntime: refresh,
  })
  const preview: unknown = await ipcRenderer.invoke(
    IPC_CHANNELS.SCRIPTS.GET_REMOTE_INSTALL_PREVIEW,
    route.request.installId,
  )
  expect(preview).toMatchObject({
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
    incoming,
    registry,
    route,
    remote,
    trace,
    events,
    refresh,
    confirm,
    expected,
  }
}

it('registered remote ordinary update commits content/resources/state before consuming stage/registry and refreshing', async () => {
  const context = await remoteHarness()
  assert.deepEqual(await context.confirm(), { status: 'installed', scriptId: context.existing.id })
  expect(getScriptById(context.existing.id)).toMatchObject({
    namespace: 'urn:update:test',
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
  assert.equal(fs.readFileSync(destination(context.incoming), 'utf8'), context.source)
  assert.equal(await context.confirm(), null)
  noTemporaryFiles()
})

for (const failure of ['parent', 'ignore', 'resource', 'state', 'commit'] as const)
  it(`registered remote ordinary ${failure} failure retains old state/stage/registry and releases lock for retry`, async () => {
    const context = await remoteHarness(failure),
      tx = watchTransactions()
    try {
      await expect(context.confirm()).rejects.toThrow(context.expected)
    } finally {
      tx.restore()
    }
    assert.deepEqual(
      tx.completed,
      failure === 'commit'
        ? [
            {
              value: context.existing.id,
              inTransaction: true,
              counts: [1, 1, 1],
              versions: ['2.0'],
            },
          ]
        : [],
    )
    assert.deepEqual(rows(), context.previous)
    assert.deepEqual(context.trace, [])
    assert.deepEqual(context.events, [])
    assert.ok(context.registry.get(context.route.request.installId))
    assert.ok(context.remote.getPrepared(context.route.request.installId, SOURCE_URL))
    assert.equal(fs.existsSync(destination(context.incoming)), false)
    assert.equal(fs.readFileSync(context.existing.oldPath, 'utf8'), context.existing.previous.code)
    noTemporaryFiles()
    getDb().exec('DROP TRIGGER proof_fail')
    assert.deepEqual(await context.confirm(), {
      status: 'installed',
      scriptId: context.existing.id,
    })
    assert.deepEqual(context.trace, ['event', 'stage-consume', 'registry-consume', 'refresh'])
    assert.deepEqual(counts(), [1, 1, 1])
    assert.equal(context.registry.get(context.route.request.installId), null)
    assert.equal(context.remote.getPrepared(context.route.request.installId, SOURCE_URL), null)
    assert.equal(fs.existsSync(context.existing.oldPath), false)
    assert.equal(fs.readFileSync(destination(context.incoming), 'utf8'), context.source)
  })

it('registered remote ordinary refresh failure leaves committed files/rows and consumed stage/registry', async () => {
  const context = await remoteHarness('refresh')
  await expect(context.confirm()).rejects.toThrow('runtime refresh failed')
  assert.deepEqual(context.trace, ['event', 'stage-consume', 'registry-consume', 'refresh'])
  assert.deepEqual(counts(), [1, 1, 1])
  assert.equal(getScriptById(context.existing.id)?.version, '2.0')
  assert.equal(fs.readFileSync(destination(context.incoming), 'utf8'), context.source)
  assert.equal(fs.existsSync(context.existing.oldPath), false)
  assert.equal(context.registry.get(context.route.request.installId), null)
  assert.equal(context.remote.getPrepared(context.route.request.installId, SOURCE_URL), null)
  assert.equal(await context.confirm(), null)
  noTemporaryFiles()
})
