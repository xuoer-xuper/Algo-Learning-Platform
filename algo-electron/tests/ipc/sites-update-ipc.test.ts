import { ipcMain, ipcRenderer } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { exposedMainWorld, resetElectronMock } from '../electron/electronMock'
import { registerSitesIpc } from '../../electron/ipc/registerSitesIpc'
import * as service from '../../electron/db/repositories/siteRepository'
import { IPC_CHANNELS } from '../../src/shared/constants/channels'
import { ERROR_CODES } from '../../src/shared/constants/errorCodes'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'

vi.mock('../../electron/ipc/trustedSender', async () => {
  const { createTrustedSenderDouble } = await import('./trustedSenderDouble')
  return { ipcMain: createTrustedSenderDouble() }
})
vi.mock('../../electron/db/repositories/siteRepository', () => ({
  getAllSites: vi.fn(),
  getSiteById: vi.fn(),
  createSite: vi.fn(),
  toggleSite: vi.fn(),
  deleteSite: vi.fn(),
  exportSitesConfig: vi.fn(),
  previewImportSites: vi.fn(),
  confirmImportSites: vi.fn(),
}))

const site = {
  id: 'site',
  name: 'Updated',
  domains: ['changed.test'],
  homeUrl: 'https://changed.test',
  enabled: false,
  isBuiltin: false,
}
const input = { sites: [site], overwriteIds: ['site'] }
const optional = [
  'problemUrlPatterns',
  'submitUrlPatterns',
  'loginUrlPatterns',
  'loginUsernameSelectors',
  'loginPasswordSelectors',
  'cookiePolicy',
  'adapter',
] as const

function expectNoOtherServices(): void {
  for (const method of [
    service.getAllSites,
    service.getSiteById,
    service.createSite,
    service.toggleSite,
    service.deleteSite,
    service.exportSitesConfig,
    service.previewImportSites,
  ])
    expect(method).not.toHaveBeenCalled()
}

beforeEach(() => {
  resetElectronMock()
  vi.resetAllMocks()
})

