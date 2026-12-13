import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  createScript,
  getAllScripts,
  getScriptById,
} from '../../electron/db/repositories/userScriptRepository'
import * as repository from '../../electron/db/repositories/userScriptRepository'
import * as childRepository from '../../electron/db/repositories/userScriptRuntimeRepository'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import {
  decideUserScriptImport,
  resolveUserScriptImportDecision,
  type ExistingUserScriptIdentity,
} from '../../electron/scripts/userScriptImport'
import { persistUserScriptInstall } from '../../electron/scripts/UserScriptInstaller'
import { source } from './user-script-list-fixture'

let directory: string
beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'script-list-import-'))
  initDbAtPath(path.join(directory, 'db.sqlite'))
})
afterEach(() => {
  closeDb()
  vi.restoreAllMocks()
  assert.equal(path.dirname(path.resolve(directory)), path.resolve(os.tmpdir()))
  assert.ok(path.basename(directory).startsWith('script-list-import-'))
  fs.rmSync(directory, { recursive: true, force: true })
})
function identity(
  id: string | null,
  namespace: string | null = 'test.namespace',
): ExistingUserScriptIdentity {
  return { id, namespace, identityName: 'Helper', version: '1.0.0', filePath: null }
}
it('canonical null wins over valid legacy and later duplicate canonical diagnostic entries', () => {
  const selected = identity(null)
  const resolved = resolveUserScriptImportDecision({
    code: source(),
    sourceFileName: 'helper.user.js',
    existingScripts: [identity('legacy', null), selected, identity('later')],
  })
  expect(resolved.decision.action).toBe('update')
  expect(resolved.decision.existing).toBe(selected)
  expect(resolved.claimLegacy).toBe(false)
  expect(resolved.decision.versionComparison).toBe('newer')
})
it('first legacy null stays selected when canonical is absent', () => {
  const selected = identity(null, null)
  const resolved = resolveUserScriptImportDecision({
    code: source(),
    sourceFileName: 'helper.user.js',
    existingScripts: [selected, identity('later', null)],
  })
  expect(resolved.decision.action).toBe('update')
  expect(resolved.decision.existing).toBe(selected)
  expect(resolved.claimLegacy).toBe(true)
})
it('copy rewrites namespace, disables auto-update and retains collision detection', () => {
  const localCopyId = '00000000-0000-4000-8000-000000000001'
  const copied = decideUserScriptImport({
    code: source(),
    sourceFileName: 'helper.user.js',
    existingScripts: [identity(null)],
    mode: 'copy',
    localCopyId,
  })
  expect(copied.action).toBe('create')
  expect(copied.existing).toBeUndefined()
  expect(copied.identity.namespace).toBe(`local:${localCopyId}`)
  expect(copied.autoUpdateEnabled).toBe(false)
  expect(() =>
    decideUserScriptImport({
      code: source(),
      sourceFileName: 'helper.user.js',
      existingScripts: [identity(null, `local:${localCopyId}`)],
      mode: 'copy',
      localCopyId,
    }),
  ).toThrow()
})
it.each([false, true])(
  'direct null update retains outer transaction and %s reused-file cleanup',
  async (reused) => {
    const decision = resolveUserScriptImportDecision({
      code: source(),
      sourceFileName: 'helper.user.js',
      existingScripts: [identity(null)],
    }).decision
    const scriptsDirectory = path.join(directory, 'userscripts')
    const sourcePath = path.join(directory, 'source.user.js')
    fs.writeFileSync(sourcePath, decision.code)
    if (reused) {
      fs.mkdirSync(scriptsDirectory)
      fs.writeFileSync(path.join(scriptsDirectory, decision.fileName), decision.code)
    }
    const update = vi.spyOn(repository, 'updateScript')
    const claim = vi.spyOn(repository, 'updateScriptWithLegacyClaim')
    const replace = vi.spyOn(childRepository, 'replaceUserScriptResources')
    const state = vi.spyOn(childRepository, 'upsertUserScriptUpdateState')
    const transaction = vi.spyOn(repository, 'runUserScriptTransaction')
    const events: unknown[] = []
    const off = subscribeDataChanges((event) => events.push(event))
    try {
      await expect(
        persistUserScriptInstall({
          decision,
          resources: [],
          scriptsDirectory,
          sourceFilePath: sourcePath,
          claimLegacy: reused,
        }),
      ).rejects.toThrow('同身份脚本缺少 ID，无法更新；请另存为本地副本。')
    } finally {
      off()
    }
    expect(transaction).toHaveBeenCalledTimes(1)
    expect(update).not.toHaveBeenCalled()
    expect(claim).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
    expect(state).not.toHaveBeenCalled()
    expect(events).toEqual([])
    expect(getAllScripts()).toEqual([])
    expect(getDb().inTransaction).toBe(false)
    expect(fs.readFileSync(sourcePath, 'utf8')).toBe(decision.code)
    expect(fs.readdirSync(scriptsDirectory)).toEqual(reused ? [decision.fileName] : [])
  },
)
it('content construction errors precede the null guard, with new-file cleanup retained', async () => {
  const decision = resolveUserScriptImportDecision({
    code: source(),
    sourceFileName: 'helper.user.js',
    existingScripts: [identity(null)],
  }).decision
  const failure = new Error('content metadata getter')
  Object.defineProperty(decision.metadata, 'description', {
    get() {
      throw failure
    },
  })
  const scriptsDirectory = path.join(directory, 'userscripts')
  await expect(
    persistUserScriptInstall({ decision, resources: [], scriptsDirectory }),
  ).rejects.toBe(failure)
  expect(fs.readdirSync(scriptsDirectory)).toEqual([])
})
it('file collision errors precede direct null rejection and preserve the preexisting destination', async () => {
  const decision = resolveUserScriptImportDecision({
    code: source(),
    sourceFileName: 'helper.user.js',
    existingScripts: [identity(null)],
  }).decision
  const scriptsDirectory = path.join(directory, 'userscripts')
  fs.mkdirSync(scriptsDirectory)
  fs.writeFileSync(path.join(scriptsDirectory, decision.fileName), 'collision')
  const transaction = vi.spyOn(repository, 'runUserScriptTransaction')
  await expect(
    persistUserScriptInstall({ decision, resources: [], scriptsDirectory }),
  ).rejects.toThrow(/content|collision/i)
  expect(transaction).not.toHaveBeenCalled()
  expect(fs.readFileSync(path.join(scriptsDirectory, decision.fileName), 'utf8')).toBe('collision')
  expect(fs.readdirSync(scriptsDirectory)).toEqual([decision.fileName])
})
it('ordinary failed string updates still reach the mutation and original failure/cleanup', async () => {
  const decision = resolveUserScriptImportDecision({
    code: source(),
    sourceFileName: 'helper.user.js',
    existingScripts: [identity('missing')],
  }).decision
  const update = vi.spyOn(repository, 'updateScript')
  const scriptsDirectory = path.join(directory, 'userscripts')
  await expect(
    persistUserScriptInstall({ decision, resources: [], scriptsDirectory }),
  ).rejects.toThrow('User script update failed')
  expect(update).toHaveBeenCalledWith('missing', expect.any(Object))
  expect(fs.readdirSync(scriptsDirectory)).toEqual([])
})
it('valid replacement retains an old managed file referenced by an active null survivor', async () => {
  const scriptsDirectory = path.join(directory, 'userscripts')
  const initial = decideUserScriptImport({
    code: source('Helper', '1.0.0'),
    sourceFileName: 'helper.user.js',
  })
  const id = await persistUserScriptInstall({ decision: initial, resources: [], scriptsDirectory })
  const original = getScriptById(id)
  assert.ok(original?.file_path)
  const survivorId = createScript({
    name: 'Survivor',
    namespace: 'other',
    identity_name: 'Survivor',
    description: null,
    version: '1',
    match_urls_json: '[]',
    code: 'survivor',
    enabled: true,
    file_path: original.file_path,
    site_ids_json: '[]',
  })
  getDb().prepare('UPDATE user_scripts SET id=NULL WHERE id=?').run(survivorId)
  const decision = resolveUserScriptImportDecision({
    code: source(),
    sourceFileName: 'helper.user.js',
    existingScripts: getAllScripts().map((row) => ({
      id: row.id,
      namespace: row.namespace,
      identityName: row.identity_name,
      version: row.version,
      filePath: row.file_path,
    })),
  }).decision
  expect(await persistUserScriptInstall({ decision, resources: [], scriptsDirectory })).toBe(id)
  expect(fs.readFileSync(original.file_path, 'utf8')).toBe(initial.code)
  expect(getScriptById(id)?.file_path).not.toBe(original.file_path)
  expect(getAllScripts().find((row) => row.id === null)?.file_path).toBe(original.file_path)
})
