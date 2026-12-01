import type Database from 'better-sqlite3'
import { sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { siteConfigs } from '../../../../src/main/db/schema'

export type CreateSiteValues = {
  id: string
  name: string
  domainsJson: string | undefined
  homeUrl: string
  enabled: number
  problemUrlPatternsJson: string | null | undefined
  submitUrlPatternsJson: string | null | undefined
  loginUrlPatternsJson: string | null | undefined
  loginUsernameSelectorsJson: string | null | undefined
  loginPasswordSelectorsJson: string | null | undefined
  cookiePolicy: string | null
  adapter: string | null
  now: number
}

export function prepareCreateSiteInsert(db: Database.Database): {
  run(values: CreateSiteValues): Database.RunResult
} {
  const orm = createDrizzleClient(db)
  // Separate legacy binding order from the schema-order INSERT projection.
  const values = orm.$with('site_create_values').as(
    orm
      .select({
        id: sql`${sql.placeholder('id')}`.as('id'),
        name: sql`${sql.placeholder('name')}`.as('name'),
        domainsJson: sql`${sql.placeholder('domainsJson')}`.as('domains_json'),
        homeUrl: sql`${sql.placeholder('homeUrl')}`.as('home_url'),
        enabled: sql`${sql.placeholder('enabled')}`.as('enabled'),
        problemUrlPatternsJson: sql`${sql.placeholder('problemUrlPatternsJson')}`.as(
          'problem_url_patterns_json',
        ),
        submitUrlPatternsJson: sql`${sql.placeholder('submitUrlPatternsJson')}`.as(
          'submit_url_patterns_json',
        ),
        loginUrlPatternsJson: sql`${sql.placeholder('loginUrlPatternsJson')}`.as(
          'login_url_patterns_json',
        ),
        loginUsernameSelectorsJson: sql`${sql.placeholder('loginUsernameSelectorsJson')}`.as(
          'login_username_selectors_json',
        ),
        loginPasswordSelectorsJson: sql`${sql.placeholder('loginPasswordSelectorsJson')}`.as(
          'login_password_selectors_json',
        ),
        cookiePolicy: sql`${sql.placeholder('cookiePolicy')}`.as('cookie_policy'),
        adapter: sql`${sql.placeholder('adapter')}`.as('adapter'),
        createdAt: sql`${sql.placeholder('now')}`.as('created_at'),
        updatedAt: sql`${sql.placeholder('now')}`.as('updated_at'),
      })
      .from(sql`(select 1)`),
  )
  const prepared = orm
    .with(values)
    .insert(siteConfigs)
    .select(
      orm
        .select({
          id: values.id,
          name: values.name,
          domains_json: values.domainsJson,
          home_url: values.homeUrl,
          enabled: values.enabled,
          problem_url_patterns_json: values.problemUrlPatternsJson,
          submit_url_patterns_json: values.submitUrlPatternsJson,
          cookie_policy: values.cookiePolicy,
          adapter: values.adapter,
          is_builtin: sql`0`.as('is_builtin'),
          created_at: values.createdAt,
          updated_at: values.updatedAt,
          deleted_at: sql`null`.as('deleted_at'),
          login_url_patterns_json: values.loginUrlPatternsJson,
          login_username_selectors_json: values.loginUsernameSelectorsJson,
          login_password_selectors_json: values.loginPasswordSelectorsJson,
        })
        .from(values),
    )
    .prepare()
  return { run: (values) => prepared.run(values) }
}
