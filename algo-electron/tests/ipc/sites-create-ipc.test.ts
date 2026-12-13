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

const draft = {
  id: 'custom',
  name: 'Synthetic',
  domains: ['example.test'],
  homeUrl: 'https://example.test',
  enabled: true,
}
const patternFields = ['problemUrlPatterns', 'submitUrlPatterns', 'loginUrlPatterns'] as const
const selectorFields = ['loginUsernameSelectors', 'loginPasswordSelectors'] as const
const shortFields = ['cookiePolicy', 'adapter'] as const
const optionalFields = [...patternFields, ...selectorFields, ...shortFields]
const boundedStrings = [
  ['id', 200],
  ['name', 200],
  ['homeUrl', 4096],
  ['cookiePolicy', 64],
  ['adapter', 64],
] as const
const boundedArrays = [
  ['domains', 32, 253],
  ...patternFields.map((key) => [key, 64, 512] as const),
  ...selectorFields.map((key) => [key, 32, 512] as const),
] as const

function expectUnrelatedUnused(): void {
  for (const method of [
    service.getAllSites,
    service.getSiteById,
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

describe('actual create registration preserves schema and forwarding', () => {
  it.each(['stored-id', '', false, 0, undefined, { diagnostic: 'unparsed' }])(
    'refreshes after every successful service return case %# without output parsing',
    async (returned) => {
      const trace: string[] = []
      // Proxy supplies diagnostic return values without widening the production signature.
      vi.mocked(service.createSite).mockImplementation(
        new Proxy(() => 'id', {
          apply() {
            trace.push('service')
            return returned
          },
        }),
      )
      const refresh = vi.fn(() => trace.push('refresh'))
      const notify = vi.fn()
      const changed = vi.fn()
      const off = subscribeDataChanges(changed)
      registerSitesIpc({ refreshUserScriptRuntime: refresh, notifyProblemsUpdated: notify })
      try {
        expect(await ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, draft)).toBe(returned)
        expect(service.createSite).toHaveBeenCalledExactlyOnceWith(draft)
        expect(trace).toEqual(['service', 'refresh'])
        expect(notify).not.toHaveBeenCalled()
        expect(changed).not.toHaveBeenCalled()
        expect(service.confirmImportSites).not.toHaveBeenCalled()
        expectUnrelatedUnused()
      } finally {
        off()
      }
    },
  )

  it.each([new Error('service failure'), { marker: 'native' }, undefined])(
    'forwards service rejection case %# and skips refresh',
    async (sentinel) => {
      vi.mocked(service.createSite).mockImplementation(() => {
        throw sentinel
      })
      const refresh = vi.fn()
      registerSitesIpc({ refreshUserScriptRuntime: refresh })
      const result = await ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, draft).then(
        (value: unknown) => ({ ok: true as const, value }),
        (error: unknown) => ({ ok: false as const, error }),
      )
      // Identity belongs to this local harness, not native transport or sender authentication.
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toBe(sentinel)
      expect(refresh).not.toHaveBeenCalled()
      expectUnrelatedUnused()
    },
  )

  it('propagates refresh failure after service success without retry or notify', async () => {
    const trace: string[] = []
    const sentinel = new Error('refresh failure')
    vi.mocked(service.createSite).mockImplementation(() => {
      trace.push('service')
      return 'stored'
    })
    const notify = vi.fn()
    registerSitesIpc({
      refreshUserScriptRuntime() {
        trace.push('refresh')
        throw sentinel
      },
      notifyProblemsUpdated: notify,
    })
    await expect(ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, draft)).rejects.toBe(sentinel)
    expect(trace).toEqual(['service', 'refresh'])
    expect(service.createSite).toHaveBeenCalledTimes(1)
    expect(notify).not.toHaveBeenCalled()
  })

  it.each([' ', 'x\0y', '\ud800', '\u{1f600}'.repeat(200)])(
    'keeps accepted raw ID case %#',
    async (id) => {
      vi.mocked(service.createSite).mockReturnValue(id)
      registerSitesIpc()
      expect(await ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, { ...draft, id })).toBe(id)
      expect(service.createSite).toHaveBeenCalledExactlyOnceWith({ ...draft, id })
    },
  )

  it('retains explicit undefined optional properties and accepts empty optional arrays', async () => {
    const input = { ...draft, ...Object.fromEntries(optionalFields.map((key) => [key, undefined])) }
    registerSitesIpc()
    await ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, input)
    const received = vi.mocked(service.createSite).mock.calls[0][0]
    for (const field of optionalFields) {
      expect(Object.hasOwn(received, field)).toBe(true)
      expect(Reflect.get(received, field)).toBeUndefined()
    }
    const empty = {
      ...draft,
      ...Object.fromEntries([...patternFields, ...selectorFields].map((key) => [key, []])),
    }
    await ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, empty)
    expect(service.createSite).toHaveBeenLastCalledWith(empty)
  })

  it('accepts all public code-point/count maxima together', async () => {
    const input = {
      ...draft,
      ...Object.fromEntries(boundedStrings.map(([key, max]) => [key, '\u{1f600}'.repeat(max)])),
      ...Object.fromEntries(
        boundedArrays.map(([key, count, max]) => [
          key,
          Array.from({ length: count }, () => '\u{1f600}'.repeat(max)),
        ]),
      ),
    }
    registerSitesIpc()
    await ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, input)
    expect(service.createSite).toHaveBeenCalledExactlyOnceWith(input)
  })

  const invalid = [
    undefined,
    null,
    [],
    'site',
    {},
    { ...draft, isBuiltin: false },
    { ...draft, extra: true },
    ...['id', 'name', 'domains', 'homeUrl', 'enabled'].map((key) => ({
      ...draft,
      [key]: undefined,
    })),
    ...[null, 0, 1, 'true', {}, []].map((enabled) => ({ ...draft, enabled })),
    ...boundedStrings.flatMap(([key, max]) =>
      ['', null, 7, '\u{1f600}'.repeat(max + 1)].map((value) => ({ ...draft, [key]: value })),
    ),
    { ...draft, domains: [] },
    ...boundedArrays.flatMap(([key, count, max]) =>
      [
        null,
        'item',
        [''],
        [null],
        [1],
        ['\u{1f600}'.repeat(max + 1)],
        Array.from({ length: count + 1 }, () => 'item'),
      ].map((value) => ({ ...draft, [key]: value })),
    ),
  ].map((payload) => ({ payload }))

  it.each(invalid)(
    'rejects malformed/over-bound create case %# before service',
    async ({ payload }) => {
      const refresh = vi.fn()
      registerSitesIpc({ refreshUserScriptRuntime: refresh })
      await expect(ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, payload)).rejects.toThrow(
        'Rejected IPC sender (payload)',
      )
      expect(service.createSite).not.toHaveBeenCalled()
      expect(refresh).not.toHaveBeenCalled()
      expectUnrelatedUnused()
    },
  )

  it('rejects a second create argument rather than ignoring it', async () => {
    registerSitesIpc()
    await expect(ipcRenderer.invoke(IPC_CHANNELS.SITES.CREATE, draft, true)).rejects.toThrow(
      'Rejected IPC sender (payload)',
    )
    expect(service.createSite).not.toHaveBeenCalled()
  })
})

