import type Database from 'better-sqlite3'
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScripts } from '../../../../src/main/db/schema'

export type LegacyUserScriptContentColumn =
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
  | 'updated_at'

export function prepareLegacyUserScriptClaim(db: Database.Database): {
  run(namespace: string, now: number, id: string): Database.RunResult
} {
  const orm = createDrizzleClient(db)
  const values = orm.$with('legacy_user_script_claim_values').as(
    orm
      .select({
        namespace: sql`${sql.placeholder('namespace')}`.as('namespace'),
        updated_at: sql`${sql.placeholder('now')}`.as('updated_at'),
        id: sql`${sql.placeholder('id')}`.as('id'),
      })
      .from(sql`(select 1)`),
  )
  const prepared = orm
    .with(values)
    .update(userScripts)
    .set({
      namespace: sql`(select ${values.namespace} from ${values})`,
      updated_at: sql`(select ${values.updated_at} from ${values})`,
    })
    .where(
      and(
        eq(userScripts.id, sql`(select ${values.id} from ${values})`),
        isNull(userScripts.namespace),
        isNull(userScripts.deleted_at),
      ),
    )
    .prepare()
  return { run: (namespace, now, id) => prepared.run({ namespace, now, id }) }
}

export function updateClaimedUserScriptContent(
  db: Database.Database,
  columns: readonly LegacyUserScriptContentColumn[],
  rawValues: readonly (string | number | null)[],
  namespace: string,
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
  selection.namespace = sql`${sql.placeholder('namespace')}`.as('namespace')
  bindings.namespace = namespace
  const values = orm
    .$with('claimed_user_script_content_values')
    .as(orm.select(selection).from(sql`(select 1)`))
  const assignments: Partial<Record<LegacyUserScriptContentColumn, SQL>> = {}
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
        eq(userScripts.namespace, sql`(select ${values.namespace} from ${values})`),
      ),
    )
    .prepare()
    .run(bindings)
}
