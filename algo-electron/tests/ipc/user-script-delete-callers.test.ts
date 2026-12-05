import assert from 'node:assert/strict'
import fs from 'node:fs'
import promises from 'node:fs/promises'
import path from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { app, ipcRenderer } from 'electron'
import { resetElectronMock } from '../electron/electronMock'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import * as repository from '../../electron/db/repositories/userScriptRepository'
import * as managedPaths from '../../electron/scripts/managedScriptPath'
import { registerScriptsIpc } from '../../electron/ipc/registerScriptsIpc'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { logger } from '../../electron/shared/logger'
import { insert } from '../db/user-script-list-fixture'

vi.mock('../../electron/ipc/trustedSender', async () => {
  const { createTrustedSenderDouble } = await import('./trustedSenderDouble')
  return { getShellWindowOwner: () => null, ipcMain: createTrustedSenderDouble() }
})

const root = path.resolve('tmp', 'user-script-delete-callers')
const artifact = 'fixture--0123456789ab--abcdef012345.user.js'
let directory: string
let scriptsDirectory: string
const subscriptions: Array<() => void> = []

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}

beforeEach(() => {
  resetElectronMock()
  noLinks(root)
  fs.mkdirSync(root, { recursive: true })
  directory = fs.mkdtempSync(path.join(root, 'case-'))
  noLinks(directory)
  assert.equal(path.dirname(fs.realpathSync.native(directory)), fs.realpathSync.native(root))
  scriptsDirectory = path.join(directory, 'userscripts')
  fs.mkdirSync(scriptsDirectory)
  vi.spyOn(app, 'getPath').mockReturnValue(directory)
  initDbAtPath(path.join(directory, 'db.sqlite'))
})

afterEach(() => {
  for (const off of subscriptions.splice(0)) off()
  closeDb()
  vi.restoreAllMocks()
  const target = path.resolve(directory)
  assert.equal(path.dirname(target), root)
  assert.ok(path.basename(target).startsWith('case-'))
  noLinks(target)
  assert.equal(path.dirname(fs.realpathSync.native(target)), fs.realpathSync.native(root))
  fs.rmSync(target, { recursive: true, force: true })
})

function seed(
  id: string | null = 'script',
  file = path.join(scriptsDirectory, artifact),
  identity = 'primary',
  deletedAt: number | null = null,
): string {
  insert(getDb(), { id, identity_name: identity, file_path: file, deleted_at: deletedAt })
  return file
}

function writeArtifact(name = artifact): string {
  const file = path.join(scriptsDirectory, name)
  fs.writeFileSync(file, 'synthetic managed source', { flag: 'wx' })
  return file
}

function watch(trace: string[] = []) {
  const events: unknown[] = []
  subscriptions.push(
    subscribeDataChanges((event) => {
      trace.push('event')
      events.push({
        ...event,
        parentCount: getDb()
          .prepare('SELECT COUNT(*) FROM user_scripts WHERE id=?')
          .pluck()
          .get('script'),
      })
    }),
  )
  return events
}

function deferred<T>() {
  let resolvePromise: ((value: T) => void) | undefined
  const promise = new Promise<T>((resolve) => {
    resolvePromise = resolve
  })
  return {
    promise,
    resolve(value: T) {
      assert.ok(resolvePromise)
      resolvePromise(value)
    },
  }
}

it('registered deletion keeps path → database/event → full references → unlink → refresh ordering', async () => {
  const file = writeArtifact()
  seed('script', file)
  const trace: string[] = []
  const events = watch(trace)
  const actualLookup = repository.getScriptById,
    actualDelete = repository.deleteScript
  const actualList = repository.getAllScripts,
    actualResolve = managedPaths.resolveManagedScriptPath
  const actualUnlink = promises.unlink
  vi.spyOn(repository, 'getScriptById').mockImplementation((id) => {
    trace.push('lookup')
    return actualLookup(id)
  })
  vi.spyOn(managedPaths, 'resolveManagedScriptPath').mockImplementation((stored, root) => {
    trace.push('path')
    return actualResolve(stored, root)
  })
  vi.spyOn(repository, 'deleteScript').mockImplementation((id) => {
    trace.push('delete')
    return actualDelete(id)
  })
  vi.spyOn(repository, 'getAllScripts').mockImplementation(() => {
    trace.push('references')
    return actualList()
  })
  vi.spyOn(promises, 'unlink').mockImplementation(async (target) => {
    trace.push('unlink')
    await actualUnlink(target)
  })
  registerScriptsIpc({
    refreshUserScriptRuntime: () => {
      trace.push('refresh')
    },
  })
  expect(await ipcRenderer.invoke('scripts:delete', 'script')).toBe(true)
  expect(trace).toEqual(['lookup', 'path', 'delete', 'event', 'references', 'unlink', 'refresh'])
  expect(events).toEqual([{ tables: ['scripts'], parentCount: 0 }])
  expect(fs.existsSync(file)).toBe(false)
})