describe('unchanged actual confirm-import registration', () => {
  const input = { sites: [{ ...draft, isBuiltin: false }], overwriteIds: ['custom'] }

  it('preserves result identity/extra keys then refreshes and notifies in order', async () => {
    const trace: string[] = []
    const returned = { imported: 0, overwritten: 0, diagnostic: 'unparsed' }
    vi.mocked(service.confirmImportSites).mockImplementation(() => {
      trace.push('service')
      return returned
    })
    const notify = vi.fn(() => trace.push('notify'))
    const changed = vi.fn()
    const off = subscribeDataChanges(changed)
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
      expect(trace).toEqual(['service', 'refresh', 'notify'])
      expect(notify).toHaveBeenCalledTimes(1)
      expect(changed).not.toHaveBeenCalled()
      expect(service.createSite).not.toHaveBeenCalled()
      expectUnrelatedUnused()
    } finally {
      off()
    }
  })

  it.each(['service', 'refresh', 'notify'])(
    'keeps failure envelope for %s and stops later effects',
    async (failed) => {
      const trace: string[] = []
      const step = (name: string) => {
        trace.push(name)
        if (name === failed) throw new Error('private detail')
      }
      vi.mocked(service.confirmImportSites).mockImplementation(() => {
        step('service')
        return { imported: 1, overwritten: 0 }
      })
      registerSitesIpc({
        refreshUserScriptRuntime: () => step('refresh'),
        notifyProblemsUpdated: () => step('notify'),
      })
      expect(await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, input)).toEqual({
        success: false,
        error: '\u5bfc\u5165\u7ad9\u70b9\u914d\u7f6e\u5931\u8d25',
        code: ERROR_CODES.IO,
      })
      expect(trace).toEqual(
        ['service', 'refresh', 'notify'].slice(
          0,
          ['service', 'refresh', 'notify'].indexOf(failed) + 1,
        ),
      )
    },
  )

  it.each([
    { sites: [draft], overwriteIds: [] },
    { ...input, extra: true },
    { sites: [{ ...draft, isBuiltin: 1 }], overwriteIds: [] },
    { sites: [{ ...draft, isBuiltin: false, extra: true }], overwriteIds: [] },
    { sites: Array.from({ length: 51 }, () => input.sites[0]), overwriteIds: [] },
    { sites: [], overwriteIds: Array.from({ length: 51 }, () => 'site') },
    { sites: [], overwriteIds: [null] },
    { sites: [], overwriteIds: ['x'.repeat(201)] },
  ])('rejects malformed confirm case %#', async (payload) => {
    registerSitesIpc()
    await expect(ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, payload)).rejects.toThrow(
      'Rejected IPC sender (payload)',
    )
    expect(service.confirmImportSites).not.toHaveBeenCalled()
  })

  it('accepts 50 complete sites and 50 raw bounded overwrite IDs', async () => {
    registerSitesIpc()
    const sites = Array.from({ length: 50 }, () => input.sites[0])
    const overwriteIds = Array.from({ length: 50 }, () => '\u{1f600}'.repeat(200))
    await ipcRenderer.invoke(IPC_CHANNELS.SITES.CONFIRM_IMPORT, { sites, overwriteIds })
    expect(service.confirmImportSites).toHaveBeenCalledExactlyOnceWith(sites, overwriteIds)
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
