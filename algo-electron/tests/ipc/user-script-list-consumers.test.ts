import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { app, BrowserWindow, dialog, ipcRenderer } from 'electron'
import { resetElectronMock } from '../electron/electronMock'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  createScript,
  getAllScripts,
  getScriptById,
} from '../../electron/db/repositories/userScriptRepository'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { registerScriptsIpc } from '../../electron/ipc/registerScriptsIpc'
import { PendingUserScriptInstallRegistry } from '../../electron/downloads/userScriptNavigation'
import { UserScriptRemoteInstaller } from '../../electron/scripts/UserScriptRemoteInstaller'
import * as installerModule from '../../electron/scripts/UserScriptInstaller'
import {
  userScriptCodeViewSchema,
  userScriptInstallInstallResultSchema,
  userScriptInstallPreviewSchema,
  userScriptRecordSchema,
  userScriptUpdateResultSchema,
} from '../../src/shared/types/scripts'
import { source } from '../scripts/user-script-list-fixture'

vi.mock('../../electron/ipc/trustedSender', async () => {
  const { createTrustedSenderDouble } = await import('./trustedSenderDouble')
  return { getShellWindowOwner: () => null, ipcMain: createTrustedSenderDouble() }
})
let directory: string
beforeEach(() => {
  resetElectronMock()
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'script-list-ipc-'))
  initDbAtPath(path.join(directory, 'db.sqlite'))
  vi.spyOn(app, 'getPath').mockReturnValue(directory)
})
afterEach(() => {
  closeDb()
  vi.restoreAllMocks()
  assert.equal(path.dirname(path.resolve(directory)), path.resolve(os.tmpdir()))
  assert.ok(path.basename(directory).startsWith('script-list-ipc-'))
  fs.rmSync(directory, { recursive: true, force: true })
})
function seed(
  id: string | null,
  namespace: string | null = 'test.namespace',
  name = 'Helper',
  filePath: string | null = null,
) {
  const created = createScript({
    name,
    identity_name: name,
    namespace,
    description: null,
    version: '1.0.0',
    match_urls_json: '[]',
    code: 'original source',
    file_path: filePath,
    site_ids_json: '[]',
    enabled: true,
  })
  getDb().prepare('UPDATE user_scripts SET id=? WHERE id=?').run(id, created)
}
function localSource(code = source()) {
  const sourcePath = path.join(directory, 'source.user.js')
  fs.writeFileSync(sourcePath, code)
  vi.spyOn(dialog, 'showOpenDialog').mockResolvedValue({ canceled: false, filePaths: [sourcePath] })
  return sourcePath
}
function observeEvents() {
  const events: unknown[] = []
  return { events, off: subscribeDataChanges((event) => events.push(event)) }
}
function remote() {
  const sourceUrl = 'https://example.com/helper.user.js'
  const registry = new PendingUserScriptInstallRegistry({ idFactory: () => 'list-install' })
  const route = registry.register(sourceUrl)
  assert.ok(route)
  const fetch = vi.fn(async () => new Response(source()))
  const installer = new UserScriptRemoteInstaller({ fetch })
  const refresh = vi.fn()
  registerScriptsIpc({
    getUserScriptInstallRegistry: () => registry,
    getUserScriptRemoteInstaller: () => installer,
    refreshUserScriptRuntime: refresh,
  })
  return { sourceUrl, registry, installer, refresh, fetch, installId: route.request.installId }
}
it('safe list summaries retain every null row/order and exact fields without source/path leakage', async () => {
  seed(null, 'first', 'First', path.join(directory, 'private.user.js'))
  seed('valid', 'second', 'Second')
  seed(null, 'third', 'Third')
  registerScriptsIpc()
  const raw: unknown = await ipcRenderer.invoke('scripts:getAll')
  const parsed = userScriptRecordSchema.array().parse(raw)
  expect(parsed.map((row) => row.id)).toEqual(getAllScripts().map((row) => row.id))
  expect(parsed).toHaveLength(3)
  assert.ok(Array.isArray(raw))
  for (const row of raw)
    expect(Object.keys(row)).toEqual(['id', 'name', 'enabled', 'site_ids_json', 'has_file'])
  expect(JSON.stringify(raw)).not.toContain('original source')
  expect(JSON.stringify(raw)).not.toContain(directory)
  expect(parsed.find((row) => row.name === 'First')?.has_file).toBe(true)
})
it.each([null, 'bad', 0, {}, undefined])(
  'keeps output and successful-ID shapes distinct: %s',
  (value) => {
    const summary = { id: value, name: 'Read', enabled: true, site_ids_json: '[]', has_file: false }
    expect(userScriptRecordSchema.safeParse(summary).success).toBe(
      value === null || typeof value === 'string',
    )
    expect(
      userScriptUpdateResultSchema.safeParse({
        scriptId: value,
        name: 'Read',
        status: 'skipped',
        previousVersion: '1',
        version: '1',
      }).success,
    ).toBe(value === null || typeof value === 'string')
    expect(
      userScriptCodeViewSchema.safeParse({ status: 'ok', scriptId: value, code: '' }).success,
    ).toBe(typeof value === 'string')
    if (value !== undefined)
      expect(
        userScriptInstallInstallResultSchema.safeParse({ status: 'installed', scriptId: value })
          .success,
      ).toBe(typeof value === 'string')
  },
)
it.each([1, 2, -1, 99])(
  'null local dialog response%s cancels before resource/files/DB/event/runtime effects',
  async (response) => {
    seed(null)
    seed('legacy', null)
    const sourcePath = localSource(
      source('Helper', '2.0.0', ['// @require https://example.com/dependency.js']),
    )
    const parent = new BrowserWindow()
    const messageBox = vi
      .spyOn(dialog, 'showMessageBox')
      .mockResolvedValue({ response, checkboxChecked: false })
    const fetchResource = vi.fn(async () => new Response('dependency'))
    const refresh = vi.fn()
    const persist = vi.spyOn(installerModule, 'persistUserScriptInstall')
    registerScriptsIpc({
      getParentWindow: () => parent,
      fetchResource,
      refreshUserScriptRuntime: refresh,
    })
    const before = getAllScripts()
    const { events, off } = observeEvents()
    try {
      expect(await ipcRenderer.invoke('scripts:importFile')).toBeNull()
    } finally {
      off()
    }
    expect(messageBox.mock.calls[0]).toEqual([
      parent,
      {
        type: 'question',
        title: '导入用户脚本',
        message: '同身份脚本缺少 ID，无法更新；请另存为本地副本。',
        buttons: ['另存为本地副本', '取消'],
        defaultId: 1,
        cancelId: 1,
        noLink: true,
      },
    ])
    expect(fetchResource).not.toHaveBeenCalled()
    expect(persist).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(events).toEqual([])
    expect(getAllScripts()).toEqual(before)
    expect(fs.existsSync(path.join(directory, 'userscripts'))).toBe(false)
    expect(fs.existsSync(sourcePath)).toBe(true)
  },
)
it.each(['canonical', 'legacy'] as const)(
  'null %s local response0 copies without updating or claiming selected row',
  async (kind) => {
    seed(null, kind === 'canonical' ? 'test.namespace' : null)
    if (kind === 'canonical') seed('legacy', null)
    const sourcePath = localSource()
    vi.spyOn(dialog, 'showMessageBox').mockResolvedValue({ response: 0, checkboxChecked: false })
    const refresh = vi.fn()
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    const before = getAllScripts()
    const result: unknown = await ipcRenderer.invoke('scripts:importFile')
    assert.equal(typeof result, 'string')
    assert.ok(typeof result === 'string')
    const copied = getScriptById(result)
    expect(copied?.namespace).toMatch(/^local:/)
    expect(copied?.auto_update_enabled).toBe(false)
    expect(getAllScripts().filter((row) => row.id !== result)).toEqual(before)
    expect(fs.existsSync(sourcePath)).toBe(true)
    expect(refresh).toHaveBeenCalledTimes(1)
  },
)
it('remote blocked update retains preview/stage/registry and releases in-flight for a later copy', async () => {
  seed(null)
  seed('legacy', null)
  const { sourceUrl, registry, installer, refresh, fetch, installId } = remote()
  const preview = userScriptInstallPreviewSchema.parse(
    await ipcRenderer.invoke('scripts:getRemoteInstallPreview', installId),
  )
  expect(preview).toMatchObject({
    action: 'update',
    existingScriptId: null,
    installedVersion: '1.0.0',
    name: 'Helper',
  })
  expect(preview).not.toHaveProperty('code')
  expect(preview).not.toHaveProperty('file_path')
  const prepared = installer.getPrepared(installId, sourceUrl)
  assert.ok(prepared)
  const persist = vi.spyOn(installerModule, 'persistUserScriptInstall')
  const before = getAllScripts()
  const { events, off } = observeEvents()
  try {
    for (let attempt = 0; attempt < 2; attempt++)
      await expect(
        ipcRenderer.invoke('scripts:confirmRemoteInstall', { installId, action: 'install' }),
      ).rejects.toThrow('同身份脚本缺少 ID，无法更新；请另存为本地副本。')
  } finally {
    off()
  }
  expect(persist).not.toHaveBeenCalled()
  expect(events).toEqual([])
  expect(refresh).not.toHaveBeenCalled()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fs.existsSync(path.join(directory, 'userscripts'))).toBe(false)
  expect(registry.get(installId)).not.toBeNull()
  expect(installer.getPrepared(installId, sourceUrl)).toBe(prepared)
  expect(getAllScripts()).toEqual(before)
  const copied = userScriptInstallInstallResultSchema.parse(
    await ipcRenderer.invoke('scripts:confirmRemoteInstall', { installId, action: 'copy' }),
  )
  assert.ok(copied.status === 'installed' && copied.scriptId)
  expect(getScriptById(copied.scriptId)?.namespace).toMatch(/^local:/)
  expect(getScriptById(copied.scriptId)?.auto_update_enabled).toBe(false)
  expect(getAllScripts().filter((row) => row.id !== copied.scriptId)).toEqual(before)
  expect(registry.get(installId)).toBeNull()
  expect(installer.getPrepared(installId, sourceUrl)).toBeNull()
  expect(refresh).toHaveBeenCalledTimes(1)
})
it('remote blocked update still allows cancellation and does not enter install validators', async () => {
  seed(null)
  const { sourceUrl, registry, installer, installId } = remote()
  await ipcRenderer.invoke('scripts:getRemoteInstallPreview', installId)
  const prepared = installer.getPrepared(installId, sourceUrl)
  assert.ok(prepared)
  Object.defineProperty(prepared, 'finalUrl', {
    get() {
      throw new Error('validators were entered')
    },
  })
  await expect(
    ipcRenderer.invoke('scripts:confirmRemoteInstall', { installId, action: 'install' }),
  ).rejects.toThrow('同身份脚本缺少 ID')
  expect(
    await ipcRenderer.invoke('scripts:confirmRemoteInstall', { installId, action: 'cancel' }),
  ).toEqual({ status: 'cancelled' })
  expect(registry.get(installId)).toBeNull()
  expect(installer.getPrepared(installId, sourceUrl)).toBeNull()
})
it.each([true, false])(
  'remote fingerprint transition null-to-string=%s returns stale before null rejection',
  async (nullToString) => {
    seed(nullToString ? null : 'original')
    const { sourceUrl, registry, installer, refresh, installId } = remote()
    await ipcRenderer.invoke('scripts:getRemoteInstallPreview', installId)
    getDb()
      .prepare('UPDATE user_scripts SET id=?')
      .run(nullToString ? 'replacement' : null)
    const persist = vi.spyOn(installerModule, 'persistUserScriptInstall')
    expect(
      await ipcRenderer.invoke('scripts:confirmRemoteInstall', { installId, action: 'install' }),
    ).toEqual({ status: 'stale' })
    expect(persist).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(installer.getPrepared(installId, sourceUrl)).toBeNull()
    expect(registry.get(installId)).not.toBeNull()
    const preview = userScriptInstallPreviewSchema.parse(
      await ipcRenderer.invoke('scripts:getRemoteInstallPreview', installId),
    )
    expect(preview.existingScriptId).toBe(nullToString ? 'replacement' : null)
  },
)
it('remote create/null preview remains installable with a string successful result', async () => {
  const { installId, registry, refresh } = remote()
  const preview = userScriptInstallPreviewSchema.parse(
    await ipcRenderer.invoke('scripts:getRemoteInstallPreview', installId),
  )
  expect(preview).toMatchObject({ action: 'create', existingScriptId: null })
  const result = userScriptInstallInstallResultSchema.parse(
    await ipcRenderer.invoke('scripts:confirmRemoteInstall', { installId, action: 'install' }),
  )
  assert.ok(result.status === 'installed' && result.scriptId)
  expect(getScriptById(result.scriptId)?.name).toBe('Helper')
  expect(registry.get(installId)).toBeNull()
  expect(refresh).toHaveBeenCalledTimes(1)
})
it('deleting a valid row retains its managed file referenced by an active null survivor', async () => {
  localSource()
  registerScriptsIpc()
  const id: unknown = await ipcRenderer.invoke('scripts:importFile')
  assert.ok(typeof id === 'string')
  const imported = getScriptById(id)
  assert.ok(imported?.file_path)
  seed(null, 'survivor', 'Survivor', imported.file_path)
  expect(await ipcRenderer.invoke('scripts:delete', id)).toBe(true)
  expect(getScriptById(id)).toBeNull()
  expect(fs.existsSync(imported.file_path)).toBe(true)
  expect(getAllScripts()).toHaveLength(1)
  expect(getAllScripts()[0].id).toBeNull()
})
it.each(['scripts:delete', 'scripts:getCode', 'scripts:openEditor'])(
  'unchanged %s input rejects null before point/file work',
  async (channel) => {
    seed(null)
    registerScriptsIpc()
    await expect(ipcRenderer.invoke(channel, null)).rejects.toThrow()
    expect(getAllScripts()).toHaveLength(1)
  },
)