it('registered deletion uses the stored Unicode identity rather than the caller representation', async () => {
  const file = writeArtifact('12345678-1234-4234-8234-123456789abc.js')
  const input = 'high\ud800'
  seed(input, file)
  const stored = repository.getScriptById(input)
  assert.ok(stored)
  expect(stored.id).not.toBe(input)
  const remove = vi.spyOn(repository, 'deleteScript')
  const refresh = vi.fn()
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  expect(await ipcRenderer.invoke('scripts:delete', input)).toBe(true)
  expect(remove.mock.calls).toEqual([[stored.id]])
  expect(repository.getScriptById(input)).toBeNull()
  expect(fs.existsSync(file)).toBe(false)
  expect(refresh).toHaveBeenCalledTimes(1)
})

it.each([null, 'survivor'])(
  'full active references preserve an eligible artifact for survivor ID %s',
  async (id) => {
    const file = writeArtifact()
    seed('script', file)
    seed(id, file, 'survivor')
    const fullList = vi.spyOn(repository, 'getAllScripts')
    const unlink = vi.spyOn(promises, 'unlink')
    const refresh = vi.fn()
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    expect(await ipcRenderer.invoke('scripts:delete', 'script')).toBe(true)
    expect(fullList).toHaveBeenCalledTimes(1)
    expect(fullList.mock.results[0].value).toEqual([
      expect.objectContaining({ id, file_path: file }),
    ])
    expect(unlink).not.toHaveBeenCalled()
    expect(fs.readFileSync(file, 'utf8')).toBe('synthetic managed source')
    expect(refresh).toHaveBeenCalledTimes(1)
  },
)

it('tombstoned references stay excluded from the active survivor check', async () => {
  const file = writeArtifact()
  seed('script', file)
  seed(null, file, 'tombstone-survivor', 0)
  const refresh = vi.fn()
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  expect(await ipcRenderer.invoke('scripts:delete', 'script')).toBe(true)
  expect(fs.existsSync(file)).toBe(false)
  expect(
    getDb().prepare('SELECT COUNT(*) FROM user_scripts WHERE deleted_at=0').pluck().get(),
  ).toBe(1)
  expect(refresh).toHaveBeenCalledTimes(1)
})

it('a wrong actionable-only reference list is detected by the null-survivor file assertion', async () => {
  const file = writeArtifact()
  seed('script', file)
  seed(null, file, 'anonymous-survivor')
  const actualList = repository.getAllScripts
  // Test-only negative control: demonstrate that filtering null references destroys this artifact.
  vi.spyOn(repository, 'getAllScripts').mockImplementation(() =>
    actualList().filter((row) => row.id !== null),
  )
  registerScriptsIpc()
  expect(await ipcRenderer.invoke('scripts:delete', 'script')).toBe(true)
  expect(actualList()).toEqual([expect.objectContaining({ id: null, file_path: file })])
  expect(fs.existsSync(file)).toBe(false)
})

it.each(['missing', 'tombstone'])(
  'active-only %s lookup returns false before path or mutation effects',
  async (target) => {
    const file = writeArtifact()
    if (target === 'tombstone') seed(target, file, 'tombstone', 0)
    const remove = vi.spyOn(repository, 'deleteScript'),
      paths = vi.spyOn(managedPaths, 'resolveManagedScriptPath')
    const list = vi.spyOn(repository, 'getAllScripts'),
      unlink = vi.spyOn(promises, 'unlink'),
      refresh = vi.fn()
    const events = watch()
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    expect(await ipcRenderer.invoke('scripts:delete', target)).toBe(false)
    for (const spy of [remove, paths, list, unlink, refresh]) expect(spy).not.toHaveBeenCalled()
    expect(events).toEqual([])
    expect(fs.existsSync(file)).toBe(true)
  },
)

