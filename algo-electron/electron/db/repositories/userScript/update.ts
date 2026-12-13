import type Database from 'better-sqlite3'
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScripts } from '../../../../src/main/db/schema'

export type UserScriptUpdateColumn =
  | 'name'
  | 'description'
  | 'version'
  | 'match_urls_json'
  | 'include_rules_json'
  | 'exclude_rules_json'
  | 'exclude_match_rules_json'
  | 'grant_json'
  | 'connect_json'
  | 'noframes'
  | 'run_at'
  | 'update_url'
  | 'download_url'
  | 'last_install_url'
  | 'antifeature_json'
  | 'icon_url'
  | 'code'
  | 'file_path'
  | 'site_ids_json'
  | 'enabled'
  | 'auto_update_enabled'
  | 'updated_at'

export function updateUserScriptRow(
  db: Database.Database,
  columns: readonly UserScriptUpdateColumn[],
  rawValues: readonly (string | number | null)[],
): Database.RunResult {
  const orm = createDrizzleClient(db)
  const selection: Record<string, SQL.Aliased> = {}
  const bindings: Record<string, string | number | null | undefined> = {}
  for (const [index, column] of columns.entries()) {
    selection[column] = sql`${sql.placeholder(column)}`.as(column)
    bindings[column] = rawValues[index]
  }
  selection.id = sql`${sql.placeholder('id')}`.as('id')
  bindings.id = rawValues[columns.length]
  const values = orm
    .$with('user_script_update_values')
    .as(orm.select(selection).from(sql`(select 1)`))
  const assignments: Partial<Record<UserScriptUpdateColumn, SQL>> = {}
  for (const column of columns) {
    assignments[column] = sql`(select ${values[column]} from ${values})`
  }
  return orm
    .with(values)
    .update(userScripts)
    .set(assignments)
    .where(
      and(
        eq(userScripts.id, sql`(select ${values.id} from ${values})`),
        isNull(userScripts.deleted_at),
      ),
    )
    .prepare()
    .run(bindings)
}
