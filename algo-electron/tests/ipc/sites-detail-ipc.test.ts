import { ipcMain, ipcRenderer } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetElectronMock, exposedMainWorld } from '../electron/electronMock'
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

const draft = {
  id: 'custom',
  name: 'Custom',
  domains: ['example.test'],
  homeUrl: 'https://example.test',
  enabled: true,
}
const site = {
  ...draft,
  problemUrlPatterns: undefined,
  submitUrlPatterns: undefined,
  loginUrlPatterns: undefined,
  loginUsernameSelectors: undefined,
  loginPasswordSelectors: undefined,
  cookiePolicy: '',
  adapter: '',
  isBuiltin: false,
}

beforeEach(() => {
  resetElectronMock()
  vi.resetAllMocks()
})

describe('site detail IPC remains narrow and transparent', () => {
  it.each([null, { ...site, diagnosticExtra: 'output-not-parsed' }])(
    'forwards detail result case %# by identity without writes/events',
    async (value) => {
      vi.mocked(service.getSiteById).mockReturnValue(value)
      const changed = vi.fn()
      const refresh = vi.fn()
      const notify = vi.fn()
      const off = subscribeDataChanges(changed)
      registerSitesIpc({ refreshUserScriptRuntime: refresh, notifyProblemsUpdated: notify })
      try {
        expect(await ipcRenderer.invoke(IPC_CHANNELS.SITES.GET_BY_ID, 'requested')).toBe(value)
        expect(service.getSiteById).toHaveBeenCalledExactlyOnceWith('requested')
        expect(service.createSite).not.toHaveBeenCalled()
        expect(service.confirmImportSites).not.toHaveBeenCalled()
        expect(refresh).not.toHaveBeenCalled()
        expect(notify).not.toHaveBeenCalled()
        expect(changed).not.toHaveBeenCalled()
      } finally {
        off()
      }
    },
  )

  it.each([new SyntaxError('stored invalid JSON'), { code: 'native-sentinel' }, undefined])(
    'propagates exact detail rejection case %#',
    async (sentinel) => {
      vi.mocked(service.getSiteById).mockImplementation(() => {
        throw sentinel
      })
      registerSitesIpc()
      const result = await ipcRenderer.invoke(IPC_CHANNELS.SITES.GET_BY_ID, 'requested').then(
        (value: unknown) => ({ status: 'fulfilled' as const, value }),
        (reason: unknown) => ({ status: 'rejected' as const, reason }),
      )
      expect(result).toEqual({ status: 'rejected', reason: sentinel })
      if (result.status === 'rejected') expect(result.reason).toBe(sentinel)
    },
  )

  it.each(
    [null, undefined, '', 'x'.repeat(201), '\u{1f600}'.repeat(201), 7, {}, ['site']].map((id) => ({
      id,
    })),
  )('rejects invalid detail input case %# before service', async ({ id }) => {
    registerSitesIpc()
    await expect(ipcRenderer.invoke(IPC_CHANNELS.SITES.GET_BY_ID, id)).rejects.toThrow(
      'Rejected IPC sender (payload)',
    )
    expect(service.getSiteById).not.toHaveBeenCalled()
  })

  it.each(['site', ' ', '\0', '\ud800', '\u{1f600}'.repeat(200)])(
    'preserves accepted raw string case %#',
    async (id) => {
      vi.mocked(service.getSiteById).mockReturnValue(null)
      registerSitesIpc()
      expect(await ipcRenderer.invoke(IPC_CHANNELS.SITES.GET_BY_ID, id)).toBeNull()
      expect(service.getSiteById).toHaveBeenCalledExactlyOnceWith(id)
    },
  )

  it.each([
    { ...draft, isBuiltin: true },
    { ...draft, domains: [] },
    { ...draft, enabled: 1 },
    { ...draft, id: null },
    { ...draft, domains: Array.from({ length: 33 }, () => 'example.test') },
    { ...draft, loginPasswordSelectors: [''] },
    { ...draft, unknown: true },
  ])('retains strict create schema case %#', async (payload) => {
    registerSitesIpc()
    await expect(ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, payload)).rejects.toThrow(
      'Rejected IPC sender (payload)',
    )
    expect(service.createSite).not.toHaveBeenCalled()
  })

  it('forwards valid create and exact service result', async () => {
    vi.mocked(service.createSite).mockReturnValue('stored-id')
    const refresh = vi.fn()
    registerSitesIpc({ refreshUserScriptRuntime: refresh })
    expect(await ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, draft)).toBe('stored-id')
    expect(service.createSite).toHaveBeenCalledExactlyOnceWith(draft)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it.each([
    { sites: [draft], overwriteIds: [] },
    { sites: [{ ...site, unknown: true }], overwriteIds: [] },
    { sites: [site], overwriteIds: [null] },
    { sites: [site], overwriteIds: [], unknown: true },
    { sites: Array.from({ length: 51 }, () => site), overwriteIds: [] },
  ])('retains strict confirm schema case %#', async (payload) => {
    registerSitesIpc()
    await expect(ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, payload)).rejects.toThrow(
      'Rejected IPC sender (payload)',
    )
    expect(service.confirmImportSites).not.toHaveBeenCalled()
  })

  it('delegates schema-valid forged overwrite to the stored authorization guard', async () => {
    const forged = { ...draft, id: 'codeforces', domains: ['evil.test'], isBuiltin: false }
    const result = { imported: 0, overwritten: 0 }
    vi.mocked(service.confirmImportSites).mockReturnValue(result)
    registerSitesIpc()
    const response = await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, {
      sites: [forged],
      overwriteIds: ['codeforces'],
    })
    expect(response).toEqual({ success: true, data: result })
    expect(response.data).toBe(result)
    expect(service.confirmImportSites).toHaveBeenCalledExactlyOnceWith([forged], ['codeforces'])
    // Real stored-row authorization is exercised separately in the native suite, not by this mock.
  })

  it('retains confirm failure sanitization and does not refresh on service error', async () => {
    vi.mocked(service.confirmImportSites).mockImplementation(() => {
      throw new Error('private synthetic detail')
    })
    const refresh = vi.fn()
    const notify = vi.fn()
    registerSitesIpc({ refreshUserScriptRuntime: refresh, notifyProblemsUpdated: notify })
    expect(
      await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, {
        sites: [{ ...draft, isBuiltin: false }],
        overwriteIds: [],
      }),
    ).toEqual({ success: false, error: '导入站点配置失败', code: ERROR_CODES.IO })
    expect(refresh).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })

  it('does not register or expose sites:update', async () => {
    const handle = vi.spyOn(ipcMain, 'handle')
    try {
      registerSitesIpc()
      expect(handle.mock.calls.map(([channel]) => channel)).not.toContain('sites:update')
      await import('../../src/preload/index')
      const exposed = exposedMainWorld.get('api') as typeof window.api
      expect(Object.hasOwn(exposed.sites, 'update')).toBe(false)
    } finally {
      handle.mockRestore()
    }
  })
})