describe('actual confirm-import registration is the only exposed site overwrite path', () => {
  it.each([
    { imported: 0, overwritten: 0 },
    { imported: 1, overwritten: 2, diagnostic: 'unparsed' },
  ])(
    'forwards exact counts case %# then refreshes and notifies even for zero',
    async (returned) => {
      const trace: string[] = []
      vi.mocked(service.confirmImportSites).mockImplementation(() => {
        trace.push('import')
        return returned
      })
      const notify = vi.fn(() => trace.push('notify'))
      const changed = vi.fn(),
        off = subscribeDataChanges(changed)
      registerSitesIpc({
        refreshUserScriptRuntime: () => {
          trace.push('refresh')
        },
        notifyProblemsUpdated: notify,
      })
      try {
        const response = await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, input)
        expect(response).toEqual({ success: true, data: returned })
        expect(response.data).toBe(returned)
        expect(service.confirmImportSites).toHaveBeenCalledExactlyOnceWith(
          input.sites,
          input.overwriteIds,
        )
        expect(trace).toEqual(['import', 'refresh', 'notify'])
        expect(notify).toHaveBeenCalledTimes(1)
        expect(changed).not.toHaveBeenCalled()
        expectNoOtherServices()
      } finally {
        off()
      }
    },
  )

  it.each(['import', 'refresh', 'notify'])(
    'returns existing IO envelope on %s failure, retaining earlier simulated committed effects',
    async (failed) => {
      const trace: string[] = [],
        simulatedCommitted: string[] = []
      vi.mocked(service.confirmImportSites).mockImplementation(() => {
        trace.push('import')
        simulatedCommitted.push('earlier-write')
        if (failed === 'import') throw new Error('late overwrite failed')
        return { imported: 0, overwritten: 1 }
      })
      const refresh = vi.fn(() => {
        trace.push('refresh')
        if (failed === 'refresh') throw new Error('refresh failed')
      })
      const notify = vi.fn(() => {
        trace.push('notify')
        if (failed === 'notify') throw new Error('notify failed')
      })
      registerSitesIpc({ refreshUserScriptRuntime: refresh, notifyProblemsUpdated: notify })
      expect(await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, input)).toEqual({
        success: false,
        error: '\u5bfc\u5165\u7ad9\u70b9\u914d\u7f6e\u5931\u8d25',
        code: ERROR_CODES.IO,
      })
      expect(trace).toEqual(
        ['import', 'refresh', 'notify'].slice(
          0,
          ['import', 'refresh', 'notify'].indexOf(failed) + 1,
        ),
      )
      expect(simulatedCommitted).toEqual(['earlier-write'])
      expect(service.confirmImportSites).toHaveBeenCalledTimes(1)
      expectNoOtherServices()
      // This proves callback ordering only; actual partial commits are in the native suite.
    },
  )

  it.each([true, false])(
    'forwards schema-valid builtin claim %s without replacing stored authorization',
    async (isBuiltin) => {
      const forged = {
        ...site,
        id: 'builtin',
        isBuiltin,
        domains: ['untrusted.test'],
        loginUrlPatterns: ['*'],
      }
      vi.mocked(service.confirmImportSites).mockReturnValue({ imported: 0, overwritten: 0 })
      registerSitesIpc()
      expect(
        await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, {
          sites: [forged],
          overwriteIds: ['builtin'],
        }),
      ).toEqual({ success: true, data: { imported: 0, overwritten: 0 } })
      expect(service.confirmImportSites).toHaveBeenCalledExactlyOnceWith([forged], ['builtin'])
      expectNoOtherServices()
      // The real importer's separate stored-row guard is tested natively, not by this mock.
    },
  )

  it.each([' ', 'a\0b', '\ud800', '\u{1f600}'.repeat(200)])(
    'keeps raw overwrite ID case %#',
    async (id) => {
      registerSitesIpc()
      const sites = [{ ...site, id }],
        overwriteIds = [id, id]
      await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, { sites, overwriteIds })
      expect(service.confirmImportSites).toHaveBeenCalledExactlyOnceWith(sites, overwriteIds)
    },
  )

  it('retains explicit undefined optionals and empty optional arrays in complete import items', async () => {
    registerSitesIpc()
    const explicit = { ...site, ...Object.fromEntries(optional.map((key) => [key, undefined])) }
    await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, {
      sites: [explicit],
      overwriteIds: [],
    })
    const received = vi.mocked(service.confirmImportSites).mock.calls[0][0][0]
    for (const key of optional) {
      expect(Object.hasOwn(received, key)).toBe(true)
      expect(Reflect.get(received, key)).toBeUndefined()
    }
    const emptyArrays = {
      ...site,
      ...Object.fromEntries(optional.slice(0, 5).map((key) => [key, []])),
    }
    await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, {
      sites: [emptyArrays],
      overwriteIds: [],
    })
    expect(service.confirmImportSites).toHaveBeenLastCalledWith([emptyArrays], [])
  })

  it('accepts complete import code-point maxima and both 50-item limits', async () => {
    const maximum = {
      ...site,
      id: '\u{1f600}'.repeat(200),
      name: '\u{1f600}'.repeat(200),
      homeUrl: '\u{1f600}'.repeat(4096),
      domains: Array.from({ length: 32 }, () => '\u{1f600}'.repeat(253)),
      cookiePolicy: '\u{1f600}'.repeat(64),
      adapter: '\u{1f600}'.repeat(64),
      ...Object.fromEntries(
        optional
          .slice(0, 5)
          .map((key, index) => [
            key,
            Array.from({ length: index < 3 ? 64 : 32 }, () => '\u{1f600}'.repeat(512)),
          ]),
      ),
    }
    const sites = [maximum, ...Array.from({ length: 49 }, () => site)],
      overwriteIds = Array.from({ length: 50 }, () => maximum.id)
    registerSitesIpc()
    await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, { sites, overwriteIds })
    expect(service.confirmImportSites).toHaveBeenCalledExactlyOnceWith(sites, overwriteIds)
  })

  const invalid = [
    undefined,
    null,
    [],
    { ...input, extra: true },
    { sites: [site] },
    { sites: [], overwriteIds: null },
    { sites: Array.from({ length: 51 }, () => site), overwriteIds: [] },
    { sites: [], overwriteIds: Array.from({ length: 51 }, () => 'site') },
    ...[undefined, null, '', 7, '\u{1f600}'.repeat(201)].map((id) => ({
      sites: [],
      overwriteIds: [id],
    })),
    ...[undefined, null, 0, 'false'].map((isBuiltin) => ({
      ...input,
      sites: [{ ...site, isBuiltin }],
    })),
    ...[
      { extra: true },
      { name: undefined },
      { id: '\u{1f600}'.repeat(201) },
      { name: '\u{1f600}'.repeat(201) },
      { homeUrl: '\u{1f600}'.repeat(4097) },
      { domains: [] },
      { domains: Array.from({ length: 33 }, () => 'site') },
      { domains: ['\u{1f600}'.repeat(254)] },
      { enabled: 1 },
      { cookiePolicy: 'x'.repeat(65) },
      { adapter: '' },
      { problemUrlPatterns: Array.from({ length: 65 }, () => '*') },
      { submitUrlPatterns: ['x'.repeat(513)] },
      { loginUrlPatterns: [null] },
      { loginUsernameSelectors: Array.from({ length: 33 }, () => '#u') },
      { loginPasswordSelectors: ['\u{1f600}'.repeat(513)] },
    ].map((patch) => ({ ...input, sites: [{ ...site, ...patch }] })),
  ].map((payload) => ({ payload }))

  it.each(invalid)(
    'rejects malformed complete import case %# before service/refresh/notify',
    async ({ payload }) => {
      const refresh = vi.fn(),
        notify = vi.fn()
      registerSitesIpc({ refreshUserScriptRuntime: refresh, notifyProblemsUpdated: notify })
      await expect(ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, payload)).rejects.toThrow(
        'Rejected IPC sender (payload)',
      )
      expect(service.confirmImportSites).not.toHaveBeenCalled()
      expect(refresh).not.toHaveBeenCalled()
      expect(notify).not.toHaveBeenCalled()
      expectNoOtherServices()
    },
  )

  it('rejects positional extras and keeps sites:update absent from registration/preload', async () => {
    const handle = vi.spyOn(ipcMain, 'handle')
    try {
      registerSitesIpc()
      await expect(
        ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, input, true),
      ).rejects.toThrow('Rejected IPC sender (payload)')
      expect(service.confirmImportSites).not.toHaveBeenCalled()
      expect(handle.mock.calls.map(([channel]) => channel)).not.toContain('sites:update')
      await import('../../src/preload/index')
      const exposed = exposedMainWorld.get('api') as typeof window.api
      expect(Object.hasOwn(exposed.sites, 'update')).toBe(false)
    } finally {
      handle.mockRestore()
    }
  })
})
