// Frozen from mutations.ts at b84538507edfb830eb51d9072419ca83f65aafa5.
// Keep the complete original wrapper and SQL literals independent of candidate helpers.
import type Database from 'better-sqlite3'
import type { UserScriptUpdateInput } from '../../electron/db/repositories/userScript/types'
import type { DataTable } from '../../src/shared/types/data'

export type LegacyDependencies = {
  getDb: () => Database.Database
  nowMillis: () => number
  emitDataChanged: (tables: readonly DataTable[]) => void
  withDataChangeTransaction: <T>(operation: () => T) => T
}

export function createOldLegacyService({
  getDb,
  nowMillis,
  emitDataChanged,
  withDataChangeTransaction,
}: LegacyDependencies) {
  function updateScriptWithLegacyClaim(
    id: string,
    namespace: string,
    data: UserScriptUpdateInput,
  ): boolean {
    if (namespace.startsWith('local:')) return false

    const db = getDb()
    const transaction = db.transaction(() => {
      const claim = db
        .prepare(
          `
      UPDATE user_scripts
      SET namespace = ?, updated_at = ?
      WHERE id = ?
        AND namespace IS NULL
        AND deleted_at IS NULL
    `,
        )
        .run(namespace, nowMillis(), id)
      if (claim.changes !== 1) throw new Error('Legacy userscript identity is no longer available')

      const sets: string[] = []
      const values: Array<string | number | null> = []
      if (data.description !== undefined) {
        sets.push('description = ?')
        values.push(data.description)
      }
      if (data.version !== undefined) {
        sets.push('version = ?')
        values.push(data.version)
      }
      if (data.match_urls_json !== undefined) {
        sets.push('match_urls_json = ?')
        values.push(data.match_urls_json)
      }
      if (data.include_rules_json !== undefined) {
        sets.push('include_rules_json = ?')
        values.push(data.include_rules_json)
      }
      if (data.exclude_rules_json !== undefined) {
        sets.push('exclude_rules_json = ?')
        values.push(data.exclude_rules_json)
      }
      if (data.exclude_match_rules_json !== undefined) {
        sets.push('exclude_match_rules_json = ?')
        values.push(data.exclude_match_rules_json)
      }
      if (data.grant_json !== undefined) {
        sets.push('grant_json = ?')
        values.push(data.grant_json)
      }
      if (data.connect_json !== undefined) {
        sets.push('connect_json = ?')
        values.push(data.connect_json)
      }
      if (data.noframes !== undefined) {
        sets.push('noframes = ?')
        values.push(data.noframes ? 1 : 0)
      }
      if (data.run_at !== undefined) {
        sets.push('run_at = ?')
        values.push(data.run_at)
      }
      if (data.update_url !== undefined) {
        sets.push('update_url = ?')
        values.push(data.update_url)
      }
      if (data.download_url !== undefined) {
        sets.push('download_url = ?')
        values.push(data.download_url)
      }
      if (data.last_install_url !== undefined) {
        sets.push('last_install_url = ?')
        values.push(data.last_install_url)
      }
      if (data.antifeature_json !== undefined) {
        sets.push('antifeature_json = ?')
        values.push(data.antifeature_json)
      }
      if (data.icon_url !== undefined) {
        sets.push('icon_url = ?')
        values.push(data.icon_url)
      }
      if (data.code !== undefined) {
        sets.push('code = ?')
        values.push(data.code)
      }
      if (data.file_path !== undefined) {
        sets.push('file_path = ?')
        values.push(data.file_path)
      }

      if (sets.length === 0) throw new Error('Imported userscript update has no content changes')
      sets.push('updated_at = ?')
      values.push(nowMillis())
      values.push(id)

      const update = db
        .prepare(
          `
      UPDATE user_scripts
      SET ${sets.join(', ')}
      WHERE id = ? AND deleted_at IS NULL AND namespace = ?
    `,
        )
        .run(...values, namespace)
      if (update.changes !== 1) throw new Error('Legacy userscript update failed')
      emitDataChanged(['scripts'])
    })

    try {
      withDataChangeTransaction(() => transaction())
      return true
    } catch {
      return false
    }
  }

  return { updateScriptWithLegacyClaim }
}