it.each(['lookup', 'path', 'delete'] as const)(
  'preserves a %s failure before later cleanup/refresh',
  async (stage) => {
    const file = writeArtifact()
    seed('script', file)
    const error = new Error(`${stage} failure`)
    const remove = vi.spyOn(repository, 'deleteScript')
    if (stage === 'lookup')
      vi.spyOn(repository, 'getScriptById').mockImplementation(() => {
        throw error
      })
    else if (stage === 'path')
      vi.spyOn(managedPaths, 'resolveManagedScriptPath').mockImplementation(() => {
        throw error
      })
    else
      remove.mockImplementation(() => {
        throw error
      })
    const list = vi.spyOn(repository, 'getAllScripts'),
      unlink = vi.spyOn(promises, 'unlink'),
      refresh = vi.fn()
    const events = watch()
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    await expect(ipcRenderer.invoke('scripts:delete', 'script')).rejects.toBe(error)
    if (stage !== 'delete') expect(remove).not.toHaveBeenCalled()
    for (const spy of [list, unlink, refresh]) expect(spy).not.toHaveBeenCalled()
    expect(events).toEqual([])
    expect(fs.existsSync(file)).toBe(true)
    expect(getDb().prepare('SELECT COUNT(*) FROM user_scripts').pluck().get()).toBe(1)
  },
)

it.each(['IGNORE', 'ABORT'])(
  'native deletion %s result retains the file and skips later effects',
  async (mode) => {
    const file = writeArtifact()
    seed('script', file)
    getDb().exec(
      `CREATE TRIGGER proof_delete BEFORE DELETE ON user_scripts BEGIN SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'refused'"}); END`,
    )
    const list = vi.spyOn(repository, 'getAllScripts'),
      unlink = vi.spyOn(promises, 'unlink'),
      refresh = vi.fn()
    const events = watch()
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    const operation = ipcRenderer.invoke('scripts:delete', 'script')
    if (mode === 'IGNORE') expect(await operation).toBe(false)
    else await expect(operation).rejects.toThrow('refused')
    for (const spy of [list, unlink, refresh]) expect(spy).not.toHaveBeenCalled()
    expect(events).toEqual([])
    expect(fs.existsSync(file)).toBe(true)
  },
)

it.each(['list', 'reference-path'] as const)(
  'a %s failure propagates after committed deletion/event and before unlink/refresh',
  async (stage) => {
    const file = writeArtifact()
    seed('script', file)
    const error = new Error('reference read failed')
    if (stage === 'list')
      vi.spyOn(repository, 'getAllScripts').mockImplementation(() => {
        throw error
      })
    else {
      seed('survivor', file, 'survivor')
      const survivor = repository.getScriptById('survivor')
      assert.ok(survivor)
      Object.defineProperty(survivor, 'file_path', {
        get() {
          throw error
        },
      })
      vi.spyOn(repository, 'getAllScripts').mockReturnValue([survivor])
    }
    const unlink = vi.spyOn(promises, 'unlink'),
      refresh = vi.fn()
    const events = watch()
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    await expect(ipcRenderer.invoke('scripts:delete', 'script')).rejects.toBe(error)
    expect(events).toEqual([{ tables: ['scripts'], parentCount: 0 }])
    expect(repository.getScriptById('script')).toBeNull()
    expect(fs.existsSync(file)).toBe(true)
    expect(unlink).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
  },
)

it('pending unlink exposes committed deletion/event while delaying refresh and handler settlement', async () => {
  const file = writeArtifact()
  seed('script', file)
  const entered = deferred<void>(),
    release = deferred<void>()
  const actualUnlink = promises.unlink
  const unlink = vi.spyOn(promises, 'unlink').mockImplementation(async (target) => {
    entered.resolve()
    await release.promise
    await actualUnlink(target)
  })
  const events = watch(),
    refresh = vi.fn()
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  let settled = false
  const operation = ipcRenderer.invoke('scripts:delete', 'script').finally(() => {
    settled = true
  })
  try {
    await entered.promise
    expect(unlink).toHaveBeenCalledWith(file)
    expect(events).toEqual([{ tables: ['scripts'], parentCount: 0 }])
    expect(repository.getScriptById('script')).toBeNull()
    expect(fs.existsSync(file)).toBe(true)
    expect(refresh).not.toHaveBeenCalled()
    expect(settled).toBe(false)
  } finally {
    release.resolve()
  }
  expect(await operation).toBe(true)
  expect(fs.existsSync(file)).toBe(false)
  expect(refresh).toHaveBeenCalledTimes(1)
})

