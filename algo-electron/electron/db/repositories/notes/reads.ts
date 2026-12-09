import type Database from 'better-sqlite3'
import { desc, eq, getTableColumns, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { notes } from '../../../../src/main/db/schema'

export type NoteDatabaseRow = Omit<
  typeof notes.$inferSelect,
  'created_at' | 'updated_at' | 'deleted_at'
> & {
  created_at: number
  updated_at: number
  deleted_at: number | null
}

export type NoteRead = Omit<NoteDatabaseRow, 'deleted_at'>

// Even discarded timestamps must bypass Date decoding before service mapping.
const noteColumns = {
  ...getTableColumns(notes),
  created_at: sql<number>`${notes.created_at}`,
  updated_at: sql<number>`${notes.updated_at}`,
  deleted_at: sql<number | null>`${notes.deleted_at}`,
}

export function listNoteRowsByProblem(db: Database.Database, problemId: string): NoteDatabaseRow[] {
  return createDrizzleClient(db)
    .select(noteColumns)
    .from(notes)
    .where(eq(notes.problem_id, sql.placeholder('problemId')))
    .orderBy(desc(notes.updated_at))
    .prepare()
    .all({ problemId })
}

export function listAllNoteRows(db: Database.Database): NoteDatabaseRow[] {
  return createDrizzleClient(db)
    .select(noteColumns)
    .from(notes)
    .orderBy(desc(notes.updated_at))
    .all()
}

export function findNoteRow(db: Database.Database, noteId: string): NoteDatabaseRow | undefined {
  return createDrizzleClient(db)
    .select(noteColumns)
    .from(notes)
    .where(eq(notes.id, sql.placeholder('noteId')))
    .prepare()
    .get({ noteId })
}
