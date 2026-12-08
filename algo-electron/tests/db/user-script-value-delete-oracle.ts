import type Database from 'better-sqlite3'
import type { DataTable } from '../../src/shared/types/data'

// Frozen full delete wrapper/SQL from A7h integration d76f8a1.
// Runtime repository blob: 584427372af6b247dbda2e9191aa60461bac5fbe.
// Independent historical behavior; no production helper, schema or wrapper imports.
export function oldDeleteUserScriptValueRow(
  db: Database.Database,
  scriptId: string,
  key: string,
): Database.RunResult {
  return db
    .prepare(
      `
    DELETE FROM user_script_values
    WHERE script_id = ? AND value_key = ?
  `,
    )
    .run(scriptId, key)
}

export function createUserScriptValueDeleteOracle(deps: {
  getDb: () => Database.Database
  emitDataChanged: (tables: readonly DataTable[]) => void
}): { deleteUserScriptValue: (scriptId: string, key: string) => boolean } {
  const { getDb, emitDataChanged } = deps

  function deleteUserScriptValue(scriptId: string, key: string): boolean {
    const result = getDb()
      .prepare(
        `
    DELETE FROM user_script_values
    WHERE script_id = ? AND value_key = ?
  `,
      )
      .run(scriptId, key)
    if (result.changes > 0) emitDataChanged(['scripts'])
    return result.changes > 0
  }

  return { deleteUserScriptValue }
}
