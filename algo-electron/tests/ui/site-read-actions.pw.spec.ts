import { _electron as electron, expect, test, type Locator, type Page } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { SiteConfigReadRecord } from '../../src/shared/types/sites'
import type { UserScriptRecord } from '../../src/shared/types/scripts'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outputDir = path.join(projectRoot, 'tmp', 'site-read-actions-ui')
const managementReason = '站点 ID 缺失或无效，无法启用、禁用或删除。'
const cookieReason = '站点 ID 缺失或无效，无法查询登录 Cookie。'
const scriptReason = '站点 ID 缺失或为空，无法更改脚本绑定。'
const fixtures: SiteConfigReadRecord[] = [
  { id: null, name: 'Anonymous A' },
  { id: null, name: 'Anonymous B' },
  { id: '', name: 'Empty ID' },
  { id: 'x'.repeat(201), name: 'Long ID' },
  { id: '\u{1f600}'.repeat(201), name: 'Long astral ID' },
  { id: 'null', name: 'Literal null' },
  { id: ' ', name: 'Whitespace ID' },
  { id: 'control\u0000id', name: 'Control ID' },
  { id: '\u{1f600}'.repeat(200), name: 'Astral boundary' },
  { id: '\ud800', name: 'Lone surrogate' },
].map((row, index) => ({
  ...row,
  domains: [`site-${index}.example.test`],
  homeUrl: `https://site-${index}.example.test`,
  loginUrlPatterns: ['/login'],
  enabled: true,
  isBuiltin: false,
}))
const script = {
  id: 'site-read-script',
  name: 'Site binding fixture',
  site_ids_json: '[""]',
  enabled: true,
  has_file: false,
} satisfies UserScriptRecord

function namedRow(page: Page, rows: Locator, name: string): Locator {
  return rows.filter({ has: page.getByText(name, { exact: true }) })
}

async function clickDisabledControl(page: Page, control: Locator): Promise<void> {
  await expect(control).toBeDisabled()
  await control.scrollIntoViewIfNeeded()
  const bounds = await control.boundingBox()
  if (!bounds) throw new Error('Missing disabled control bounds')
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
}

async function expectReasonLayout(row: Locator, selector: string): Promise<void> {
  const reason = row.locator(selector)
  await reason.scrollIntoViewIfNeeded()
  await expect(reason).toBeVisible()
  expect(
    await reason.evaluate((element) => {
      const parent = element.closest('.site-item, .scripts-site-item')
      if (!(element instanceof HTMLElement) || !parent) throw new Error('Missing reason row')
      const text = element.getBoundingClientRect()
      const bounds = parent.getBoundingClientRect()
      const actions = parent.querySelector('.site-actions')?.getBoundingClientRect()
      return {
        withinRow:
          text.left >= bounds.left &&
          text.right <= bounds.right + 1 &&
          text.top >= bounds.top &&
          text.bottom <= bounds.bottom + 1,
        wrapped: element.scrollWidth <= element.clientWidth + 1,
        clearOfActions: !actions || text.right <= actions.left,
      }
    }),
  ).toEqual({ withinRow: true, wrapped: true, clearOfActions: true })
}

test.beforeAll(() => {
  const build = spawnSync(
    process.execPath,
    ['tests/ui/buildRendererScreenshotHarness.mjs', outputDir],
    {
      cwd: projectRoot,
      encoding: 'utf-8',
    },
  )
  expect(build.error).toBeUndefined()
  expect(build.status, `${build.stdout}\n${build.stderr}`).toBe(0)
})

