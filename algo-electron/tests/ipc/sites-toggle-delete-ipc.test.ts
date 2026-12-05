import { ipcMain, ipcRenderer } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetElectronMock, exposedMainWorld } from '../electron/electronMock'
import { registerSitesIpc } from '../../electron/ipc/registerSitesIpc'
import * as service from '../../electron/db/repositories/siteRepository'
import { IPC_CHANNELS } from '../../src/shared/constants/channels'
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

const actions = ['toggle', 'delete'] as const
type Action = (typeof actions)[number]

function invoke(action: Action, id: unknown, enabled: unknown = false): Promise<unknown> {
  return action === 'toggle'
    ? ipcRenderer.invoke(IPC_CHANNELS.SITES.TOGGLE, { id, enabled })
    : ipcRenderer.invoke(IPC_CHANNELS.SITES.DELETE, id)
}

function mutation(action: Action) {
  return action === 'toggle' ? vi.mocked(service.toggleSite) : vi.mocked(service.deleteSite)
}

function expectOnlyMutation(action: Action): void {
  for (const unrelated of [
    service.getAllSites,
    service.getSiteById,
    service.createSite,
    service.exportSitesConfig,
    service.previewImportSites,
    service.confirmImportSites,
    action === 'toggle' ? service.deleteSite : service.toggleSite,
  ]) {
    expect(unrelated).not.toHaveBeenCalled()
  }
}

beforeEach(() => {
  resetElectronMock()
  vi.resetAllMocks()
})

describe.each(actions)('site %s IPC', (action) => {
  it.each([true, false])('forwards result %s and refreshes only after true', async (value) => {
    const trace: string[] = []
    mutation(action).mockImplementation(() => {
      trace.push('service')
      return value
    })
    const refresh = vi.fn(() => trace.push('refresh'))
    const notify = vi.fn()
    const changed = vi.fn()
    const off = subscribeDataChanges(changed)
    registerSitesIpc({ refreshUserScriptRuntime: refresh, notifyProblemsUpdated: notify })
    try {
      expect(await invoke(action, 'raw site', true)).toBe(value)
      expect(mutation(action).mock.calls).toEqual(
        action === 'toggle' ? [['raw site', true]] : [['raw site']],
      )
      expect(trace).toEqual(value ? ['service', 'refresh'] : ['service'])
      expect(refresh).toHaveBeenCalledTimes(value ? 1 : 0)
      expect(notify).not.toHaveBeenCalled()
      expect(changed).not.toHaveBeenCalled()
      expectOnlyMutation(action)
    } finally {
      off()
    }
  })

  it.each([new Error('native failure'), { code: 'sentinel' }, undefined])(
    'preserves service rejection case %# without refresh or extra effects',
    async (sentinel) => {
      mutation(action).mockImplementation(() => {
        throw sentinel
      })
      const refresh = vi.fn()
      const notify = vi.fn()
      const changed = vi.fn()
      const off = subscribeDataChanges(changed)
      registerSitesIpc({ refreshUserScriptRuntime: refresh, notifyProblemsUpdated: notify })
      try {
        // Identity is a local harness observation, not Electron serialization or sender proof.
        const result = await invoke(action, 'site').then(
          (value) => ({ ok: true as const, value }),
          (error: unknown) => ({ ok: false as const, error }),
        )
        expect(result.ok).toBe(false)
        if (!result.ok) expect(result.error).toBe(sentinel)
        expect(mutation(action)).toHaveBeenCalledTimes(1)
        expect(refresh).not.toHaveBeenCalled()
        expect(notify).not.toHaveBeenCalled()
        expect(changed).not.toHaveBeenCalled()
        expectOnlyMutation(action)
      } finally {
        off()
      }
    },
  )

  it.each(['site', ' ', ' a\0b ', '\ud800', 'x'.repeat(200), '\u{1f600}'.repeat(200)])(
    'preserves accepted raw ID case %# without trimming or normalization',
    async (id) => {
      mutation(action).mockReturnValue(false)
      registerSitesIpc()
      expect(await invoke(action, id, false)).toBe(false)
      expect(mutation(action).mock.calls).toEqual(action === 'toggle' ? [[id, false]] : [[id]])
      expectOnlyMutation(action)
    },
  )

  it.each(
    [undefined, null, '', 'x'.repeat(201), '\u{1f600}'.repeat(201), 1, false, {}, ['site']].map(
      (id) => ({ id }),
    ),
  )('rejects invalid ID case %# before service or refresh', async ({ id }) => {
    const refresh = vi.fn()
    const notify = vi.fn()
    registerSitesIpc({ refreshUserScriptRuntime: refresh, notifyProblemsUpdated: notify })
    await expect(invoke(action, id)).rejects.toThrow('Rejected IPC sender (payload)')
    expect(mutation(action)).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
    expectOnlyMutation(action)
  })

  it('rejects an extra positional argument', async () => {
    registerSitesIpc()
    const channel = action === 'toggle' ? IPC_CHANNELS.SITES.TOGGLE : IPC_CHANNELS.SITES.DELETE
    const payload = action === 'toggle' ? { id: 'site', enabled: true } : 'site'
    await expect(ipcRenderer.invoke(channel, payload, 'extra')).rejects.toThrow(
      'Rejected IPC sender (payload)',
    )
    expect(mutation(action)).not.toHaveBeenCalled()
    expectOnlyMutation(action)
  })
})

describe('strict toggle object and unchanged surface', () => {
  it.each(
    [
      undefined,
      null,
      'site',
      ['site', true],
      {},
      { id: 'site' },
      { enabled: true },
      { id: 'site', enabled: undefined },
      { id: 'site', enabled: null },
      { id: 'site', enabled: 0 },
      { id: 'site', enabled: 1 },
      { id: 'site', enabled: 'true' },
      { id: 'site', enabled: true, isBuiltin: false },
      { id: 'site', enabled: true, unknown: 'field' },
    ].map((payload) => ({ payload })),
  )('rejects malformed toggle case %# before any service', async ({ payload }) => {
    const refresh = vi.fn()
    registerSitesIpc({ refreshUserScriptRuntime: refresh })
    await expect(ipcRenderer.invoke(IPC_CHANNELS.SITES.TOGGLE, payload)).rejects.toThrow(
      'Rejected IPC sender (payload)',
    )
    expect(service.toggleSite).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expectOnlyMutation('toggle')
  })

  it('does not add sites:update to handlers or the exposed API', async () => {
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
