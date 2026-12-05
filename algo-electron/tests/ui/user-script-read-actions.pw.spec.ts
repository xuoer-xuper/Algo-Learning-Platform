import { _electron as electron, expect, test, type Locator, type Page } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { UserScriptInstallPreview, UserScriptRecord } from '../../src/shared/types/scripts'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outputDir = path.join(projectRoot, 'tmp', 'user-script-read-actions-ui')
const missingReason =
  '脚本 ID 缺失，当前不会执行或检查更新，也无法配置、启停或移除；可重新导入并另存为本地副本。'
const invalidReason = '脚本 ID 无效，无法配置、启停或移除。'
const blockedReason = '同身份脚本缺少 ID，无法更新；请另存为本地副本。'
const fixtures: UserScriptRecord[] = [
  { id: null, name: 'Anonymous A' },
  { id: null, name: 'Anonymous B' },
  { id: '', name: 'Empty ID' },
  { id: ' \t\n', name: 'Whitespace ID' },
  { id: 'x'.repeat(201), name: 'Long ID' },
  { id: '\u{1f600}'.repeat(201), name: 'Long astral ID' },
  { id: 'null', name: 'Literal null' },
  { id: '["anonymous-user-script",0]', name: 'Key-like ID' },
  { id: ' padded ', name: 'Padded ID' },
  { id: 'control\u0000id', name: 'Control ID' },
  { id: '\u{1f600}'.repeat(200), name: 'Astral boundary' },
  { id: '\ud800', name: 'Lone surrogate' },
].map((row, index) => ({
  ...row,
  enabled: index !== 1 && index !== 3,
  site_ids_json: '[]',
  has_file: true,
}))
const preview: UserScriptInstallPreview = {
  installId: 'remote-copy',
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
}

function namedRow(page: Page, name: string): Locator {
  return page
    .locator('.scripts-table tbody tr')
    .filter({ has: page.getByText(name, { exact: true }) })
}

async function clickDisabledControl(page: Page, control: Locator): Promise<void> {
  await expect(control).toBeDisabled()
  await control.scrollIntoViewIfNeeded()
  const bounds = await control.boundingBox()
  if (!bounds) throw new Error('Missing disabled control bounds')
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
}

async function expectReasonLayout(row: Locator): Promise<void> {
  const reason = row.locator('.scripts-action-reason')
  await reason.scrollIntoViewIfNeeded()
  await expect(reason).toBeVisible()
  expect(
    await reason.evaluate((element) => {
      const parent = element.closest('tr')
      if (!(element instanceof HTMLElement) || !parent) throw new Error('Missing script reason row')
      const text = element.getBoundingClientRect()
      const bounds = parent.getBoundingClientRect()
      const actions = parent.querySelector('.scripts-actions')?.getBoundingClientRect()
      return {
        withinRow:
          text.left >= bounds.left &&
          text.right <= bounds.right + 1 &&
          text.top >= bounds.top &&
          text.bottom <= bounds.bottom + 1,
        wrapped: element.scrollWidth <= element.clientWidth + 1,
        clearOfActions: Boolean(actions && text.right <= actions.left),
      }
    }),
  ).toEqual({ withinRow: true, wrapped: true, clearOfActions: true })
}

test.beforeAll(() => {
  const build = spawnSync(
    process.execPath,
    ['tests/ui/buildRendererScreenshotHarness.mjs', outputDir],
    { cwd: projectRoot, encoding: 'utf-8' },
  )
  expect(build.error).toBeUndefined()
  expect(build.status, `${build.stdout}\n${build.stderr}`).toBe(0)
})

