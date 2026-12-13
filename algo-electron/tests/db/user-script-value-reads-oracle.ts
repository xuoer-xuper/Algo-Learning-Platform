import type Database from 'better-sqlite3'

// Frozen get/list SQL and mapper from runtime repository blob
// a2d6165da738c057516b3bd5b1c0999a07266504 (A7g integration 30fdbaa).
// Independent historical behavior: no production schema, helper or mapper imports.
// The read-only declaration admits the NULL primary keys already returned by SQLite.
export interface OriginalUserScriptValueRow {
  id: string | null
  script_id: string
  value_key: string
  value_json: string
  created_at: number
  updated_at: number
}

interface OriginalUserScriptValue extends Omit<OriginalUserScriptValueRow, 'value_json'> {
  value: unknown
}

export function oldFindUserScriptValueRow(
  db: Database.Database,
  scriptId: string,
  key: string,
): OriginalUserScriptValueRow | undefined {
  return db
    .prepare<[string, string], OriginalUserScriptValueRow>(
      `
    SELECT * FROM user_script_values
    WHERE script_id = ? AND value_key = ?
  `,
    )
    .get(scriptId, key)
}

export function oldListUserScriptValueRows(
  db: Database.Database,
  scriptId: string,
): OriginalUserScriptValueRow[] {
  return db
    .prepare<[string], OriginalUserScriptValueRow>(
      `
    SELECT * FROM user_script_values
    WHERE script_id = ?
    ORDER BY value_key ASC
  `,
    )
    .all(scriptId)
}

export function createUserScriptValueReadsOracle(deps: { getDb: () => Database.Database }) {
  const { getDb } = deps
  type UserScriptValueRow = OriginalUserScriptValueRow
  type UserScriptValue = OriginalUserScriptValue

  function getUserScriptValue(scriptId: string, key: string): UserScriptValue | null {
    const row = getDb()
      .prepare(
        `
    SELECT * FROM user_script_values
    WHERE script_id = ? AND value_key = ?
  `,
      )
      .get(scriptId, key) as UserScriptValueRow | undefined
    return row ? normalizeValue(row) : null
  }

  function listUserScriptValues(scriptId: string): UserScriptValue[] {
    const rows = getDb()
      .prepare(
        `
    SELECT * FROM user_script_values
    WHERE script_id = ?
    ORDER BY value_key ASC
  `,
      )
      .all(scriptId) as UserScriptValueRow[]
    return rows.map(normalizeValue)
  }

  function normalizeValue(row: UserScriptValueRow): UserScriptValue {
    const { value_json: valueJson, ...rest } = row
    return { ...rest, value: JSON.parse(valueJson) as unknown }
  }

  return { getUserScriptValue, listUserScriptValues }
}
