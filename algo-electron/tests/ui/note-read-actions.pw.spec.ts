import { _electron as electron, expect, test } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { NoteReadRecord } from '../../src/shared/types/notes'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outputDir = path.join(projectRoot, 'tmp', 'note-read-actions-ui')
const reason = '笔记 ID 缺失或无效，无法打开或删除。'
const fixtures: NoteReadRecord[] = [
  { id: null, title: 'Anonymous A', note_type: '__proto__' },
  { id: null, title: 'Anonymous B', note_type: 'constructor' },
  { id: '', title: 'Empty ID', note_type: 'toString' },
  { id: 'x'.repeat(201), title: 'Long ID', note_type: 'unknown' },
  { id: '\u{1f600}'.repeat(201), title: 'Long astral ID', note_type: 'unknown' },
  { id: 'note-open', title: 'Keyboard note', note_type: 'solution' },
  { id: 'note-delete', title: 'Delete note', note_type: 'review' },
  { id: ' ', title: 'Whitespace ID', note_type: 'summary' },
  { id: 'control\u0000id', title: 'Control ID', note_type: 'solution' },
  { id: '\u{1f600}'.repeat(200), title: 'Astral boundary ID', note_type: 'summary' },
].map((note) => ({
  ...note,
  problem_id: 'notes-read-fixture',
  content: `Body for ${note.title}`,
  word_count: 3,
  updated_at: 0,
}))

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
  test(`note read rows retain safe mouse and keyboard actions at ${name} size`, async () => {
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
      // Native Chromium interaction with the real renderer; this API fixture is not DB evidence.
      await page.evaluate(async (rows) => {
        const gets: string[] = []
        const deletes: string[] = []
        let notes = rows
        document.body.dataset.noteReadGets = JSON.stringify(gets)
        document.body.dataset.noteReadDeletes = JSON.stringify(deletes)
        window.api.notes.listByProblem = async () => notes
        window.api.notes.get = async (id) => {
          gets.push(id)
          document.body.dataset.noteReadGets = JSON.stringify(gets)
          return notes.find((note) => note.id === id) ?? null
        }
        window.api.notes.delete = async (id) => {
          deletes.push(id)
          document.body.dataset.noteReadDeletes = JSON.stringify(deletes)
          notes = notes.filter((note) => note.id !== id)
          return true
        }
        window.api.notes.updateContent = async ({ noteId, content }) => {
          const note = notes.find((item) => item.id === noteId)
          if (note) note.content = content
          return true
        }
        window.api.notes.updateTitle = async ({ noteId, title }) => {
          const note = notes.find((item) => item.id === noteId)
          if (note) note.title = title
          return true
        }
        await window.api.tab.openInternal({ type: 'notes', problemId: 'notes-read-fixture' })
      }, fixtures)
      await expect(page.locator('.notes-sidebar-header')).toHaveText('笔记列表 (10)')
      await expect(page.locator('.note-item')).toHaveCount(10)
      const invalid = page.locator('.note-item--unaddressable')
      await expect(invalid).toHaveCount(5)
      await expect(page.locator('.note-item.active')).toHaveCount(0)
      for (let index = 0; index < 5; index += 1) {
        const item = invalid.nth(index)
        await item.scrollIntoViewIfNeeded()
        await expect(item).toHaveAttribute('aria-disabled', 'true')
        await expect(item).toHaveAttribute('tabindex', '-1')
        await expect(item).toHaveAccessibleName(`打开 ${fixtures[index].title}；${reason}`)
        await expect(item.getByText(reason)).toBeVisible()
        await expect(item.locator('.note-item-type')).toHaveText(fixtures[index].note_type)
        await expect(item.locator('.note-item-type')).toHaveClass('note-item-type')
        const deletion = item.getByRole('button', { name: '删除笔记' })
        await expect(deletion).toBeDisabled()
        await expect(deletion).toHaveCSS('opacity', '0.5')
        // aria-disabled blocks Locator.click; trusted pointer events still reach the row.
        for (const target of [item.locator('.note-item-title'), deletion]) {
          const bounds = await target.boundingBox()
          if (!bounds) throw new Error('Missing invalid-row pointer target')
          await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
        }
        const layout = await item.evaluate((element) => {
          const notice = element.querySelector('.note-item__reason')
          const meta = element.querySelector('.note-item-meta')
          if (!(notice instanceof HTMLElement) || !(meta instanceof HTMLElement)) {
            throw new Error('Missing note-row explanation or actions')
          }
          const row = element.getBoundingClientRect()
          const explanation = notice.getBoundingClientRect()
          return {
            withinRow: explanation.left >= row.left && explanation.right <= row.right + 1,
            belowActions: explanation.top >= meta.getBoundingClientRect().bottom,
            fullyWrapped: notice.scrollWidth <= notice.clientWidth + 1,
            visible: getComputedStyle(notice).visibility === 'visible' && notice.clientHeight > 0,
          }
        })
        expect(layout).toEqual({
          withinRow: true,
          belowActions: true,
          fullyWrapped: true,
          visible: true,
        })
      }
      await expect(page.locator('body')).toHaveAttribute('data-note-read-gets', '[]')
      await expect(page.locator('body')).toHaveAttribute('data-note-read-deletes', '[]')
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      await expect(page.locator('.note-item.active')).toHaveCount(0)
      await invalid.first().scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(outputDir, `invalid-ids-${name}.png`) })

      const first = page.getByRole('button', { name: '打开 Keyboard note', exact: true })
      await page.locator('.notes-modal-close').focus()
      await page.keyboard.press('Tab')
      await expect(first).toBeFocused()
      await expect(first).toHaveAttribute('aria-disabled', 'false')
      await expect(first).toHaveCSS('outline-style', 'solid')
      await page.keyboard.press('Enter')
      await expect(page.locator('body')).toHaveAttribute('data-note-read-gets', '["note-open"]')
      await expect(page.locator('.note-editor-title')).toHaveValue('Keyboard note')
      await expect(page.locator('.milkdown .ProseMirror')).toContainText('Body for Keyboard note')
      await expect(first).toHaveClass(/\bactive\b/)
      await first.focus()
      await page.keyboard.press('Space')
      await expect(page.locator('body')).toHaveAttribute(
        'data-note-read-gets',
        '["note-open","note-open"]',
      )

      const getsBeforeDelete = await page.locator('body').getAttribute('data-note-read-gets')
      const firstDelete = first.getByRole('button', { name: '删除笔记' })
      await page.keyboard.press('Tab')
      await expect(firstDelete).toBeFocused()
      for (const key of ['Enter', 'Space']) {
        await page.keyboard.press(key)
        await expect(page.getByRole('alertdialog', { name: '删除该笔记？' })).toBeVisible()
        await expect(page.locator('body')).toHaveAttribute(
          'data-note-read-gets',
          getsBeforeDelete ?? '',
        )
        await expect(page.locator('body')).toHaveAttribute('data-note-read-deletes', '[]')
        await page.keyboard.press('Escape')
        await expect(page.getByRole('alertdialog')).toHaveCount(0)
        await expect(firstDelete).toBeFocused()
      }

      const deleteRow = page.getByRole('button', { name: '打开 Delete note', exact: true })
      await page.keyboard.press('Tab')
      await expect(deleteRow).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(deleteRow.getByRole('button', { name: '删除笔记' })).toBeFocused()
      await page.keyboard.press('Space')
      await expect(page.getByRole('alertdialog', { name: '删除该笔记？' })).toBeVisible()
      await expect(page.locator('body')).toHaveAttribute(
        'data-note-read-gets',
        getsBeforeDelete ?? '',
      )
      await page.getByTestId('confirm-ok').click()
      await expect(page.locator('body')).toHaveAttribute(
        'data-note-read-deletes',
        '["note-delete"]',
      )
      await expect(page.locator('.notes-sidebar-header')).toHaveText('笔记列表 (9)')
      await expect(page.locator('.note-editor-title')).toHaveValue('Keyboard note')
      await expect(first).toHaveClass(/\bactive\b/)

      for (const { title, id, key } of [
        { title: 'Whitespace ID', id: ' ', key: 'Enter' },
        { title: 'Control ID', id: 'control\u0000id', key: 'Space' },
        { title: 'Astral boundary ID', id: '\u{1f600}'.repeat(200), key: 'Enter' },
      ]) {
        const item = page.getByRole('button', { name: `打开 ${title}`, exact: true })
        await item.focus()
        await page.keyboard.press(key)
        await expect(page.locator('.note-editor-title')).toHaveValue(title)
        await expect(page.locator('.milkdown .ProseMirror')).toContainText(`Body for ${title}`)
        const gets: unknown = JSON.parse(
          (await page.locator('body').getAttribute('data-note-read-gets')) ?? 'null',
        )
        expect(Array.isArray(gets) ? gets.at(-1) : undefined).toBe(id)
        await expect(item).toHaveClass(/\bactive\b/)
      }
      const astralRow = page.getByRole('button', { name: '打开 Astral boundary ID', exact: true })
      await astralRow.focus()
      await page.keyboard.press('Tab')
      await expect(astralRow.getByRole('button', { name: '删除笔记' })).toBeFocused()
      const getsBeforeAstralDelete = await page.locator('body').getAttribute('data-note-read-gets')
      await page.keyboard.press('Enter')
      await expect(page.getByRole('alertdialog', { name: '删除该笔记？' })).toBeVisible()
      await expect(page.locator('body')).toHaveAttribute(
        'data-note-read-gets',
        getsBeforeAstralDelete ?? '',
      )
      await page.getByTestId('confirm-ok').click()
      await expect(page.locator('body')).toHaveAttribute(
        'data-note-read-deletes',
        JSON.stringify(['note-delete', '\u{1f600}'.repeat(200)]),
      )
      await expect(page.locator('.notes-sidebar-header')).toHaveText('笔记列表 (8)')
      await expect(page.locator('.note-editor-title')).toHaveCount(0)
      await expect(invalid).toHaveCount(5)
      await expect(page.locator('.note-item--unaddressable.active')).toHaveCount(0)
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      await page.screenshot({ path: path.join(outputDir, `keyboard-actions-${name}.png`) })
      expect(errors).toEqual([])
    } finally {
      await app.close()
    }
  })
}
