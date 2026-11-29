import type Database from 'better-sqlite3'

// Frozen full-read SQL, mapper and fallback from NoteService at 4c5e346.
// No production query, mapper or storage dependency is imported here.
type OriginalNoteType = 'solution' | 'review' | 'summary'
type OriginalNoteRow = {
  id: string
  problem_id: string | null
  title: string
  file_path: string
  note_type: string
  content: string
  word_count: number
  created_at: number
  updated_at: number
}
type OriginalNote = Omit<OriginalNoteRow, 'note_type'> & { note_type: OriginalNoteType }
type OriginalDatabaseRow = OriginalNoteRow & { deleted_at: number | null }

export function oldListNoteRowsByProblem(
  db: Database.Database,
  problemId: string,
): OriginalDatabaseRow[] {
  return db
    .prepare<[string], OriginalDatabaseRow>(
      'SELECT * FROM notes WHERE problem_id = ? ORDER BY updated_at DESC',
    )
    .all(problemId)
}

export function oldListAllNoteRows(db: Database.Database): OriginalDatabaseRow[] {
  return db.prepare<[], OriginalDatabaseRow>('SELECT * FROM notes ORDER BY updated_at DESC').all()
}

export function oldFindNoteRow(
  db: Database.Database,
  noteId: string,
): OriginalDatabaseRow | undefined {
  return db.prepare<[string], OriginalDatabaseRow>('SELECT * FROM notes WHERE id = ?').get(noteId)
}

export function createNotesFullReadsOracle(deps: {
  getDb: () => Database.Database
  readNoteFile: (filePath: string) => string | null
}) {
  const { getDb, readNoteFile } = deps

  function rowToNote(row: OriginalNoteRow): OriginalNote {
    return {
      id: row.id,
      problem_id: row.problem_id,
      title: row.title,
      file_path: row.file_path,
      note_type: row.note_type as OriginalNoteType,
      content: row.content,
      word_count: row.word_count,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }
  }

  function getNotesByProblem(problemId: string): OriginalNote[] {
    const db = getDb()
    const rows = db
      .prepare(
        `
    SELECT * FROM notes WHERE problem_id = ? ORDER BY updated_at DESC
  `,
      )
      .all(problemId) as OriginalNoteRow[]
    return rows.map(rowToNote)
  }

  function getAllNotes(): OriginalNote[] {
    const db = getDb()
    const rows = db
      .prepare(
        `
    SELECT * FROM notes ORDER BY updated_at DESC
  `,
      )
      .all() as OriginalNoteRow[]
    return rows.map(rowToNote)
  }

  function getNoteWithContent(noteId: string): OriginalNote | null {
    const db = getDb()
    const row = db.prepare(`SELECT * FROM notes WHERE id = ?`).get(noteId) as
      OriginalNoteRow | undefined
    if (!row) return null
    const note = rowToNote(row)
    if (!note.content) {
      note.content = readNoteFile(note.file_path) ?? ''
    }
    return note
  }

  return { getNotesByProblem, getAllNotes, getNoteWithContent }
}
