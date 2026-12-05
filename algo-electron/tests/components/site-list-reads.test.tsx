// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from './renderWithDataRefresh'
import { DataRefreshProvider } from '../../src/context/DataRefreshContext'
import type { DataRefreshListener } from '../../src/context/data-refresh-context'
import type { CookieSafeSiteSummary } from '../../src/shared/types/cookies'
import type { CredentialSummary } from '../../src/shared/types/credentials'
import type { SiteConfigReadRecord } from '../../src/shared/types/sites'
import type { UserScriptRecord } from '../../src/shared/types/scripts'

const settingsApi = vi.hoisted(() => ({
  loadSites: vi.fn(),
  loadCredentialSummaries: vi.fn(),
  loadCookieSummaryForSite: vi.fn(),
  loadPrimaryCodeforcesAccount: vi.fn(),
  loadCodeforcesAccount: vi.fn(),
  renameCredential: vi.fn(),
  deleteSavedCredential: vi.fn(),
  openCredentialLoginPage: vi.fn(),
  syncCodeforcesRatingProfile: vi.fn(),
  toggleSiteEnabled: vi.fn(),
  deleteSiteConfig: vi.fn(),
  confirmImportSites: vi.fn(),
  createSiteFromDraft: vi.fn(),
  exportSitesConfig: vi.fn(),
  importSitesConfig: vi.fn(),
  loadSiteById: vi.fn(),
}))
const scriptsApi = vi.hoisted(() => ({
  loadUserScriptManagerData: vi.fn(),
  getUserScriptCode: vi.fn(),
  describeUserScriptCodeView: vi.fn(),
  saveUserScriptSites: vi.fn(),
  deleteUserScript: vi.fn(),
  checkUserScriptUpdates: vi.fn(),
  describeUserScriptOpenEditorResult: vi.fn(),
  importUserScriptFile: vi.fn(),
  openUserScriptEditor: vi.fn(),
  openUserScriptsFolder: vi.fn(),
  toggleUserScript: vi.fn(),
}))

vi.mock('../../src/features/settings/settingsApi', () => settingsApi)
vi.mock('../../src/features/scripts/scriptsApi', () => scriptsApi)

import { SiteManagementPanel } from '../../src/features/settings/SiteManagementPanel'
import { CredentialsPage } from '../../src/features/settings/CredentialsPage'
import { UserScriptEditor } from '../../src/features/scripts/UserScriptEditor'
import { UserScriptManager } from '../../src/features/scripts/UserScriptManager'

const managementReason = '站点 ID 缺失或无效，无法启用、禁用或删除。'
const cookieReason = '站点 ID 缺失或无效，无法查询登录 Cookie。'
const scriptReason = '站点 ID 缺失或为空，无法更改脚本绑定。'

function site(id: string | null, name: string): SiteConfigReadRecord {
  return {
    id,
    name,
    domains: ['example.test'],
    homeUrl: 'https://example.test',
    enabled: true,
    isBuiltin: false,
  }
}

const siteFixtures = [
  site(null, 'Anonymous A'),
  site(null, 'Anonymous B'),
  site('', 'Empty ID'),
  site('x'.repeat(201), 'Long ID'),
  site('\u{1f600}'.repeat(201), 'Long astral ID'),
  site('null', 'Literal null'),
  site(' ', 'Whitespace ID'),
  site('control\u0000id', 'Control ID'),
  site('\u{1f600}'.repeat(200), 'Astral boundary'),
  site('\ud800', 'Lone surrogate'),
]

const script: UserScriptRecord = {
  id: 'script-1',
  name: 'Site test script',
  site_ids_json: '[""]',
  enabled: true,
  has_file: false,
}

function row(name: string): HTMLElement {
  const element = screen.getByText(name).closest('.site-item, .scripts-site-item')
  if (!(element instanceof HTMLElement)) throw new Error(`Missing row ${name}`)
  return element
}

function credential(siteId: string, name: string): CredentialSummary {
  return {
    credentialId: `credential-${name}`,
    siteId,
    username: name,
    displayName: name,
    masked: '********',
    lastUsedAt: null,
    createdAt: 0,
    updatedAt: 0,
  }
}

function deferred<T>() {
  let resolvePromise: ((value: T) => void) | undefined
  const promise = new Promise<T>((fulfill) => {
    resolvePromise = fulfill
  })
  return {
    promise,
    resolve(value: T) {
      if (!resolvePromise) throw new Error('Deferred promise is not initialized')
      resolvePromise(value)
    },
  }
}

