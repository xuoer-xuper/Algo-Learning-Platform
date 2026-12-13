import type Database from 'better-sqlite3'
import type { DataTable } from '../../src/shared/types/data'

// Frozen SQL/full wrapper from A7k integration acdbdbef38bdf9ed4b6c28d3faa99f45fc622b09.
// Tested tree: f02eaa13c3c15119b0dc191c75c36c79cafa4e3c.
// Runtime repository blob: 4eee61908eb87522e9e7eee7139b09eaa1c1d64f.
// Independent historical behavior; no production helper, schema or wrapper imports.
export function oldDeleteUserScriptResourceRows(
  db: Database.Database,
  scriptId: string,
): Database.RunResult {
  return db.prepare('DELETE FROM user_script_resources WHERE script_id = ?').run(scriptId)
}

export function createUserScriptResourceDeleteOracle(deps: {
  getDb: () => Database.Database
  emitDataChanged: (tables: readonly DataTable[]) => void
}): { deleteUserScriptResources: (scriptId: string) => number } {
  const { getDb, emitDataChanged } = deps

  function deleteUserScriptResources(scriptId: string): number {
    const result = getDb()
      .prepare('DELETE FROM user_script_resources WHERE script_id = ?')
      .run(scriptId)
    if (result.changes > 0) emitDataChanged(['scripts'])
    return result.changes
  }

  return { deleteUserScriptResources }
}