for (const { name, width, height } of [
  { name: 'wide', width: 1280, height: 800 },
  { name: 'narrow', width: 800, height: 600 },
]) {
  test(`site read IDs retain row-specific actions in all three views at ${name} size`, async () => {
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

      // Real renderer/native input proof; these API fixtures are not repository or save-validation proof.
      await page.evaluate(async (rows) => {
        let sites = rows
        const toggles: Array<{ id: string; enabled: boolean }> = []
        const deletes: string[] = []
        document.body.dataset.siteToggles = '[]'
        document.body.dataset.siteDeletes = '[]'
        window.api.sites.getAll = async () => sites
        window.api.sites.toggle = async (input) => {
          toggles.push(input)
          document.body.dataset.siteToggles = JSON.stringify(toggles)
          sites = sites
            .map((site) => (site.id === input.id ? { ...site, enabled: input.enabled } : site))
            .reverse()
          return true
        }
        window.api.sites.delete = async (id) => {
          deletes.push(id)
          document.body.dataset.siteDeletes = JSON.stringify(deletes)
          sites = sites.filter((site) => site.id !== id)
          return true
        }
        await window.api.tab.openInternal({ type: 'settings' })
      }, fixtures)
      await page.locator('.settings-nav-item[data-section="sites"]').click()
      const managementRows = page.locator('.settings-content .site-item')
      await expect(managementRows).toHaveCount(fixtures.length)
      for (const { name: siteName } of fixtures.slice(0, 5)) {
        const item = namedRow(page, managementRows, siteName)
        await expect(item.getByText(managementReason)).toBeVisible()
        for (const control of [
          item.getByRole('button', { name: '已启用' }),
          item.getByRole('button', { name: '删除站点' }),
        ]) {
          await expect(control).toHaveAccessibleDescription(managementReason)
          await clickDisabledControl(page, control)
        }
        await expectReasonLayout(item, '.site-action-reason')
      }
      await expect(page.locator('body')).toHaveAttribute('data-site-toggles', '[]')
      await expect(page.locator('body')).toHaveAttribute('data-site-deletes', '[]')
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      await managementRows.first().scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(outputDir, `management-disabled-${name}.png`) })

      const literalRow = namedRow(page, managementRows, 'Literal null')
      const literalToggle = literalRow.getByRole('button', { name: '已启用' })
      await page.getByRole('button', { name: '添加站点', exact: true }).focus()
      await page.keyboard.press('Tab')
      await expect(literalToggle).toBeFocused()
      await page.keyboard.press('Space')
      await expect(page.locator('body')).toHaveAttribute(
        'data-site-toggles',
        '[{"id":"null","enabled":false}]',
      )
      await expect(literalRow.getByRole('button', { name: '已禁用' })).toBeVisible()
      await expect(managementRows.first().locator('.site-name')).toHaveText('Lone surrogate')
      await expect(managementRows).toHaveCount(fixtures.length)

      const deletion = literalRow.getByRole('button', { name: '删除站点' })
      await deletion.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('alertdialog', { name: '删除站点' })).toBeVisible()
      await expect(page.locator('body')).toHaveAttribute('data-site-deletes', '[]')
      await page.keyboard.press('Escape')
      await expect(deletion).toBeFocused()
      await page.keyboard.press('Space')
      await expect(page.getByRole('alertdialog', { name: '删除站点' })).toBeVisible()
      await page.getByTestId('confirm-ok').click()
      await expect(page.locator('body')).toHaveAttribute('data-site-deletes', '["null"]')
      await expect(managementRows).toHaveCount(fixtures.length - 1)
      for (const siteName of ['Anonymous A', 'Anonymous B']) {
        await expect(namedRow(page, managementRows, siteName)).toHaveCount(1)
      }
      const astralToggle = namedRow(page, managementRows, 'Astral boundary').getByRole('button', {
        name: '已启用',
      })
      await astralToggle.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('body')).toHaveAttribute(
        'data-site-toggles',
        JSON.stringify([
          { id: 'null', enabled: false },
          { id: '\u{1f600}'.repeat(200), enabled: false },
        ]),
      )

      await page.evaluate(async (rows) => {
        const cookies: string[] = []
        const credentialReads: string[] = []
        const loginUrls: string[] = []
        document.body.dataset.siteCookies = '[]'
        document.body.dataset.siteCredentials = '[]'
        document.body.dataset.siteLoginUrls = '[]'
        window.api.sites.getAll = async () => rows
        window.api.cookies.getSiteSummary = async (siteId) => {
          cookies.push(siteId)
          document.body.dataset.siteCookies = JSON.stringify(cookies)
          return { site_id: siteId, has_cookies: siteId === 'null', domains: [] }
        }
        window.api.credentials.list = async (siteId) => {
          credentialReads.push(siteId === undefined ? 'all' : siteId)
          document.body.dataset.siteCredentials = JSON.stringify(credentialReads)
          return [
            {
              credentialId: 'literal-credential',
              siteId: 'null',
              username: 'literal-user',
              displayName: 'Literal account',
              masked: '********',
              lastUsedAt: null,
              createdAt: 0,
              updatedAt: 0,
            },
          ]
        }
        window.api.tab.create = async (url) => {
          loginUrls.push(url ?? '')
          document.body.dataset.siteLoginUrls = JSON.stringify(loginUrls)
          return 'fixture-login-tab'
        }
        await window.api.tab.openInternal({ type: 'credentials' })
      }, fixtures)
      const credentialRows = page
        .locator('.credentials-page .site-list')
        .first()
        .locator('.site-item')
      await expect(credentialRows).toHaveCount(fixtures.length)
      await expect(page.locator('body')).toHaveAttribute('data-site-credentials', '["all"]')
      await expect(page.locator('body')).toHaveAttribute(
        'data-site-cookies',
        JSON.stringify(fixtures.slice(5).map(({ id }) => id)),
      )
      for (const { name: siteName } of fixtures.slice(0, 5)) {
        const item = namedRow(page, credentialRows, siteName)
        await expect(item.getByText(cookieReason)).toBeVisible()
        await expect(item).toContainText('登录 Cookie 状态不可用 · 0 组凭据')
        await expect(item).not.toContainText('未检测到登录 Cookie')
        await expectReasonLayout(item, '.site-action-reason')
        await expect(item.getByRole('button', { name: '打开登录页' })).toBeEnabled()
      }
      const anonymousLogin = namedRow(page, credentialRows, 'Anonymous A').getByRole('button', {
        name: '打开登录页',
      })
      await anonymousLogin.focus()
      await page.keyboard.press('Enter')
      await namedRow(page, credentialRows, 'Anonymous B')
        .getByRole('button', { name: '打开登录页' })
        .click()
      await expect(page.locator('body')).toHaveAttribute(
        'data-site-login-urls',
        '["https://site-0.example.test/login","https://site-1.example.test/login"]',
      )
      await expect(namedRow(page, credentialRows, 'Literal null')).toContainText(
        '已检测到持久登录态 · 1 组凭据',
      )
      await expect(namedRow(page, credentialRows, 'Whitespace ID')).toContainText(
        '未检测到登录 Cookie · 0 组凭据',
      )
      await expect(page.getByText('Literal account', { exact: true })).toBeVisible()
      await credentialRows.first().scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(outputDir, `credentials-unavailable-${name}.png`) })

      await page.evaluate(
        async ({ rows, script }) => {
          document.body.dataset.siteScriptSaves = '[]'
          const saves: Array<Parameters<typeof window.api.scripts.save>[0]> = []
          window.api.sites.getAll = async () => rows
          window.api.scripts.getAll = async () => [script]
          window.api.scripts.getCode = async () => ({
            status: 'ok',
            scriptId: script.id,
            code: '// site fixture',
          })
          window.api.scripts.save = async (input) => {
            saves.push(input)
            document.body.dataset.siteScriptSaves = JSON.stringify(saves)
            return script.id
          }
          await window.api.tab.openInternal({ type: 'scripts' })
        },
        { rows: fixtures, script },
      )
      await page.getByRole('button', { name: '配置', exact: true }).click()
      await expect(page.getByLabel('脚本源码（只读）')).toHaveValue('// site fixture')
      const scriptRows = page.locator('.scripts-site-item')
      await expect(scriptRows).toHaveCount(fixtures.length)
      for (const { name: siteName, id } of fixtures.slice(0, 3)) {
        const item = namedRow(page, scriptRows, siteName)
        const checkbox = item.getByRole('checkbox')
        await expect(checkbox).toHaveAccessibleDescription(scriptReason)
        await expect(checkbox).toBeChecked({ checked: id === '' })
        await clickDisabledControl(page, checkbox)
        await expectReasonLayout(item, '.scripts-site-reason')
      }
      await expect(namedRow(page, scriptRows, 'Empty ID').getByRole('checkbox')).toBeChecked()
      await expect(
        namedRow(page, scriptRows, 'Anonymous A').getByRole('checkbox'),
      ).not.toBeChecked()
      await expect(
        namedRow(page, scriptRows, 'Anonymous B').getByRole('checkbox'),
      ).not.toBeChecked()
      await scriptRows.first().scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(outputDir, `scripts-disabled-${name}.png`) })

      const longBinding = namedRow(page, scriptRows, 'Long ID').getByRole('checkbox')
      await page.getByLabel('脚本源码（只读）').focus()
      await page.keyboard.press('Tab')
      await expect(longBinding).toBeFocused()
      await page.keyboard.press('Space')
      await expect(longBinding).toBeChecked()
      const whitespaceBinding = namedRow(page, scriptRows, 'Whitespace ID').getByRole('checkbox')
      await whitespaceBinding.focus()
      await page.keyboard.press('Space')
      await expect(whitespaceBinding).toBeChecked()
      await namedRow(page, scriptRows, 'Literal null').getByRole('checkbox').click()
      await expect(namedRow(page, scriptRows, 'Literal null').getByRole('checkbox')).toBeChecked()
      await expect(namedRow(page, scriptRows, 'Empty ID').getByRole('checkbox')).toBeChecked()
      await page.getByRole('button', { name: '保存设置' }).click()
      await expect(page.locator('body')).toHaveAttribute(
        'data-site-script-saves',
        JSON.stringify([
          {
            id: script.id,
            data: {
              name: script.name,
              site_ids_json: JSON.stringify(['', 'x'.repeat(201), ' ', 'null']),
            },
          },
        ]),
      )
      await expect(page.getByRole('button', { name: '配置', exact: true })).toBeVisible()
      expect(errors).toEqual([])
    } finally {
      await app.close()
    }
  })
}
