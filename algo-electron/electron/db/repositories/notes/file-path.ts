import type Database from 'better-sqlite3'
import { eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { notes } from '../../../../src/main/db/schema'

export function findNoteFilePath(
  db: Database.Database,
  noteId: string | null,
): Pick<typeof notes.$inferSelect, 'file_path'> | undefined {
  return createDrizzleClient(db)
    .select({ file_path: notes.file_path })
    .from(notes)
    .where(eq(notes.id, sql.placeholder('noteId')))
    .prepare()
    .get({ noteId })
}