it.each(['ENOENT', 'EACCES'])(
  'unlink %s preserves existing warning and refresh behavior',
  async (code) => {
    const file = writeArtifact()
    seed('script', file)
    const error = Object.assign(new Error('synthetic unlink'), { code })
    vi.spyOn(promises, 'unlink').mockRejectedValue(error)
    const logs: Array<{ scope: unknown; data: unknown[] }> = []
    const hook: (typeof logger.hooks)[number] = (message) => {
      logs.push({ scope: message.scope, data: [...message.data] })
      return message
    }
    logger.hooks.push(hook)
    const refresh = vi.fn(),
      events = watch()
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    try {
      expect(await ipcRenderer.invoke('scripts:delete', 'script')).toBe(true)
    } finally {
      const index = logger.hooks.indexOf(hook)
      if (index >= 0) logger.hooks.splice(index, 1)
    }
    expect(events).toEqual([{ tables: ['scripts'], parentCount: 0 }])
    expect(refresh).toHaveBeenCalledTimes(1)
    const warnings = logs.filter(
      (entry) => entry.scope === 'userscript' && entry.data[0] === 'managed-file-delete-failed',
    )
    expect(warnings).toHaveLength(code === 'ENOENT' ? 0 : 1)
    expect(fs.existsSync(file)).toBe(true)
  },
)

it.each(['outside', 'nested', 'non-js', 'non-artifact'])(
  'deleting %s file references leaves the file and skips reference/unlink work',
  async (kind) => {
    const file =
      kind === 'outside'
        ? path.join(directory, artifact)
        : kind === 'nested'
          ? path.join(scriptsDirectory, 'nested', artifact)
          : path.join(scriptsDirectory, kind === 'non-js' ? 'source.txt' : 'custom.user.js')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, 'external original', { flag: 'wx' })
    seed('script', file)
    const list = vi.spyOn(repository, 'getAllScripts'),
      unlink = vi.spyOn(promises, 'unlink'),
      refresh = vi.fn()
    registerScriptsIpc({ refreshUserScriptRuntime: refresh })
    expect(await ipcRenderer.invoke('scripts:delete', 'script')).toBe(true)
    expect(list).not.toHaveBeenCalled()
    expect(unlink).not.toHaveBeenCalled()
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(fs.readFileSync(file, 'utf8')).toBe('external original')
  },
)

it('refresh failure remains observable after database and file deletion', async () => {
  const file = writeArtifact()
  seed('script', file)
  const error = new Error('refresh failure')
  const events = watch()
  registerScriptsIpc({
    refreshUserScriptRuntime: () => {
      throw error
    },
  })
  await expect(ipcRenderer.invoke('scripts:delete', 'script')).rejects.toBe(error)
  expect(events).toEqual([{ tables: ['scripts'], parentCount: 0 }])
  expect(fs.existsSync(file)).toBe(false)
  expect(repository.getScriptById('script')).toBeNull()
})

it.each([
  null,
  undefined,
  '',
  ' \t\n',
  'x'.repeat(201),
  '\u{1f600}'.repeat(201),
  0,
  {},
  ['script'],
])('rejects unchanged invalid input %j before handler effects', async (id) => {
  const file = writeArtifact()
  seed('script', file)
  const lookup = vi.spyOn(repository, 'getScriptById'),
    remove = vi.spyOn(repository, 'deleteScript')
  const unlink = vi.spyOn(promises, 'unlink'),
    refresh = vi.fn(),
    events = watch()
  registerScriptsIpc({ refreshUserScriptRuntime: refresh })
  await expect(ipcRenderer.invoke('scripts:delete', id)).rejects.toThrow(
    'Rejected IPC sender (payload)',
  )
  for (const spy of [lookup, remove, unlink, refresh]) expect(spy).not.toHaveBeenCalled()
  expect(events).toEqual([])
  expect(fs.existsSync(file)).toBe(true)
})

it.each([' padded ', 'control\u0000id', '\u{1f600}'.repeat(200)])(
  'retains exact accepted input %j through the registered boundary',
  async (id) => {
    const file = writeArtifact()
    seed(id, file)
    const lookup = vi.spyOn(repository, 'getScriptById'),
      remove = vi.spyOn(repository, 'deleteScript')
    registerScriptsIpc()
    expect(await ipcRenderer.invoke('scripts:delete', id)).toBe(true)
    expect(lookup.mock.calls).toEqual([[id]])
    expect(remove.mock.calls).toEqual([[id]])
    expect(fs.existsSync(file)).toBe(false)
  },
)
