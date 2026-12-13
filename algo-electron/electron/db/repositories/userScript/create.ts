import type Database from 'better-sqlite3'
import { sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScripts } from '../../../../src/main/db/schema'

export type CreateUserScriptValues = {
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

export function prepareCreateUserScriptInsert(db: Database.Database): {
  run(values: CreateUserScriptValues): Database.RunResult
} {
  const orm = createDrizzleClient(db)
  // Retain native binding order independently of the schema-order INSERT projection.
  const values = orm.$with('user_script_create_values').as(
    orm
      .select({
        id: sql`${sql.placeholder('id')}`.as('id'),
        name: sql`${sql.placeholder('name')}`.as('name'),
        namespace: sql`${sql.placeholder('namespace')}`.as('namespace'),
        identityName: sql`${sql.placeholder('identityName')}`.as('identity_name'),
        description: sql`${sql.placeholder('description')}`.as('description'),
        version: sql`${sql.placeholder('version')}`.as('version'),
        matchUrlsJson: sql`${sql.placeholder('matchUrlsJson')}`.as('match_urls_json'),
        includeRulesJson: sql`${sql.placeholder('includeRulesJson')}`.as('include_rules_json'),
        excludeRulesJson: sql`${sql.placeholder('excludeRulesJson')}`.as('exclude_rules_json'),
        excludeMatchRulesJson: sql`${sql.placeholder('excludeMatchRulesJson')}`.as(
          'exclude_match_rules_json',
        ),
        grantJson: sql`${sql.placeholder('grantJson')}`.as('grant_json'),
        connectJson: sql`${sql.placeholder('connectJson')}`.as('connect_json'),
        noframes: sql`${sql.placeholder('noframes')}`.as('noframes'),
        runAt: sql`${sql.placeholder('runAt')}`.as('run_at'),
        updateUrl: sql`${sql.placeholder('updateUrl')}`.as('update_url'),
        downloadUrl: sql`${sql.placeholder('downloadUrl')}`.as('download_url'),
        lastInstallUrl: sql`${sql.placeholder('lastInstallUrl')}`.as('last_install_url'),
        antifeatureJson: sql`${sql.placeholder('antifeatureJson')}`.as('antifeature_json'),
        iconUrl: sql`${sql.placeholder('iconUrl')}`.as('icon_url'),
        code: sql`${sql.placeholder('code')}`.as('code'),
        filePath: sql`${sql.placeholder('filePath')}`.as('file_path'),
        siteIdsJson: sql`${sql.placeholder('siteIdsJson')}`.as('site_ids_json'),
        enabled: sql`${sql.placeholder('enabled')}`.as('enabled'),
        autoUpdateEnabled: sql`${sql.placeholder('autoUpdateEnabled')}`.as('auto_update_enabled'),
        createdAt: sql`${sql.placeholder('now')}`.as('created_at'),
        updatedAt: sql`${sql.placeholder('now')}`.as('updated_at'),
      })
      .from(sql`(select 1)`),
  )
  const prepared = orm
    .with(values)
    .insert(userScripts)
    .select(
      orm
        .select({
          id: values.id,
          name: values.name,
          description: values.description,
          version: values.version,
          match_urls_json: values.matchUrlsJson,
          code: values.code,
          enabled: values.enabled,
          created_at: values.createdAt,
          updated_at: values.updatedAt,
          file_path: values.filePath,
          site_ids_json: values.siteIdsJson,
          deleted_at: sql`null`.as('deleted_at'),
          namespace: values.namespace,
          identity_name: values.identityName,
          auto_update_enabled: values.autoUpdateEnabled,
          include_rules_json: values.includeRulesJson,
          exclude_rules_json: values.excludeRulesJson,
          exclude_match_rules_json: values.excludeMatchRulesJson,
          grant_json: values.grantJson,
          connect_json: values.connectJson,
          noframes: values.noframes,
          run_at: values.runAt,
          update_url: values.updateUrl,
          download_url: values.downloadUrl,
          last_install_url: values.lastInstallUrl,
          antifeature_json: values.antifeatureJson,
          icon_url: values.iconUrl,
        })
        .from(values),
    )
    .prepare()
  return { run: (values) => prepared.run(values) }
}