beforeEach(() => {
  Object.values(settingsApi).forEach((mock) => mock.mockReset())
  Object.values(scriptsApi).forEach((mock) => mock.mockReset())
  settingsApi.loadSites.mockResolvedValue(siteFixtures)
  settingsApi.loadCredentialSummaries.mockResolvedValue([])
  settingsApi.loadCookieSummaryForSite.mockImplementation(async (siteId: string) => ({
    site_id: siteId,
    has_cookies: true,
    domains: [],
  }))
  settingsApi.loadPrimaryCodeforcesAccount.mockResolvedValue(null)
  settingsApi.toggleSiteEnabled.mockResolvedValue(true)
  settingsApi.deleteSiteConfig.mockResolvedValue(true)
  settingsApi.openCredentialLoginPage.mockResolvedValue('login-tab')
  scriptsApi.loadUserScriptManagerData.mockResolvedValue({ scripts: [script], sites: siteFixtures })
  scriptsApi.getUserScriptCode.mockResolvedValue({
    status: 'ok',
    scriptId: script.id,
    code: '// site test',
  })
  scriptsApi.describeUserScriptCodeView.mockReturnValue(null)
  scriptsApi.saveUserScriptSites.mockResolvedValue(script.id)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('site management nullable read rows', () => {
  it('retains every row, explains disabled actions and never sends invalid IDs', async () => {
    const errors = vi.spyOn(console, 'error')
    render(<SiteManagementPanel />)
    await screen.findByText('Anonymous A')
    expect(document.querySelectorAll('.site-item')).toHaveLength(siteFixtures.length)
    for (const { name } of siteFixtures.slice(0, 5)) {
      const item = within(row(name))
      const explanation = item.getByText(managementReason)
      for (const button of item.getAllByRole<HTMLButtonElement>('button')) {
        expect(button.disabled).toBe(true)
        expect(button.getAttribute('aria-describedby')).toBe(explanation.id)
        fireEvent.click(button)
      }
    }
    expect(settingsApi.toggleSiteEnabled).not.toHaveBeenCalled()
    expect(settingsApi.deleteSiteConfig).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(errors).not.toHaveBeenCalled()
  })

  it.each(siteFixtures.slice(5))(
    'preserves exact valid ID actions for $name',
    async ({ id, name }) => {
      render(<SiteManagementPanel />)
      await screen.findByText(name)
      const item = within(row(name))
      expect(item.queryByText(managementReason)).toBeNull()
      fireEvent.click(item.getByRole('button', { name: '已启用' }))
      await waitFor(() => expect(settingsApi.toggleSiteEnabled).toHaveBeenCalledWith(id, false))
      fireEvent.click(item.getByRole('button', { name: '删除站点' }))
      expect(screen.getByRole('alertdialog').textContent).toContain(name)
      expect(settingsApi.deleteSiteConfig).not.toHaveBeenCalled()
      fireEvent.click(screen.getByTestId('confirm-ok'))
      await waitFor(() => expect(settingsApi.deleteSiteConfig).toHaveBeenCalledWith(id))
      await waitFor(() => expect(settingsApi.loadSites).toHaveBeenCalledTimes(3))
    },
  )

  it('rechecks the pending target at confirmation and preserves rows on a reordered refetch', async () => {
    const mutable = site('mutable', 'Mutable target')
    settingsApi.loadSites.mockResolvedValue([
      site(null, 'Anonymous A'),
      mutable,
      site('null', 'Literal null'),
    ])
    render(<SiteManagementPanel />)
    await screen.findByText('Mutable target')
    fireEvent.click(within(row('Mutable target')).getByRole('button', { name: '删除站点' }))
    mutable.id = null
    fireEvent.click(screen.getByTestId('confirm-ok'))
    expect(settingsApi.deleteSiteConfig).not.toHaveBeenCalled()

    settingsApi.loadSites.mockResolvedValue([
      site('null', 'Literal null refreshed'),
      site(null, 'Anonymous B'),
      site(null, 'Anonymous A'),
    ])
    fireEvent.click(within(row('Literal null')).getByRole('button', { name: '已启用' }))
    await screen.findByText('Literal null refreshed')
    expect(
      Array.from(document.querySelectorAll('.site-name'), (element) => element.textContent),
    ).toEqual(['Literal null refreshed', 'Anonymous B', 'Anonymous A'])
    expect(screen.queryByText('Mutable target')).toBeNull()
  })

  it('guards callbacks when an initially actionable row loses its ID before rerender', async () => {
    const mutable = site('mutable', 'Mutable target')
    settingsApi.loadSites.mockResolvedValue([mutable])
    render(<SiteManagementPanel />)
    await screen.findByText('Mutable target')
    mutable.id = null
    fireEvent.click(within(row('Mutable target')).getByRole('button', { name: '已启用' }))
    fireEvent.click(within(row('Mutable target')).getByRole('button', { name: '删除站点' }))
    expect(settingsApi.toggleSiteEnabled).not.toHaveBeenCalled()
    expect(settingsApi.deleteSiteConfig).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})

describe('credentials nullable site reads', () => {
  it('keeps one global masked fetch, strict credential association and URL-only login for invalid IDs', async () => {
    const errors = vi.spyOn(console, 'error')
    settingsApi.loadCredentialSummaries.mockResolvedValue([
      credential('null', 'Literal credential'),
      credential('', 'Empty credential'),
      credential('x'.repeat(201), 'Long credential'),
      credential(' ', 'Whitespace credential'),
    ])
    render(<CredentialsPage onClose={vi.fn()} />)
    await screen.findByText('Anonymous A')
    expect(settingsApi.loadCredentialSummaries.mock.calls).toEqual([[]])
    expect(settingsApi.loadCookieSummaryForSite.mock.calls).toEqual(
      siteFixtures.slice(5).map(({ id }) => [id]),
    )
    for (const { name } of siteFixtures.slice(0, 5)) {
      const item = within(row(name))
      expect(item.getByText(cookieReason)).not.toBeNull()
      expect(item.getByText(/登录 Cookie 状态不可用/)).not.toBeNull()
      expect(item.queryByText(/未检测到登录 Cookie/)).toBeNull()
      fireEvent.click(item.getByRole('button', { name: '打开登录页' }))
    }
    expect(settingsApi.openCredentialLoginPage.mock.calls).toEqual(
      Array.from({ length: 5 }, () => ['https://example.test']),
    )
    for (const name of ['Anonymous A', 'Anonymous B']) {
      expect(within(row(name)).getByText(/0 组凭据/)).not.toBeNull()
    }
    for (const name of ['Literal null', 'Empty ID', 'Long ID', 'Whitespace ID']) {
      expect(within(row(name)).getByText(/1 组凭据/)).not.toBeNull()
    }
    expect(errors).not.toHaveBeenCalled()
  })

  it('associates out-of-order cookie results with their rows and retains that association on refresh', async () => {
    const listeners = new Set<DataRefreshListener>()
    const subscribe = (listener: DataRefreshListener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    }
    const a = site('a', 'Site A')
    const b = site('b', 'Site B')
    const firstA = deferred<CookieSafeSiteSummary>()
    const firstB = deferred<CookieSafeSiteSummary>()
    settingsApi.loadSites.mockResolvedValue([
      site(null, 'Anonymous A'),
      a,
      site(null, 'Anonymous B'),
      b,
    ])
    settingsApi.loadCookieSummaryForSite.mockImplementation((id: string) =>
      id === 'a' ? firstA.promise : firstB.promise,
    )
    render(<CredentialsPage onClose={vi.fn()} />, {
      wrapper: ({ children }) => (
        <DataRefreshProvider subscribe={subscribe}>{children}</DataRefreshProvider>
      ),
    })
    await waitFor(() => expect(settingsApi.loadCookieSummaryForSite).toHaveBeenCalledTimes(2))
    await act(async () => {
      firstB.resolve({ site_id: 'b', has_cookies: false, domains: [] })
    })
    expect(screen.queryByText('Site B')).toBeNull()
    await act(async () => {
      firstA.resolve({ site_id: 'a', has_cookies: true, domains: [] })
    })
    expect(within(row('Site A')).getByText(/已检测到持久登录态/)).not.toBeNull()
    expect(within(row('Site B')).getByText(/未检测到登录 Cookie/)).not.toBeNull()

    settingsApi.loadSites.mockResolvedValue([
      b,
      site(null, 'Anonymous B refreshed'),
      a,
      site(null, 'Anonymous A refreshed'),
    ])
    settingsApi.loadCookieSummaryForSite.mockImplementation(async (id: string) => ({
      site_id: id,
      has_cookies: id === 'b',
      domains: [],
    }))
    act(() => {
      for (const listener of listeners) listener({ tables: ['sites'] })
    })
    await screen.findByText('Anonymous B refreshed')
    expect(within(row('Site A')).getByText(/未检测到登录 Cookie/)).not.toBeNull()
    expect(within(row('Site B')).getByText(/已检测到持久登录态/)).not.toBeNull()
    expect(within(row('Anonymous A refreshed')).getByText(cookieReason)).not.toBeNull()
    expect(within(row('Anonymous B refreshed')).getByText(cookieReason)).not.toBeNull()
    expect(settingsApi.loadCredentialSummaries.mock.calls).toEqual([[], []])
    expect(settingsApi.loadCookieSummaryForSite.mock.calls).toEqual([['a'], ['b'], ['b'], ['a']])
  })
})

describe('script editor nullable site reads', () => {
  it('keeps empty selected IDs checked but disabled, and permits every nonempty string', () => {
    const errors = vi.spyOn(console, 'error')
    const onToggleSite = vi.fn()
    const props = {
      script,
      sites: siteFixtures,
      editName: script.name,
      selectedSiteIds: ['', 'null'],
      code: '// test',
      codeNotice: '',
      codeLoading: false,
      errorMsg: '',
      onEditNameChange: vi.fn(),
      onToggleSite,
      onCancel: vi.fn(),
      onSave: vi.fn(),
      onOpenFolder: vi.fn(),
      onOpenEditor: vi.fn(),
    }
    const view = render(<UserScriptEditor {...props} />)
    expect(document.querySelectorAll('.scripts-site-item')).toHaveLength(siteFixtures.length)
    for (const { name, id } of siteFixtures) {
      const item = within(row(name))
      const checkbox = item.getByRole<HTMLInputElement>('checkbox')
      const disabled = id === null || id === ''
      expect(checkbox.disabled).toBe(disabled)
      expect(checkbox.checked).toBe(id === '' || id === 'null')
      if (disabled) {
        expect(checkbox.getAttribute('aria-describedby')).toBe(item.getByText(scriptReason).id)
      }
      fireEvent.click(checkbox)
    }
    expect(onToggleSite.mock.calls).toEqual(siteFixtures.slice(3).map(({ id }) => [id]))
    view.rerender(<UserScriptEditor {...props} sites={[...siteFixtures].reverse()} />)
    expect(document.querySelectorAll('.scripts-site-item')).toHaveLength(siteFixtures.length)
    expect(within(row('Empty ID')).getByRole<HTMLInputElement>('checkbox').checked).toBe(true)
    expect(within(row('Anonymous A')).getByRole<HTMLInputElement>('checkbox').checked).toBe(false)
    expect(errors).not.toHaveBeenCalled()
  })

  it('guards the binding callback if an initially selectable row loses its ID', () => {
    const mutable = site('mutable', 'Mutable binding')
    const onToggleSite = vi.fn()
    render(
      <UserScriptEditor
        script={script}
        sites={[mutable]}
        editName={script.name}
        selectedSiteIds={[]}
        code={null}
        codeNotice=""
        codeLoading={false}
        errorMsg=""
        onEditNameChange={vi.fn()}
        onToggleSite={onToggleSite}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onOpenFolder={vi.fn()}
        onOpenEditor={vi.fn()}
      />,
    )
    mutable.id = null
    fireEvent.click(screen.getByRole('checkbox'))
    mutable.id = ''
    fireEvent.click(screen.getByRole('checkbox'))
    expect(onToggleSite).not.toHaveBeenCalled()
  })

  it('preserves the string selection payload through the manager and save boundary', async () => {
    render(<UserScriptManager onClose={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: '配置' }))
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLTextAreaElement>('脚本源码（只读）').value).toBe(
        '// site test',
      ),
    )
    for (const name of ['Anonymous A', 'Empty ID', 'Long ID', 'Whitespace ID', 'Literal null']) {
      fireEvent.click(within(row(name)).getByRole('checkbox'))
    }
    expect(within(row('Empty ID')).getByRole<HTMLInputElement>('checkbox').checked).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '保存设置' }))
    await waitFor(() =>
      expect(scriptsApi.saveUserScriptSites).toHaveBeenCalledWith('script-1', script.name, [
        '',
        'x'.repeat(201),
        ' ',
        'null',
      ]),
    )
    await screen.findByRole('button', { name: '配置' })
  })
})