for (const { name, width, height } of [
  { name: 'wide', width: 1280, height: 800 },
  { name: 'narrow', width: 800, height: 600 },
]) {
  test(`script reads keep every row and guard list/remote actions at ${name} size`, async () => {
    const app = await electron.launch({
      args: [path.join(projectRoot, 'tests', 'ui', 'electronScreenshotApp.mjs')],
      cwd: projectRoot,
      env: {
        ...process.env,
        ELECTRON_DISABLE_SECURITY_WARNINGS: 'true',
        ALP_SCREENSHOT_HARNESS_HTML: path.join(outputDir, 'rendererScreenshotHarness.html'),
        ALP_SCREENSHOT_WINDOW_WIDTH: String(width),
        ALP_SCREENSHOT_WINDOW_HEIGHT: String(height),
      },
    })
    try {
      const page = await app.firstWindow()
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      await expect(page.locator('.sidebar-item')).toHaveCount(3)

      // Real renderer/input proof. API fixtures do not replace repository or IPC-validation proofs.
      await page.evaluate(async (initial) => {
        let rows = initial
        const toggles: Array<Parameters<typeof window.api.scripts.toggle>[0]> = []
        const saves: Array<Parameters<typeof window.api.scripts.save>[0]> = []
        const codes: string[] = [],
          editors: string[] = [],
          deletes: string[] = []
        for (const key of [
          'scriptToggles',
          'scriptSaves',
          'scriptCodes',
          'scriptEditors',
          'scriptDeletes',
        ])
          document.body.dataset[key] = '[]'
        window.api.sites.getAll = async () => []
        window.api.scripts.getAll = async () => rows
        window.api.scripts.toggle = async (input) => {
          toggles.push(input)
          document.body.dataset.scriptToggles = JSON.stringify(toggles)
          rows = rows
            .map((row) => (row.id === input.id ? { ...row, enabled: input.enabled } : row))
            .reverse()
          return true
        }
        window.api.scripts.getCode = async (id) => {
          codes.push(id)
          document.body.dataset.scriptCodes = JSON.stringify(codes)
          return { status: 'ok', scriptId: id, code: '// script fixture source' }
        }
        window.api.scripts.openEditor = async (id) => {
          editors.push(id)
          document.body.dataset.scriptEditors = JSON.stringify(editors)
          return { status: 'ok' }
        }
        window.api.scripts.save = async (input) => {
          saves.push(input)
          document.body.dataset.scriptSaves = JSON.stringify(saves)
          rows = rows.map((row) => (row.id === input.id ? { ...row, name: input.data.name } : row))
          return input.id
        }
        window.api.scripts.delete = async (id) => {
          deletes.push(id)
          document.body.dataset.scriptDeletes = JSON.stringify(deletes)
          rows = rows.filter((row) => row.id !== id)
          return true
        }
        window.api.scripts.checkUpdates = async () => ({
          checked: 3,
          updated: 1,
          current: 1,
          skipped: 4,
          failed: 1,
          results: [],
        })
        await window.api.tab.openInternal({ type: 'scripts' })
      }, fixtures)
      const rows = page.locator('.scripts-table tbody tr')
      await expect(rows).toHaveCount(fixtures.length)
      await expect(page.locator('.scripts-name')).toHaveText(fixtures.map(({ name }) => name))
      for (const { name: scriptName, id, enabled } of fixtures.slice(0, 6)) {
        const item = namedRow(page, scriptName)
        const reason = id === null ? missingReason : invalidReason
        const checkbox = item.getByRole('checkbox')
        await expect(checkbox).toBeChecked({ checked: enabled })
        for (const control of [
          checkbox,
          item.getByRole('button', { name: '配置' }),
          item.getByRole('button', { name: '移除脚本' }),
        ]) {
          await expect(control).toHaveAccessibleDescription(reason)
          await clickDisabledControl(page, control)
        }
        await expectReasonLayout(item)
      }
      for (const attribute of ['data-script-toggles', 'data-script-codes', 'data-script-deletes'])
        await expect(page.locator('body')).toHaveAttribute(attribute, '[]')
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      await rows.first().scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(outputDir, `list-disabled-${name}.png`) })

      await page.getByRole('button', { name: '打开脚本目录' }).focus()
      await page.keyboard.press('Tab')
      const literalToggle = namedRow(page, 'Literal null').getByRole('checkbox')
      await expect(literalToggle).toBeFocused()
      await page.keyboard.press('Space')
      await expect(page.locator('body')).toHaveAttribute(
        'data-script-toggles',
        '[{"id":"null","enabled":false}]',
      )
      await expect(literalToggle).not.toBeChecked()
      await expect(rows.first().locator('.scripts-name')).toHaveText('Lone surrogate')
      await expect(rows).toHaveCount(fixtures.length)
      await expect(namedRow(page, 'Anonymous A').getByRole('checkbox')).toBeChecked()
      await expect(namedRow(page, 'Anonymous B').getByRole('checkbox')).not.toBeChecked()
      const expectedToggles = [{ id: 'null', enabled: false }]
      for (const { name: scriptName, id } of fixtures.slice(8)) {
        if (id === null) throw new Error('Expected string fixture')
        const control = namedRow(page, scriptName).getByRole('checkbox')
        await control.focus()
        await page.keyboard.press('Space')
        expectedToggles.push({ id, enabled: false })
        await expect(page.locator('body')).toHaveAttribute(
          'data-script-toggles',
          JSON.stringify(expectedToggles),
        )
      }
      await namedRow(page, 'Literal null').getByRole('button', { name: '配置' }).click()
      await expect(page.getByLabel('脚本源码（只读）')).toHaveValue('// script fixture source')
      await expect(page.locator('body')).toHaveAttribute('data-script-codes', '["null"]')
      await page.getByRole('button', { name: '系统编辑器' }).click()
      await expect(page.locator('body')).toHaveAttribute('data-script-editors', '["null"]')
      await page.getByLabel('脚本名称').fill('Renamed literal')
      await page.getByRole('button', { name: '保存设置' }).click()
      await expect(page.locator('body')).toHaveAttribute(
        'data-script-saves',
        JSON.stringify([{ id: 'null', data: { name: 'Renamed literal', site_ids_json: '[]' } }]),
      )
      const deletion = namedRow(page, 'Renamed literal').getByRole('button', { name: '移除脚本' })
      await deletion.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('alertdialog', { name: '删除脚本' })).toBeVisible()
      await expect(page.locator('body')).toHaveAttribute('data-script-deletes', '[]')
      await page.keyboard.press('Escape')
      await expect(deletion).toBeFocused()
      await page.keyboard.press('Enter')
      await page.getByTestId('confirm-ok').click()
      await expect(page.locator('body')).toHaveAttribute('data-script-deletes', '["null"]')
      await expect(rows).toHaveCount(fixtures.length - 1)
      for (const scriptName of ['Anonymous A', 'Anonymous B'])
        await expect(namedRow(page, scriptName)).toHaveCount(1)
      await page.getByRole('button', { name: '检查更新' }).click()
      await expect(page.getByRole('status')).toHaveText(
        '已检查 3 个脚本，更新 1 个，跳过 4 个，失败 1 个。',
      )

      await page.evaluate(async (basePreview) => {
        const confirmations: Array<Parameters<typeof window.api.scripts.confirmRemoteInstall>[0]> =
          []
        const cancellations: string[] = []
        document.body.dataset.scriptInstalls = '[]'
        document.body.dataset.scriptCancellations = '[]'
        window.api.scripts.getPendingInstall = async (installId) => ({
          installId,
          sourceUrl: basePreview.sourceUrl,
          sourceFileName: basePreview.sourceFileName,
          createdAt: 0,
        })
        window.api.scripts.getRemoteInstallPreview = async (installId) => ({
          ...basePreview,
          installId,
          action: installId === 'remote-create' ? 'create' : 'update',
        })
        window.api.scripts.confirmRemoteInstall = async (input) => {
          confirmations.push(input)
          document.body.dataset.scriptInstalls = JSON.stringify(confirmations)
          return { status: 'installed', scriptId: 'installed-copy' }
        }
        window.api.scripts.cancelRemoteInstall = async (installId) => {
          cancellations.push(installId)
          document.body.dataset.scriptCancellations = JSON.stringify(cancellations)
          return true
        }
        await window.api.tab.openInternal({ type: 'script-install', installId: 'remote-copy' })
      }, preview)
      const blocked = page.getByRole('button', { name: '确认更新' })
      await expect(blocked).toHaveAccessibleDescription(blockedReason)
      await clickDisabledControl(page, blocked)
      await expect(page.locator('body')).toHaveAttribute('data-script-installs', '[]')
      await expect(page.getByText('Remote script', { exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: '另存为本地副本' })).toBeEnabled()
      await expect(page.getByRole('button', { name: '取消并关闭' })).toBeEnabled()
      const reason = page.getByText(blockedReason, { exact: true })
      await reason.scrollIntoViewIfNeeded()
      expect(
        await reason.evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
      ).toBe(true)
      await page.screenshot({ path: path.join(outputDir, `remote-blocked-${name}.png`) })
      await page.getByRole('button', { name: '另存为本地副本' }).click()
      await expect(page.locator('body')).toHaveAttribute(
        'data-script-installs',
        '[{"installId":"remote-copy","action":"copy"}]',
      )
      await expect(page.locator('.script-install-page')).toHaveCount(0)
      await page.evaluate(async () => {
        await window.api.tab.openInternal({ type: 'script-install', installId: 'remote-cancel' })
      })
      await expect(page.getByText(blockedReason, { exact: true })).toBeVisible()
      await page.getByRole('button', { name: '取消并关闭' }).click()
      await expect(page.locator('body')).toHaveAttribute(
        'data-script-cancellations',
        '["remote-cancel"]',
      )
      await expect(page.locator('body')).toHaveAttribute(
        'data-script-installs',
        '[{"installId":"remote-copy","action":"copy"}]',
      )
      await expect(page.locator('.script-install-page')).toHaveCount(0)
      await page.evaluate(async () => {
        await window.api.tab.openInternal({ type: 'script-install', installId: 'remote-create' })
      })
      const create = page.getByRole('button', { name: '安装脚本', exact: true })
      await expect(create).toBeEnabled()
      await expect(page.getByText(blockedReason, { exact: true })).toHaveCount(0)
      await create.click()
      await expect(page.locator('body')).toHaveAttribute(
        'data-script-installs',
        '[{"installId":"remote-copy","action":"copy"},{"installId":"remote-create","action":"install"}]',
      )
      expect(errors).toEqual([])
    } finally {
      await app.close()
    }
  })
}
