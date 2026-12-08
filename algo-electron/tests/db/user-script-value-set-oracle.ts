import type Database from 'better-sqlite3'
import type { DataTable } from '../../src/shared/types/data'

// Full old setter/helpers/three SQL statements frozen from A7i integration
// 233f57c1b32abb854af707fd92e73245d942643a, repository blob
// 183a1c58df6dd2a6d059d7da25eeb657dae4c7a5. No candidate/schema imports.
// The historical wrapper's inaccurate string declaration/cast is frozen too.
export function oldFindUserScriptValueIdentityRow(
  db: Database.Database,
  scriptId: string,
  key: string,
): { id: string | null } | undefined {
  return db
    .prepare(
      `
    SELECT id FROM user_script_values
    WHERE script_id = ? AND value_key = ?
  `,
    )
    .get(scriptId, key) as { id: string | null } | undefined
}

export function oldPrepareUpdateUserScriptValueRow(db: Database.Database): {
  run(values: { valueJson: string; now: number; id: string | null }): Database.RunResult
} {
  const prepared = db.prepare(
    `
      UPDATE user_script_values
      SET value_json = ?, updated_at = ?
      WHERE id = ?
    `,
  )
  return { run: (values) => prepared.run(values.valueJson, values.now, values.id) }
}

export function oldPrepareInsertUserScriptValueRow(db: Database.Database): {
  run(values: {
    id: string
    scriptId: string
    key: string
    valueJson: string
    now: number
  }): Database.RunResult
} {
  const prepared = db.prepare(
    `
    INSERT INTO user_script_values (
      id, script_id, value_key, value_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `,
  )
  return {
    run: (values) =>
      prepared.run(
        values.id,
        values.scriptId,
        values.key,
        values.valueJson,
        values.now,
        values.now,
      ),
  }
}

export function createUserScriptValueSetOracle(deps: {
  getDb: () => Database.Database
  crypto: { randomUUID: () => string }
  nowMillis: () => number
  emitDataChanged: (tables: readonly DataTable[]) => void
}): { setUserScriptValue: (scriptId: string, key: string, value: unknown) => string } {
  const { getDb, crypto, nowMillis, emitDataChanged } = deps

  function setUserScriptValue(scriptId: string, key: string, value: unknown): string {
    const normalizedScriptId = requireNonEmpty(scriptId, 'scriptId')
    const normalizedKey = requireNonEmpty(key, 'key')
    const valueJson = serializeJson(value)
    const db = getDb()
    const now = nowMillis()
    const existing = db
      .prepare(
        `
    SELECT id FROM user_script_values
    WHERE script_id = ? AND value_key = ?
  `,
      )
      .get(normalizedScriptId, normalizedKey) as { id: string } | undefined

    if (existing) {
      db.prepare(
        `
      UPDATE user_script_values
      SET value_json = ?, updated_at = ?
      WHERE id = ?
    `,
      ).run(valueJson, now, existing.id)
      emitDataChanged(['scripts'])
      return existing.id
    }

    const id = crypto.randomUUID()
    db.prepare(
      `
    INSERT INTO user_script_values (
      id, script_id, value_key, value_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `,
    ).run(id, normalizedScriptId, normalizedKey, valueJson, now, now)
    emitDataChanged(['scripts'])
    return id
  }

  return { setUserScriptValue }
}

function serializeJson(value: unknown): string {
  const serialized = JSON.stringify(value)
  if (serialized === undefined) throw new TypeError('Userscript value must be JSON serializable')
  return serialized
}

function requireNonEmpty(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`Userscript runtime ${field} must be a non-empty string`)
  }
  return value
}
