// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from './renderWithDataRefresh'
import type {
  UserScriptCodeView,
  UserScriptInstallPreview,
  UserScriptRecord,
} from '../../src/shared/types/scripts'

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
const browserApi = vi.hoisted(() => ({
  getPendingUserScriptInstall: vi.fn(),
  getRemoteUserScriptInstallPreview: vi.fn(),
  cancelRemoteUserScriptInstall: vi.fn(),
  confirmRemoteUserScriptInstall: vi.fn(),
}))
const rendered = vi.hoisted(
  (): {
    list?: ComponentProps<typeof import('../../src/features/scripts/UserScriptList').UserScriptList>
    confirm?: ComponentProps<typeof import('../../src/components/ui').ConfirmDialog>
    buttons: Array<ComponentProps<typeof import('../../src/components/ui').Button>>
  } => ({ buttons: [] }),
)

vi.mock('../../src/features/scripts/scriptsApi', () => scriptsApi)
vi.mock('../../src/hooks/browserShellApi', () => browserApi)
// Preserve actual controls; only expose public callback props for independent guard tests.
vi.mock('../../src/features/scripts/UserScriptList', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/scripts/UserScriptList')>()
  return {
    ...actual,
    UserScriptList: (props: ComponentProps<typeof actual.UserScriptList>) => {
      rendered.list = props
      return <actual.UserScriptList {...props} />
    },
  }
})
vi.mock('../../src/components/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/components/ui')>()
  return {
    ...actual,
    Button: (props: ComponentProps<typeof actual.Button>) => {
      rendered.buttons.push(props)
      return <actual.Button {...props} />
    },
    ConfirmDialog: (props: ComponentProps<typeof actual.ConfirmDialog>) => {
      rendered.confirm = props
      return <actual.ConfirmDialog {...props} />
    },
  }
})

import { UserScriptList } from '../../src/features/scripts/UserScriptList'
import { UserScriptManager } from '../../src/features/scripts/UserScriptManager'
import { UserScriptInstallPage } from '../../src/features/scripts/UserScriptInstallPage'

const missingReason =
  '脚本 ID 缺失，当前不会执行或检查更新，也无法配置、启停或移除；可重新导入并另存为本地副本。'
const invalidReason = '脚本 ID 无效，无法配置、启停或移除。'
const blockedReason = '同身份脚本缺少 ID，无法更新；请另存为本地副本。'

function script(id: string | null, name: string, enabled = true): UserScriptRecord {
  return { id, name, enabled, site_ids_json: '[]', has_file: true }
}

function fixtures(): UserScriptRecord[] {
  return [
    script(null, 'Anonymous A'),
    script(null, 'Anonymous B', false),
    script('', 'Empty ID'),
    script(' \t\n', 'Whitespace ID', false),
    script('x'.repeat(201), 'Long ID'),
    script('\u{1f600}'.repeat(201), 'Long astral ID'),
    script('null', 'Literal null'),
    script('["anonymous-user-script",0]', 'Key-like ID'),
    script(' padded ', 'Padded ID'),
    script('control\u0000id', 'Control ID'),
    script('\u{1f600}'.repeat(200), 'Astral boundary'),
    script('\ud800', 'Lone surrogate'),
  ]
}

function row(name: string): HTMLElement {
  const element = screen.getByText(name, { exact: true }).closest('tr')
  if (!(element instanceof HTMLElement)) throw new Error(`Missing script row ${name}`)
  return element
}

function listCallbacks() {
  if (!rendered.list) throw new Error('Manager list has not rendered')
  return rendered.list
}

