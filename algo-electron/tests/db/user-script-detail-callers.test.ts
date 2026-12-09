import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { app, ipcRenderer, shell } from 'electron'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { getScriptById } from '../../electron/db/repositories/userScript/queries'
import { registerScriptsIpc } from '../../electron/ipc/registerScriptsIpc'
import { UserScriptUpdateService } from '../../electron/scripts/UserScriptUpdateService'
import { resetElectronMock } from '../electron/electronMock'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { IPC_CHANNELS } from '../../src/shared/constants/channels'

vi.mock('../../electron/ipc/trustedSender', async () => {
  const { createTrustedSenderDouble } = await import('../ipc/trustedSenderDouble')
  return { getShellWindowOwner: () => null, ipcMain: createTrustedSenderDouble() }
})

const ROOT = path.resolve('tmp', 'user-script-detail-callers')
const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
let db: Database.Database
let directory: string
let scriptsDirectory: string
let events: unknown[]
let off: () => void

beforeEach(() => {
  resetElectronMock()
  fs.mkdirSync(ROOT, { recursive: true })
  directory = fs.mkdtempSync(path.join(ROOT, 'case-'))
  assert.equal(path.dirname(fs.realpathSync.native(directory)), fs.realpathSync.native(ROOT))
  scriptsDirectory = path.join(directory, 'userscripts')
  fs.mkdirSync(scriptsDirectory)
  db = new Database(':memory:')
  db.exec(baseline)
  vi.spyOn(connection, 'getDb').mockReturnValue(db)
  vi.spyOn(app, 'getPath').mockReturnValue(directory)
  events = []
  off = subscribeDataChanges((event) => events.push(event))
})

afterEach(() => {
  off()
  vi.restoreAllMocks()
  db.close()
})

