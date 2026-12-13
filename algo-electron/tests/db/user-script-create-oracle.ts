import type Database from 'better-sqlite3'
import type { UserScriptWriteInput } from '../../electron/db/repositories/userScript/types'
import type { DataTable } from '../../src/shared/types/data'

// Independent SQL/full wrapper frozen at64a47e3860f223efeacf87f77ae5394d71934109;
// createScript is unchanged from2d04b2364ce8c0e541f8f5068a7d69128eaff1aa.
export type OriginalCreateUserScriptValues = {
  id: string
  name: string
  namespace: string | null | undefined
  identityName: string
  description: string | null
  version: string | null
  matchUrlsJson: string
  includeRulesJson: string
  excludeRulesJson: string
  excludeMatchRulesJson: string
  grantJson: string
  connectJson: string
  noframes: number
  runAt: string
  updateUrl: string | null
  downloadUrl: string | null
  lastInstallUrl: string | null
  antifeatureJson: string
  iconUrl: string | null
  code: string
  filePath: string | null
  siteIdsJson: string | null
  enabled: number
  autoUpdateEnabled: number
  now: number
}

export function oldPrepareCreateUserScriptInsert(db: Database.Database): {
  run(values: OriginalCreateUserScriptValues): Database.RunResult
} {
  const prepared = db.prepare(`
    INSERT INTO user_scripts (
      id, name, namespace, identity_name, description, version,
      match_urls_json, include_rules_json, exclude_rules_json,
      exclude_match_rules_json, grant_json, connect_json, noframes,
      run_at, update_url, download_url, last_install_url,
      antifeature_json, icon_url, code, file_path, site_ids_json, enabled,
      auto_update_enabled, created_at, updated_at, deleted_at
    )
    VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      NULL
    )
  `)
  return {
    run(values) {
      return prepared.run(
        values.id,
        values.name,
        values.namespace,
        values.identityName,
        values.description,
        values.version,
        values.matchUrlsJson,
        values.includeRulesJson,
        values.excludeRulesJson,
        values.excludeMatchRulesJson,
        values.grantJson,
        values.connectJson,
        values.noframes,
        values.runAt,
        values.updateUrl,
        values.downloadUrl,
        values.lastInstallUrl,
        values.antifeatureJson,
        values.iconUrl,
        values.code,
        values.filePath,
        values.siteIdsJson,
        values.enabled,
        values.autoUpdateEnabled,
        values.now,
        values.now,
      )
    },
  }
}

export function createOldUserScriptService(deps: {
  getDb: () => Database.Database
  crypto: { randomUUID: () => string }
  nowMillis: () => number
  emitDataChanged: (tables: readonly DataTable[]) => void
}): (data: UserScriptWriteInput) => string {
  const { getDb, crypto, nowMillis, emitDataChanged } = deps

  function createScript(data: UserScriptWriteInput): string {
    const db = getDb()
    const id = crypto.randomUUID()
    const now = nowMillis()
    const namespace = data.namespace === undefined ? `local:${id}` : data.namespace
    const identityName = data.identity_name ?? data.name
    const autoUpdateEnabled = data.auto_update_enabled ?? namespace?.startsWith('local:') !== true

    db.prepare(
      `
    INSERT INTO user_scripts (
      id, name, namespace, identity_name, description, version,
      match_urls_json, include_rules_json, exclude_rules_json,
      exclude_match_rules_json, grant_json, connect_json, noframes,
      run_at, update_url, download_url, last_install_url,
      antifeature_json, icon_url, code, file_path, site_ids_json, enabled,
      auto_update_enabled, created_at, updated_at, deleted_at
    )
    VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      NULL
    )
  `,
    ).run(
      id,
      data.name,
      namespace,
      identityName,
      data.description,
      data.version,
      data.match_urls_json,
      data.include_rules_json ?? '[]',
      data.exclude_rules_json ?? '[]',
      data.exclude_match_rules_json ?? '[]',
      data.grant_json ?? '[]',
      data.connect_json ?? '[]',
      data.noframes ? 1 : 0,
      data.run_at ?? 'document-idle',
      data.update_url ?? null,
      data.download_url ?? null,
      data.last_install_url ?? null,
      data.antifeature_json ?? '[]',
      data.icon_url ?? null,
      data.code,
      data.file_path || null,
      data.site_ids_json || null,
      data.enabled ? 1 : 0,
      autoUpdateEnabled ? 1 : 0,
      now,
      now,
    )
    emitDataChanged(['scripts'])
    return id
  }

  return createScript
}