function preview(overrides: Partial<UserScriptInstallPreview> = {}): UserScriptInstallPreview {
  return {
    installId: 'remote',
    sourceUrl: 'https://example.test/script.user.js',
    finalUrl: 'https://example.test/script.user.js',
    sourceFileName: 'script.user.js',
    name: 'Remote script',
    namespace: 'example',
    version: '2',
    installedVersion: '1',
    description: null,
    updateURL: null,
    downloadURL: null,
    matches: ['https://example.test/*'],
    includes: [],
    excludes: [],
    excludeMatches: [],
    grants: [],
    connects: [],
    antifeatures: [],
    requires: 0,
    resources: [],
    action: 'update',
    existingScriptId: null,
    versionComparison: 'newer',
    ...overrides,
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
  Object.values(scriptsApi).forEach((mock) => mock.mockReset())
  Object.values(browserApi).forEach((mock) => mock.mockReset())
  rendered.list = undefined
  rendered.confirm = undefined
  rendered.buttons = []
  scriptsApi.loadUserScriptManagerData.mockResolvedValue({ scripts: fixtures(), sites: [] })
  scriptsApi.getUserScriptCode.mockImplementation(async (id: string) => ({
    status: 'ok',
    scriptId: id,
    code: `// ${id}`,
  }))
  scriptsApi.describeUserScriptCodeView.mockReturnValue(null)
  scriptsApi.describeUserScriptOpenEditorResult.mockReturnValue(null)
  scriptsApi.saveUserScriptSites.mockImplementation(async (id: string) => id)
  scriptsApi.toggleUserScript.mockResolvedValue(true)
  scriptsApi.deleteUserScript.mockResolvedValue(true)
  scriptsApi.openUserScriptEditor.mockResolvedValue({ status: 'ok' })
  scriptsApi.checkUserScriptUpdates.mockResolvedValue({
    checked: 3,
    updated: 1,
    current: 1,
    skipped: 4,
    failed: 1,
    results: [],
  })
  browserApi.getPendingUserScriptInstall.mockResolvedValue({
    installId: 'remote',
    sourceUrl: 'https://example.test/script.user.js',
    sourceFileName: 'script.user.js',
    createdAt: 0,
  })
  browserApi.getRemoteUserScriptInstallPreview.mockResolvedValue(preview())
  browserApi.confirmRemoteUserScriptInstall.mockResolvedValue({
    status: 'installed',
    scriptId: 'copied',
  })
  browserApi.cancelRemoteUserScriptInstall.mockResolvedValue(true)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('user script list read boundaries', () => {
  it('preserves ordered rows and enabled state, with linked reasons and no invalid control effects', async () => {
    const errors = vi.spyOn(console, 'error')
    render(<UserScriptManager onClose={vi.fn()} />)
    await screen.findByText('Anonymous A')
    expect(
      Array.from(document.querySelectorAll('.scripts-name'), (item) => item.textContent),
    ).toEqual(fixtures().map(({ name }) => name))
    for (const { name, id, enabled } of fixtures().slice(0, 6)) {
      const item = within(row(name))
      const reason = item.getByText(id === null ? missingReason : invalidReason)
      const checkbox = item.getByRole<HTMLInputElement>('checkbox')
      expect(checkbox.checked).toBe(enabled)
      expect(checkbox.disabled).toBe(true)
      expect(checkbox.getAttribute('aria-describedby')).toBe(reason.id)
      fireEvent.click(checkbox)
      for (const button of item.getAllByRole<HTMLButtonElement>('button')) {
        expect(button.disabled).toBe(true)
        expect(button.getAttribute('aria-describedby')).toBe(reason.id)
        fireEvent.click(button)
      }
    }
    for (const { name } of fixtures().slice(6)) {
      const item = within(row(name))
      expect(item.queryByText(missingReason)).toBeNull()
      expect(item.queryByText(invalidReason)).toBeNull()
      expect(item.getByRole<HTMLInputElement>('checkbox').disabled).toBe(false)
    }
    expect(scriptsApi.toggleUserScript).not.toHaveBeenCalled()
    expect(scriptsApi.getUserScriptCode).not.toHaveBeenCalled()
    expect(scriptsApi.deleteUserScript).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(errors).not.toHaveBeenCalled()
  })

  it.each(fixtures().slice(6))(
    'sends the unchanged string through all five actions for $name',
    async ({ id, name }) => {
      render(<UserScriptManager onClose={vi.fn()} />)
      await screen.findByText(name)
      fireEvent.click(within(row(name)).getByRole('checkbox'))
      await waitFor(() => expect(scriptsApi.toggleUserScript).toHaveBeenCalledWith(id, false))
      await waitFor(() => expect(scriptsApi.loadUserScriptManagerData).toHaveBeenCalledTimes(2))
      fireEvent.click(within(row(name)).getByRole('button', { name: '配置' }))
      await waitFor(() =>
        expect(screen.getByLabelText<HTMLTextAreaElement>('脚本源码（只读）').value).toBe(
          `// ${id}`,
        ),
      )
      expect(scriptsApi.getUserScriptCode).toHaveBeenCalledWith(id)
      fireEvent.click(screen.getByRole('button', { name: '系统编辑器' }))
      await waitFor(() => expect(scriptsApi.openUserScriptEditor).toHaveBeenCalledWith(id))
      fireEvent.change(screen.getByLabelText('脚本名称'), { target: { value: `${name} edited` } })
      fireEvent.click(screen.getByRole('button', { name: '保存设置' }))
      await waitFor(() =>
        expect(scriptsApi.saveUserScriptSites).toHaveBeenCalledWith(id, `${name} edited`, []),
      )
      await screen.findByText(name)
      fireEvent.click(within(row(name)).getByRole('button', { name: '移除脚本' }))
      expect(screen.getByRole('alertdialog')).not.toBeNull()
      expect(scriptsApi.deleteUserScript).not.toHaveBeenCalled()
      fireEvent.click(screen.getByTestId('confirm-ok'))
      await waitFor(() => expect(scriptsApi.deleteUserScript).toHaveBeenCalledWith(id))
      await waitFor(() => expect(scriptsApi.loadUserScriptManagerData).toHaveBeenCalledTimes(4))
    },
  )

  it('rechecks list callbacks when a once-actionable row loses its ID', () => {
    const mutable = script('mutable', 'Mutable row')
    const onEdit = vi.fn(),
      onToggle = vi.fn(),
      onDelete = vi.fn()
    render(
      <UserScriptList
        scripts={[mutable]}
        sites={[]}
        errorMsg=""
        updateMsg=""
        checkingUpdates={false}
        onEdit={onEdit}
        onToggle={onToggle}
        onDelete={onDelete}
        onImport={vi.fn()}
        onCheckUpdates={vi.fn()}
        onOpenFolder={vi.fn()}
      />,
    )
    for (const invalid of [null, '', ' ', 'x'.repeat(201)]) {
      mutable.id = invalid
      fireEvent.click(screen.getByRole('checkbox'))
      fireEvent.click(screen.getByRole('button', { name: '配置' }))
      fireEvent.click(screen.getByRole('button', { name: '移除脚本' }))
    }
    expect(onToggle).not.toHaveBeenCalled()
    expect(onEdit).not.toHaveBeenCalled()
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('guards manager callbacks independently and leaves the current editor/request untouched', async () => {
    const pending = deferred<UserScriptCodeView>()
    scriptsApi.getUserScriptCode.mockReturnValue(pending.promise)
    render(<UserScriptManager onClose={vi.fn()} />)
    await screen.findByText('Literal null')
    const callbacks = listCallbacks()
    act(() => callbacks.onEdit(script('valid', 'Current editor')))
    expect(screen.getByLabelText<HTMLInputElement>('脚本名称').value).toBe('Current editor')
    for (const invalid of fixtures().slice(0, 6)) {
      await act(async () => {
        callbacks.onEdit(invalid)
        // Reflect.apply simulates a forged boundary value without changing production input types.
        Reflect.apply(callbacks.onToggle, undefined, [invalid.id, false])
        Reflect.apply(callbacks.onDelete, undefined, [invalid.id])
      })
      expect(screen.getByLabelText<HTMLInputElement>('脚本名称').value).toBe('Current editor')
      expect(screen.getByText(invalid.id === null ? missingReason : invalidReason)).not.toBeNull()
      expect(screen.queryByRole('alertdialog')).toBeNull()
    }
    expect(scriptsApi.getUserScriptCode.mock.calls).toEqual([['valid']])
    expect(scriptsApi.toggleUserScript).not.toHaveBeenCalled()
    expect(scriptsApi.deleteUserScript).not.toHaveBeenCalled()
    await act(async () =>
      pending.resolve({ status: 'ok', scriptId: 'valid', code: '// still current' }),
    )
    expect(screen.getByLabelText<HTMLTextAreaElement>('脚本源码（只读）').value).toBe(
      '// still current',
    )
  })

  it('rechecks the editing ID for save/editor and ignores confirmation with no pending ID', async () => {
    const mutable = script('valid', 'Mutable editor')
    scriptsApi.loadUserScriptManagerData.mockResolvedValue({ scripts: [mutable], sites: [] })
    render(<UserScriptManager onClose={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: '配置' }))
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLTextAreaElement>('脚本源码（只读）').value).toBe('// valid'),
    )
    for (const invalid of [null, '', ' ', 'x'.repeat(201)]) {
      mutable.id = invalid
      fireEvent.click(screen.getByRole('button', { name: '保存设置' }))
      fireEvent.click(screen.getByRole('button', { name: '系统编辑器' }))
      expect(screen.getByText(invalid === null ? missingReason : invalidReason)).not.toBeNull()
    }
    act(() => rendered.confirm?.onConfirm())
    expect(scriptsApi.saveUserScriptSites).not.toHaveBeenCalled()
    expect(scriptsApi.openUserScriptEditor).not.toHaveBeenCalled()
    expect(scriptsApi.deleteUserScript).not.toHaveBeenCalled()
    expect(screen.getByLabelText<HTMLInputElement>('脚本名称').value).toBe('Mutable editor')
  })

  it('retains stale-code suppression and stable string row identity through a reordered refetch', async () => {
    const first = deferred<UserScriptCodeView>(),
      second = deferred<UserScriptCodeView>()
    scriptsApi.getUserScriptCode.mockImplementation((id: string) =>
      id === 'null' ? first.promise : second.promise,
    )
    render(<UserScriptManager onClose={vi.fn()} />)
    await screen.findByText('Literal null')
    fireEvent.click(within(row('Literal null')).getByRole('button', { name: '配置' }))
    fireEvent.click(screen.getByRole('button', { name: /^取消$/ }))
    fireEvent.click(within(row('Padded ID')).getByRole('button', { name: '配置' }))
    await act(async () => second.resolve({ status: 'ok', scriptId: ' padded ', code: '// latest' }))
    await act(async () => first.resolve({ status: 'ok', scriptId: 'null', code: '// stale' }))
    expect(screen.getByLabelText<HTMLTextAreaElement>('脚本源码（只读）').value).toBe('// latest')
    fireEvent.click(screen.getByRole('button', { name: /^取消$/ }))
    const literalRow = row('Literal null')
    const reordered = fixtures().reverse()
    scriptsApi.loadUserScriptManagerData.mockResolvedValue({ scripts: reordered, sites: [] })
    fireEvent.click(within(literalRow).getByRole('checkbox'))
    await waitFor(() =>
      expect(document.querySelector('.scripts-name')?.textContent).toBe('Lone surrogate'),
    )
    expect(row('Literal null')).toBe(literalRow)
    expect(
      Array.from(document.querySelectorAll('.scripts-name'), (item) => item.textContent),
    ).toEqual(reordered.map(({ name }) => name))
    expect(within(row('Anonymous A')).getByRole<HTMLInputElement>('checkbox').checked).toBe(true)
    expect(within(row('Anonymous B')).getByRole<HTMLInputElement>('checkbox').checked).toBe(false)
  })

  it('keeps global actions available and includes every status count in manual update feedback', async () => {
    render(<UserScriptManager onClose={vi.fn()} />)
    await screen.findByText('Anonymous A')
    fireEvent.click(screen.getByRole('button', { name: '导入本地脚本文件' }))
    fireEvent.click(screen.getByRole('button', { name: '打开脚本目录' }))
    fireEvent.click(screen.getByRole('button', { name: '检查更新' }))
    await screen.findByText('已检查 3 个脚本，更新 1 个，跳过 4 个，失败 1 个。')
    expect(scriptsApi.importUserScriptFile).toHaveBeenCalledTimes(1)
    expect(scriptsApi.openUserScriptsFolder).toHaveBeenCalledTimes(1)
    expect(scriptsApi.checkUserScriptUpdates).toHaveBeenCalledTimes(1)
  })
})

describe('remote user script nullable identity preview', () => {
  it('blocks update before busy or IPC effects, retaining metadata, copy and cancellation', async () => {
    const onClose = vi.fn()
    render(<UserScriptInstallPage installId="remote" onClose={onClose} />)
    const install = await screen.findByRole<HTMLButtonElement>('button', { name: '确认更新' })
    const reason = screen.getByText(blockedReason)
    expect(install.disabled).toBe(true)
    expect(install.getAttribute('aria-describedby')).toBe(reason.id)
    expect(screen.getByText('Remote script')).not.toBeNull()
    fireEvent.click(install)
    const callback = [...rendered.buttons]
      .reverse()
      .find((props) => props.children === '确认更新')?.onClick
    if (!callback) throw new Error('Missing install callback')
    await act(async () => {
      Reflect.apply(callback, undefined, [])
    })
    expect(browserApi.confirmRemoteUserScriptInstall).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '另存为本地副本' }).disabled).toBe(
      false,
    )
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '取消并关闭' }).disabled).toBe(
      false,
    )
    fireEvent.click(screen.getByRole('button', { name: '另存为本地副本' }))
    await waitFor(() =>
      expect(browserApi.confirmRemoteUserScriptInstall).toHaveBeenCalledWith('remote', 'copy'),
    )
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('allows cancel without installation or implicit copy for an unaddressable update', async () => {
    const onClose = vi.fn()
    render(<UserScriptInstallPage installId="remote" onClose={onClose} />)
    await screen.findByText(blockedReason)
    fireEvent.click(screen.getByRole('button', { name: '取消并关闭' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(browserApi.cancelRemoteUserScriptInstall.mock.calls).toEqual([['remote']])
    expect(browserApi.confirmRemoteUserScriptInstall).not.toHaveBeenCalled()
  })

  it.each([
    { action: 'create' as const, existingScriptId: null, label: '安装脚本' },
    { action: 'update' as const, existingScriptId: 'valid', label: '确认更新' },
  ])(
    'preserves normal $action install with $existingScriptId',
    async ({ action, existingScriptId, label }) => {
      browserApi.getRemoteUserScriptInstallPreview.mockResolvedValue(
        preview({ action, existingScriptId }),
      )
      const onClose = vi.fn()
      render(<UserScriptInstallPage installId="remote" onClose={onClose} />)
      const install = await screen.findByRole<HTMLButtonElement>('button', { name: label })
      expect(install.disabled).toBe(false)
      expect(screen.queryByText(blockedReason)).toBeNull()
      fireEvent.click(install)
      await waitFor(() =>
        expect(browserApi.confirmRemoteUserScriptInstall).toHaveBeenCalledWith('remote', 'install'),
      )
      expect(onClose).toHaveBeenCalledTimes(1)
    },
  )
})
