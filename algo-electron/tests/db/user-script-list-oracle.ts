import type Database from 'better-sqlite3'

// Frozen lists and mapper from 82d44df9d1bb318c8f3556a0318f5b11b76ec861.
// Independent historical SQL: no production schema, mapper, query or DTO imports.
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

export function oldListUserScriptRows(db: Database.Database): OriginalUserScriptRow[] {
  return db
    .prepare<[], OriginalUserScriptRow>(
      `
    SELECT * FROM user_scripts
    WHERE deleted_at IS NULL
    ORDER BY created_at ASC, id ASC
  `,
    )
    .all()
}

export function oldListEnabledUserScriptRows(db: Database.Database): OriginalUserScriptRow[] {
  return db
    .prepare<[], OriginalUserScriptRow>(
      `
    SELECT * FROM user_scripts
    WHERE enabled = 1 AND deleted_at IS NULL
    ORDER BY created_at ASC, id ASC
  `,
    )
    .all()
}

export function createUserScriptListOracle(deps: { getDb: () => Database.Database }) {
  function normalizeUserScriptRow(row: OriginalUserScriptRow) {
    const { enabled, auto_update_enabled: autoUpdateEnabled, noframes, ...rest } = row
    return {
      ...rest,
      enabled: enabled === 1,
      auto_update_enabled: autoUpdateEnabled === 1,
      noframes: noframes === 1,
    }
  }
  function getAllScripts() {
    const db = deps.getDb()
    const rows = oldListUserScriptRows(db)
    return rows.map(normalizeUserScriptRow)
  }
  function getEnabledScripts() {
    const db = deps.getDb()
    const rows = oldListEnabledUserScriptRows(db)
    return rows.map(normalizeUserScriptRow)
  }
  return { getAllScripts, getEnabledScripts }
}
