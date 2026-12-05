import fs from 'node:fs'
import { dialog, ipcRenderer } from 'electron'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { resetElectronMock, exposedMainWorld } from '../electron/electronMock'
import { registerSitesIpc } from '../../electron/ipc/registerSitesIpc'
import * as service from '../../electron/db/repositories/siteRepository'
import { IPC_CHANNELS } from '../../src/shared/constants/channels'
import {
  siteConfigReadRecordSchema,
  siteConfigRecordSchema,
  siteImportConflictSchema,
} from '../../src/shared/types/sites'
import {
  confirmImportInput,
  createInput,
  deleteInput,
  getByIdInput,
  toggleInput,
} from '../../src/shared/types/ipc/sites'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'

vi.mock('../../electron/ipc/trustedSender', async () => {
  const { createTrustedSenderDouble } = await import('./trustedSenderDouble')
  return { ipcMain: createTrustedSenderDouble(), getShellWindowOwner: () => null }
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
  id: 'valid',
  name: 'Synthetic',
  domains: ['example.test'],
  homeUrl: 'https://example.test',
  enabled: true,
  isBuiltin: false,
}
const rows = [
  { ...site, id: null },
  { ...site, id: null },
  { ...site, id: '' },
  { ...site, id: 'null' },
]
beforeEach(() => {
  resetElectronMock()
  vi.resetAllMocks()
})
afterEach(() => vi.restoreAllMocks())

it('forwards the complete nullable list by identity without parsing, refresh, writes or events', async () => {
  const output = rows.map((row) => ({ ...row, diagnosticExtra: 'retained' }))
  vi.mocked(service.getAllSites).mockReturnValue(output)
  const refresh = vi.fn()
  const notify = vi.fn()
  const changed = vi.fn()
  const off = subscribeDataChanges(changed)
  registerSitesIpc({ refreshUserScriptRuntime: refresh, notifyProblemsUpdated: notify })
  try {
    expect(await ipcRenderer.invoke(IPC_CHANNELS.SITES.GET_ALL)).toBe(output)
    expect(service.getAllSites).toHaveBeenCalledExactlyOnceWith()
    expect(service.createSite).not.toHaveBeenCalled()
    expect(service.toggleSite).not.toHaveBeenCalled()
    expect(service.deleteSite).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
    expect(changed).not.toHaveBeenCalled()
    await import('../../src/preload/index')
    const api = exposedMainWorld.get('api') as typeof window.api
    expect(await api.sites.getAll()).toBe(output)
  } finally {
    off()
  }
})

it.each([new SyntaxError('stored JSON'), { code: 'native-sentinel' }, undefined])(
  'propagates exact list failure case %#',
  async (error) => {
    vi.mocked(service.getAllSites).mockImplementation(() => {
      throw error
    })
    registerSitesIpc()
    const rejected = vi.fn()
    await ipcRenderer.invoke(IPC_CHANNELS.SITES.GET_ALL).catch(rejected)
    expect(rejected).toHaveBeenCalledExactlyOnceWith(error)
  },
)

it('only the read schema admits nullable IDs; all string inputs and conflicts remain strict', async () => {
  for (const row of rows) expect(siteConfigReadRecordSchema.safeParse(row).success).toBe(true)
  const nullable = { ...site, id: null }
  expect(siteConfigRecordSchema.safeParse(nullable).success).toBe(false)
  expect(
    siteImportConflictSchema.safeParse({
      id: 'valid',
      name: 'Synthetic',
      existing: nullable,
      incoming: site,
    }).success,
  ).toBe(false)
  expect(getByIdInput[0].safeParse(null).success).toBe(false)
  expect(deleteInput[0].safeParse(null).success).toBe(false)
  expect(toggleInput[0].safeParse({ id: null, enabled: true }).success).toBe(false)
  const draft = {
    id: null,
    name: site.name,
    domains: site.domains,
    homeUrl: site.homeUrl,
    enabled: site.enabled,
  }
  expect(createInput[0].safeParse(draft).success).toBe(false)
  expect(confirmImportInput[0].safeParse({ sites: [nullable], overwriteIds: [] }).success).toBe(
    false,
  )
  registerSitesIpc()
  for (const [channel, input] of [
    [IPC_CHANNELS.SITES.GET_BY_ID, null],
    [IPC_CHANNELS.SITES.DELETE, null],
    [IPC_CHANNELS.SITES.TOGGLE, { id: null, enabled: true }],
    [IPC_CHANNELS.SITES.CREATE, draft],
    [IPC_CHANNELS.SITES.CONFIRM_IMPORT, { sites: [nullable], overwriteIds: [] }],
  ] as const)
    await expect(ipcRenderer.invoke(channel, input)).rejects.toThrow(
      'Rejected IPC sender (payload)',
    )
  expect(service.getSiteById).not.toHaveBeenCalled()
  expect(service.deleteSite).not.toHaveBeenCalled()
  expect(service.toggleSite).not.toHaveBeenCalled()
  expect(service.createSite).not.toHaveBeenCalled()
  expect(service.confirmImportSites).not.toHaveBeenCalled()
})

it('export writes every nullable row with the unchanged version and exact row count', async () => {
  const payload = { version: 2, exportedAt: 1234, sites: rows }
  vi.mocked(service.exportSitesConfig).mockReturnValue(payload)
  vi.spyOn(dialog, 'showSaveDialog').mockResolvedValue({
    canceled: false,
    filePath: 'synthetic-export.json',
  })
  const write = vi.spyOn(fs, 'writeFileSync').mockImplementation(() => {})
  registerSitesIpc()
  expect(await ipcRenderer.invoke(IPC_CHANNELS.SITES.EXPORT_CONFIG)).toEqual({
    success: true,
    data: { path: 'synthetic-export.json', count: 4 },
  })
  expect(write).toHaveBeenCalledExactlyOnceWith(
    'synthetic-export.json',
    JSON.stringify(payload, null, 2),
    'utf-8',
  )
})
