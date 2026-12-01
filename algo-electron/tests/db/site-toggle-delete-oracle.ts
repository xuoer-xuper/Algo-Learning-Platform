import type Database from 'better-sqlite3'
import type { DataTable } from '../../src/shared/types/data'

// Frozen SQL and complete service bodies from fc34a52, independent of the new helpers.
export function oldToggleSiteRow(
  db: Database.Database,
  id: string,
  enabled: boolean,
  now: number,
): Database.RunResult {
  return db
    .prepare('UPDATE site_configs SET enabled = ?, updated_at = ? WHERE id = ?')
    .run(enabled ? 1 : 0, now, id)
}

export function oldDeleteCustomSiteRow(db: Database.Database, id: string): Database.RunResult {
  return db.prepare('DELETE FROM site_configs WHERE id = ? AND is_builtin = 0').run(id)
}

export function createOldSiteMutations(deps: {
  getDb: () => Database.Database
  nowMillis: () => number
  emitDataChanged: (tables: readonly DataTable[]) => void
}): {
  toggleSite: (id: string, enabled: boolean) => boolean
  deleteSite: (id: string) => boolean
} {
  const { getDb, nowMillis, emitDataChanged } = deps

  function toggleSite(id: string, enabled: boolean): boolean {
    const db = getDb()
    const now = nowMillis()
    const result = db
      .prepare('UPDATE site_configs SET enabled = ?, updated_at = ? WHERE id = ?')
      .run(enabled ? 1 : 0, now, id)
    if (result.changes > 0) emitDataChanged(['sites'])
    return result.changes > 0
  }

  function deleteSite(id: string): boolean {
    const db = getDb()
    const result = db.prepare('DELETE FROM site_configs WHERE id = ? AND is_builtin = 0').run(id)
    if (result.changes > 0) emitDataChanged(['sites'])
    return result.changes > 0
  }

  return { toggleSite, deleteSite }
}
