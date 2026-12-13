// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { NoteList } from '../../src/features/problems/NoteList'
import type { NoteItem } from '../../src/features/problems/notesTypes'

const reason = '笔记 ID 缺失或无效，无法打开或删除。'

function note(id: string | null, title = 'Title', noteType = 'solution'): NoteItem {
  return { id, title, note_type: noteType, content: 'Body', word_count: 2, updated_at: 0 }
}

function row(title: string): HTMLElement {
  const element = screen.getByText(title).closest('.note-item')
  if (!(element instanceof HTMLElement)) throw new Error(`Missing note row: ${title}`)
  return element
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('note full-read list consumers', () => {
  it('retains every invalid-ID row without callbacks or null active selection', () => {
    const rows = [null, null, '', 'x'.repeat(201)].map((id, index) => note(id, `Invalid ${index}`))
    const onOpenNote = vi.fn()
    const onDeleteNote = vi.fn()
    render(
      <NoteList
        notes={rows}
        activeNoteId={null}
        onOpenNote={onOpenNote}
        onDeleteNote={onDeleteNote}
      />,
    )

    expect(screen.getByText('笔记列表 (4)')).toBeTruthy()
    expect(screen.getAllByText(reason)).toHaveLength(4)
    for (const item of rows) {
      const element = row(item.title)
      expect(element.getAttribute('role')).toBe('button')
      expect(element.getAttribute('aria-label')).toBe(`打开 ${item.title}；${reason}`)
      expect(element.getAttribute('aria-disabled')).toBe('true')
      expect(element.tabIndex).toBe(-1)
      expect(element.classList.contains('active')).toBe(false)
      expect(within(element).getByText(reason).tagName).toBe('P')
      expect(within(element).getByText('2 字')).toBeTruthy()
      const deletion = within(element).getByRole<HTMLButtonElement>('button', { name: '删除笔记' })
      expect(deletion.disabled).toBe(true)
      fireEvent.click(element)
      fireEvent.click(within(element).getByText(item.title))
      fireEvent.keyDown(element, { key: 'Enter' })
      fireEvent.keyDown(element, { key: ' ' })
      fireEvent.click(deletion)
      fireEvent.keyDown(deletion, { key: 'Enter' })
      // The callback guard remains effective even if the DOM disabled flag is removed.
      deletion.disabled = false
      fireEvent.click(deletion)
    }
    expect(onOpenNote).not.toHaveBeenCalled()
    expect(onDeleteNote).not.toHaveBeenCalled()
    expect(document.querySelector('.note-item.active')).toBeNull()
  })

  it.each([
    '',
    'x'.repeat(201),
    '\u{1f600}'.repeat(201),
    'x'.repeat(200) + '\u{1f600}',
    'a\u0301'.repeat(101),
    '\ud800'.repeat(201),
    '\udfff'.repeat(201),
    '\ud800\u0000'.repeat(101),
    '\udfff\ud800' + 'x'.repeat(199),
    '\u{1f600}'.repeat(200) + '\ud800',
  ])('keeps rejected string ID case %# inactive and unaddressable', (id) => {
    const onOpenNote = vi.fn()
    const onDeleteNote = vi.fn()
    render(
      <NoteList
        notes={[note(id)]}
        activeNoteId={id}
        onOpenNote={onOpenNote}
        onDeleteNote={onDeleteNote}
      />,
    )
    const element = row('Title')
    expect(element.classList.contains('active')).toBe(false)
    expect(element.tabIndex).toBe(-1)
    expect(element.getAttribute('aria-disabled')).toBe('true')
    expect(within(element).getByText(reason)).toBeTruthy()
    const deletion = within(element).getByRole<HTMLButtonElement>('button', { name: '删除笔记' })
    expect(deletion.disabled).toBe(true)
    fireEvent.click(element)
    fireEvent.keyDown(element, { key: 'Enter' })
    fireEvent.keyDown(element, { key: ' ' })
    deletion.disabled = false
    fireEvent.click(deletion)
    expect(onOpenNote).not.toHaveBeenCalled()
    expect(onDeleteNote).not.toHaveBeenCalled()
  })

  it.each([
    'normal',
    'x'.repeat(200),
    ' ',
    '\t',
    '\u0000',
    '\u007f',
    '\ud800',
    '\u{1f600}'.repeat(100),
    '\u{1f600}'.repeat(101),
    '\u{1f600}'.repeat(200),
    'x'.repeat(199) + '\u{1f600}',
    'a\u0301'.repeat(100),
    '\ud800'.repeat(200),
    '\udfff'.repeat(200),
    '\ud800\u0000'.repeat(100),
    '\udfff\ud800' + 'x'.repeat(198),
    '\u{1f600}'.repeat(199) + '\ud800',
  ])('forwards accepted ID case %# unchanged for mouse, keyboard and delete', (id) => {
    const onOpenNote = vi.fn()
    const onDeleteNote = vi.fn()
    render(
      <NoteList
        notes={[note(id)]}
        activeNoteId={id}
        onOpenNote={onOpenNote}
        onDeleteNote={onDeleteNote}
      />,
    )
    const element = row('Title')
    expect(element.tabIndex).toBe(0)
    expect(element.getAttribute('aria-disabled')).toBe('false')
    expect(element.classList.contains('active')).toBe(true)
    expect(screen.queryByText(reason)).toBeNull()
    fireEvent.click(screen.getByText('Title'))
    expect(fireEvent.keyDown(element, { key: 'Enter' })).toBe(false)
    expect(fireEvent.keyDown(element, { key: ' ' })).toBe(false)
    expect(fireEvent.keyDown(element, { key: 'Escape' })).toBe(true)
    expect(onOpenNote.mock.calls).toEqual([[id], [id], [id]])
    const deletion = within(element).getByRole<HTMLButtonElement>('button', { name: '删除笔记' })
    expect(deletion.disabled).toBe(false)
    expect(fireEvent.keyDown(deletion, { key: 'Enter' })).toBe(true)
    expect(fireEvent.keyDown(deletion, { key: ' ' })).toBe(true)
    expect(onOpenNote).toHaveBeenCalledTimes(3)
    fireEvent.click(deletion)
    expect(onDeleteNote).toHaveBeenCalledExactlyOnceWith(id)
    expect(onOpenNote).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['solution', '题解'],
    ['review', '复习笔记'],
    ['summary', '总结'],
    ['unknown type', 'unknown type'],
    ['__proto__', '__proto__'],
    ['constructor', 'constructor'],
    ['toString', 'toString'],
    ['', ''],
  ])('renders type %j safely with its known or raw label', (type, label) => {
    render(
      <NoteList
        notes={[note('id', 'Title', type)]}
        activeNoteId={null}
        onOpenNote={() => {}}
        onDeleteNote={() => {}}
      />,
    )
    const badge = row('Title').querySelector('.note-item-type')
    expect(badge?.textContent).toBe(label)
    expect(badge?.className).toBe(
      ['solution', 'review', 'summary'].includes(type)
        ? `note-item-type note-item-type--${type}`
        : 'note-item-type',
    )
  })

  it('uses tagged string identity even for invalid strings and keeps anonymous identity positional', () => {
    const rows = [
      note(null, 'Anonymous A'),
      note(null, 'Anonymous B'),
      note('', 'Empty'),
      note('x'.repeat(201), 'Long'),
      note('["anonymous-note",0]', 'Literal anonymous'),
      note('["note-id",""]', 'Literal string'),
      note('valid', 'Valid'),
    ]
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const props = { activeNoteId: null, onOpenNote: vi.fn(), onDeleteNote: vi.fn() }
    const { rerender } = render(<NoteList notes={rows} {...props} />)
    const originals = rows.map((item) => row(item.title))
    originals[6].focus()
    const reordered = [rows[1], rows[0], rows[5], rows[3], rows[2], rows[6], rows[4]]
    rerender(<NoteList notes={reordered} {...props} />)
    expect([...document.querySelectorAll('.note-item')]).toEqual([
      originals[0],
      originals[1],
      originals[5],
      originals[3],
      originals[2],
      originals[6],
      originals[4],
    ])
    expect(row('Anonymous B')).toBe(originals[0])
    expect(row('Anonymous A')).toBe(originals[1])
    expect(document.activeElement).toBe(originals[6])
    expect(error).not.toHaveBeenCalled()
    expect(props.onOpenNote).not.toHaveBeenCalled()
    expect(props.onDeleteNote).not.toHaveBeenCalled()
  })

  it('keeps the existing empty state', () => {
    render(
      <NoteList notes={[]} activeNoteId={null} onOpenNote={() => {}} onDeleteNote={() => {}} />,
    )
    expect(screen.getByText('笔记列表 (0)')).toBeTruthy()
    expect(screen.getByText('暂无笔记')).toBeTruthy()
    expect(screen.getByText('点击「新建笔记」创建')).toBeTruthy()
    expect(document.querySelector('.note-item')).toBeNull()
  })
})
