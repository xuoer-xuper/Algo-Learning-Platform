import { formatForDisplay } from '@shared/time'
import { isNoteId } from '@shared/note-id'
import { NOTE_TYPE_LABELS, type NoteItem } from './notesTypes'
import { Empty, IconButton } from '../../components/ui'

const UNADDRESSABLE_REASON = '笔记 ID 缺失或无效，无法打开或删除。'

/**
 * 徽标类名与文字。note_type 来自数据库，可能是 NOTE_TYPE_LABELS 之外的值，
 * 不能直接拼进类名；未知类型只留基类（底色走 --bg-surface 兜底）并原样显示。
 */
function noteTypeBadge(noteType: string): { className: string; label: string } {
  return Object.prototype.hasOwnProperty.call(NOTE_TYPE_LABELS, noteType)
    ? { className: `note-item-type note-item-type--${noteType}`, label: NOTE_TYPE_LABELS[noteType] }
    : { className: 'note-item-type', label: noteType }
}

interface NoteListProps {
  notes: NoteItem[]
  activeNoteId: string | null
  onOpenNote: (noteId: string) => void
  onDeleteNote: (noteId: string) => void
}

export function NoteList({ notes, activeNoteId, onOpenNote, onDeleteNote }: NoteListProps) {
  return (
    <div className="notes-sidebar">
      <div className="notes-sidebar-header">笔记列表 ({notes.length})</div>
      <div className="notes-list">
        {notes.length === 0 ? (
          // 改前是 `<br />` 硬折行；hint 槽位本来就是给这句次要说明的
          <Empty hint="点击「新建笔记」创建">暂无笔记</Empty>
        ) : (
          notes.map((note, index) => {
            const badge = noteTypeBadge(note.note_type)
            const noteId = note.id
            const canUseNote = isNoteId(noteId)
            // Anonymous rows have no unique stored identity; only their ordinal is available.
            const key = JSON.stringify(
              noteId === null ? ['anonymous-note', index] : ['note-id', noteId],
            )
            return (
              <div
                key={key}
                className={`note-item ${canUseNote && activeNoteId === noteId ? 'active' : ''} ${canUseNote ? '' : 'note-item--unaddressable'}`}
                role="button"
                tabIndex={canUseNote ? 0 : -1}
                aria-disabled={!canUseNote}
                aria-label={`打开 ${note.title}${canUseNote ? '' : `；${UNADDRESSABLE_REASON}`}`}
                onClick={() => {
                  if (isNoteId(noteId)) onOpenNote(noteId)
                }}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget || !isNoteId(noteId)) return
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onOpenNote(noteId)
                  }
                }}
              >
                <div className="note-item-main">
                  <span className={badge.className}>{badge.label}</span>
                  <span className="note-item-title">{note.title}</span>
                </div>
                <div className="note-item-meta">
                  <span className="note-item-time">
                    {formatForDisplay(note.updated_at, { second: undefined })}
                  </span>
                  <span className="note-item-words">
                    {note.word_count > 0 ? `${note.word_count} 字` : ''}
                  </span>
                  <IconButton
                    icon="trash"
                    size={12}
                    danger
                    className="note-item-del"
                    disabled={!canUseNote}
                    title="删除笔记"
                    onClick={(event) => {
                      event.stopPropagation()
                      if (isNoteId(noteId)) onDeleteNote(noteId)
                    }}
                  />
                </div>
                {!canUseNote && <p className="note-item__reason">{UNADDRESSABLE_REASON}</p>}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
