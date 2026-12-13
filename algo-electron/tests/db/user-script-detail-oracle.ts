import type Database from 'better-sqlite3'

// Frozen SQL/wrappers/mapper from bd64aa4a36cdfbf0d875575230c6be9ba7686d8d.
// Standalone historical behavior: no production query, schema, mapper or DTO imports.
export interface OriginalUserScriptRow {
  id: string | null
  name: string
  description: string | null
  version: string | null
  match_urls_json: string
  code: string
  enabled: number
  created_at: number
  updated_at: number
  file_path: string | null
  site_ids_json: string | null
  deleted_at: number | null
  namespace: string | null
  identity_name: string
  auto_update_enabled: number
  include_rules_json: string
  exclude_rules_json: string
  exclude_match_rules_json: string
  grant_json: string
  connect_json: string
  noframes: number
  run_at: string
  update_url: string | null
  download_url: string | null
  last_install_url: string | null
  antifeature_json: string
  icon_url: string | null
}

export function oldFindUserScriptByIdRow(
  db: Database.Database,
  id: string,
): OriginalUserScriptRow | undefined {
  return db
    .prepare<[string], OriginalUserScriptRow>(
      `
    SELECT * FROM user_scripts
    WHERE id = ? AND deleted_at IS NULL
  `,
    )
    .get(id)
}

export function oldFindUserScriptByIdentityRow(
  db: Database.Database,
  namespace: string | null,
  identityName: string,
): OriginalUserScriptRow | undefined {
  return namespace === null
    ? db
        .prepare<[string], OriginalUserScriptRow>(
          `
        SELECT * FROM user_scripts
        WHERE namespace IS NULL
          AND identity_name = ?
          AND deleted_at IS NULL
      `,
        )
        .get(identityName)
    : db
        .prepare<[string, string], OriginalUserScriptRow>(
          `
        SELECT * FROM user_scripts
        WHERE namespace = ?
          AND identity_name = ?
          AND deleted_at IS NULL
      `,
        )
        .get(namespace, identityName)
}

export function createUserScriptDetailOracle(deps: { getDb: () => Database.Database }) {
  function normalizeUserScriptRow(row: OriginalUserScriptRow) {
    const { enabled, auto_update_enabled: autoUpdateEnabled, noframes, ...rest } = row
    return {
      ...rest,
      enabled: enabled === 1,
      auto_update_enabled: autoUpdateEnabled === 1,
      noframes: noframes === 1,
    }
  }

  function getScriptById(id: string) {
    const db = deps.getDb()
    const row = oldFindUserScriptByIdRow(db, id)
    return row ? normalizeUserScriptRow(row) : null
  }

  function getScriptByIdentity(namespace: string | null, identityName: string) {
    const db = deps.getDb()
    const row = oldFindUserScriptByIdentityRow(db, namespace, identityName)
    return row ? normalizeUserScriptRow(row) : null
  }

  function getLegacyScriptByIdentityName(identityName: string) {
    return getScriptByIdentity(null, identityName)
  }

  return { getScriptById, getScriptByIdentity, getLegacyScriptByIdentityName }
}
