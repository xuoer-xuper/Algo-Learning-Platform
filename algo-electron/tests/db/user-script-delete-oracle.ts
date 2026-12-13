import type Database from 'better-sqlite3'
import type { DataTable } from '../../src/shared/types/data'

// Frozen SQL/full wrapper from 2d04b2364ce8c0e541f8f5068a7d69128eaff1aa.
// Independent of the Drizzle helper; mutations.ts blob 09aa1257ef51a73d0945603ebd9af77726c1ec9f.
export function oldDeleteUserScriptRow(db: Database.Database, id: string): Database.RunResult {
  return db.prepare('DELETE FROM user_scripts WHERE id = ?').run(id)
}

export function createUserScriptDeleteOracle(deps: {
  getDb: () => Database.Database
  emitDataChanged: (tables: readonly DataTable[]) => void
}): { deleteScript: (id: string) => boolean } {
  const { getDb, emitDataChanged } = deps

  function deleteScript(id: string): boolean {
    const db = getDb()
    const info = db.prepare('DELETE FROM user_scripts WHERE id = ?').run(id)
    if (info.changes > 0) emitDataChanged(['scripts'])
    return info.changes > 0
  }

  return { deleteScript }
}