function seed(overrides: Record<string, unknown> = {}): void {
  const row = {
    id: 'script',
    name: 'Display',
    namespace: 'namespace',
    identity_name: 'Identity',
    match_urls_json: '[]',
    code: 'synthetic-inline',
    created_at: 0,
    updated_at: 1,
    auto_update_enabled: 0,
    ...overrides,
  }
  const keys = Object.keys(row)
  db.prepare(
    `INSERT INTO user_scripts (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
  ).run(...Object.values(row))
}

it('code view uses the stored equality ID and retains inline source without events', async () => {
  const input = 'high\ud800'
  seed({ id: input, code: 'synthetic source with \u0000 literal', match_urls_json: '@unparsed' })
  const stored = getScriptById(input)
  assert.ok(stored)
  expect(stored.id).not.toBe(input)
  registerScriptsIpc()
  expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.GET_CODE, input)).toEqual({
    status: 'ok',
    scriptId: stored.id,
    code: 'synthetic source with \u0000 literal',
  })
  expect(events).toEqual([])
})

it('missing/tombstoned code/editor/delete targets return existing absence results', async () => {
  seed({ deleted_at: 0 })
  const open = vi.spyOn(shell, 'openPath')
  const refresh = vi.fn()
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  for (const id of ['script', 'missing']) {
    expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.GET_CODE, id)).toEqual({
      status: 'not-found',
    })
    expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.OPEN_EDITOR, id)).toEqual({
      status: 'not-found',
    })
    expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.DELETE, id)).toBe(false)
  }
  expect(open).not.toHaveBeenCalled()
  expect(refresh).not.toHaveBeenCalled()
  expect(events).toEqual([])
  expect(db.prepare('SELECT COUNT(*) AS count FROM user_scripts').get()).toEqual({ count: 1 })
})

it('keeps managed-file code/editor behavior and rejects unmanaged paths', async () => {
  const managed = path.join(scriptsDirectory, 'synthetic.user.js')
  const outside = path.join(directory, 'outside.user.js')
  fs.writeFileSync(managed, 'synthetic-managed-source', { flag: 'wx' })
  fs.writeFileSync(outside, 'synthetic-outside-source', { flag: 'wx' })
  seed({ file_path: managed })
  seed({ id: 'outside', identity_name: 'Outside', file_path: outside })
  seed({
    id: 'unreadable',
    identity_name: 'Unreadable',
    file_path: path.join(scriptsDirectory, 'missing.user.js'),
  })
  const open = vi.spyOn(shell, 'openPath').mockResolvedValue('')
  registerScriptsIpc()
  expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.GET_CODE, 'script')).toEqual({
    status: 'ok',
    scriptId: 'script',
    code: 'synthetic-managed-source',
  })
  expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.OPEN_EDITOR, 'script')).toEqual({
    status: 'ok',
  })
  expect(open).toHaveBeenCalledExactlyOnceWith(managed)
  expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.GET_CODE, 'outside')).toEqual({
    status: 'unmanaged',
  })
  expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.OPEN_EDITOR, 'outside')).toEqual({
    status: 'unmanaged',
  })
  expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.GET_CODE, 'unreadable')).toEqual({
    status: 'unreadable',
  })
  expect(events).toEqual([])
})

it('retains the explicit code-view cap and safe list summaries', async () => {
  const limitBytes = 4 * 1024 * 1024
  seed({ code: 'x'.repeat(limitBytes + 1), grant_json: '["GM_getValue"]' })
  registerScriptsIpc()
  expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.GET_CODE, 'script')).toEqual({
    status: 'too-large',
    limitBytes,
  })
  const list: unknown = await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.GET_ALL)
  assert.ok(Array.isArray(list))
  expect(list).toHaveLength(1)
  expect(list[0]).not.toHaveProperty('code')
  expect(list[0]).toHaveProperty('id', 'script')
  expect(events).toEqual([])
})

it('delete uses the stored string ID while retaining shared-file reference protection', async () => {
  const managed = path.join(scriptsDirectory, `${'a'.repeat(64)}.user.js`)
  fs.writeFileSync(managed, 'synthetic-shared-source', { flag: 'wx' })
  const input = 'high\ud800'
  seed({ id: input, file_path: managed })
  seed({ id: 'other', identity_name: 'Other', file_path: managed })
  const refresh = vi.fn()
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  expect(await ipcRenderer.invoke(IPC_CHANNELS.SCRIPTS.DELETE, input)).toBe(true)
  expect(getScriptById(input)).toBeNull()
  expect(fs.readFileSync(managed, 'utf8')).toBe('synthetic-shared-source')
  expect(getScriptById('other')).not.toBeNull()
  expect(refresh).toHaveBeenCalledTimes(1)
  expect(events).toHaveLength(1)
})

it('update-service point reads keep missing/deleted/disabled short circuits', async () => {
  seed({ auto_update_enabled: 0 })
  seed({ id: 'deleted', identity_name: 'Deleted', deleted_at: 0, auto_update_enabled: 1 })
  const fetch = vi.fn(async () => new Response(null, { status: 304 }))
  const checking = vi.fn()
  const state = vi.fn(() => null)
  const service = new UserScriptUpdateService({
    fetch,
    scriptsDirectory,
    dependencies: { getUpdateState: state, markChecking: checking },
  })
  expect(await service.checkScript('script')).toMatchObject({
    scriptId: 'script',
    name: 'Display',
    status: 'skipped',
  })
  for (const id of ['missing', 'deleted'])
    expect(await service.checkScript(id)).toEqual({
      scriptId: id,
      name: '',
      status: 'skipped',
      previousVersion: null,
      version: null,
    })
  expect(fetch).not.toHaveBeenCalled()
  expect(checking).not.toHaveBeenCalled()
  expect(state).not.toHaveBeenCalled()
  expect(events).toEqual([])
})

it('update-service forwards the stored equality ID into update state and results', async () => {
  const input = 'high\ud800'
  seed({
    id: input,
    auto_update_enabled: 1,
    version: '1.0.0',
    update_url: 'https://example.test/script.meta.js',
  })
  const stored = getScriptById(input)
  assert.ok(stored)
  const fetch = vi.fn(async () => new Response(null, { status: 304 }))
  const checking = vi.fn()
  const current = vi.fn()
  const state = vi.fn(() => null)
  const service = new UserScriptUpdateService({
    fetch,
    scriptsDirectory,
    clock: () => new Date(1234),
    dependencies: { getUpdateState: state, markChecking: checking, markCurrent: current },
  })
  expect(await service.checkScript(input)).toMatchObject({
    scriptId: stored.id,
    name: 'Display',
    status: 'current',
    version: '1.0.0',
  })
  expect(state).toHaveBeenCalledExactlyOnceWith(stored.id)
  expect(checking).toHaveBeenCalledExactlyOnceWith(stored.id)
  expect(current).toHaveBeenCalledWith(stored.id, expect.any(Object))
  expect(events).toEqual([])
})

it('caller errors preserve native failure identity without privileged follow-up actions', async () => {
  const error = { native: 'prepare failed' }
  vi.spyOn(db, 'prepare').mockImplementation(() => {
    throw error
  })
  const open = vi.spyOn(shell, 'openPath')
  const refresh = vi.fn()
  const fetch = vi.fn(async () => new Response(null, { status: 304 }))
  const service = new UserScriptUpdateService({ fetch, scriptsDirectory })
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  for (const channel of [
    IPC_CHANNELS.SCRIPTS.GET_CODE,
    IPC_CHANNELS.SCRIPTS.OPEN_EDITOR,
    IPC_CHANNELS.SCRIPTS.DELETE,
  ]) {
    await expect(ipcRenderer.invoke(channel, 'script')).rejects.toBe(error)
  }
  await expect(service.checkScript('script')).rejects.toBe(error)
  expect(open).not.toHaveBeenCalled()
  expect(refresh).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
  expect(events).toEqual([])
})

it('string-only script IPC inputs still reject null before any lookup', async () => {
  const prepare = vi.spyOn(db, 'prepare')
  registerScriptsIpc()
  for (const channel of [
    IPC_CHANNELS.SCRIPTS.GET_CODE,
    IPC_CHANNELS.SCRIPTS.OPEN_EDITOR,
    IPC_CHANNELS.SCRIPTS.DELETE,
  ]) {
    await expect(ipcRenderer.invoke(channel, null)).rejects.toThrow('Rejected IPC sender (payload)')
  }
  expect(prepare).not.toHaveBeenCalled()
})
