import type Database from 'better-sqlite3'
import { eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { siteConfigs } from '../../../../src/main/db/schema'

export type UpdateSiteValues = {
  name: string | undefined
  domainsJson: string | undefined
  homeUrl: string | undefined
  enabled: number
  problemUrlPatternsJson: string | null | undefined
  submitUrlPatternsJson: string | null | undefined
  loginUrlPatternsJson: string | null | undefined
  loginUsernameSelectorsJson: string | null | undefined
  loginPasswordSelectorsJson: string | null | undefined
  cookiePolicy: string | null
  adapter: string | null
  now: number
  id: string
}

export function prepareSiteUpdate(db: Database.Database): {
  run(values: UpdateSiteValues): Database.RunResult
} {
  const orm = createDrizzleClient(db)
  // Keep native argument order independent of schema-ordered SET construction.
  const values = orm.$with('site_update_values').as(
    orm
      .select({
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
        now: sql`${sql.placeholder('now')}`.as('updated_at'),
        id: sql`${sql.placeholder('id')}`.as('id'),
      })
      .from(sql`(select 1)`),
  )
  const prepared = orm
    .with(values)
    .update(siteConfigs)
    .set({
      name: sql`(select ${values.name} from ${values})`,
      domains_json: sql`(select ${values.domainsJson} from ${values})`,
      home_url: sql`(select ${values.homeUrl} from ${values})`,
      enabled: sql`(select ${values.enabled} from ${values})`,
      problem_url_patterns_json: sql`(select ${values.problemUrlPatternsJson} from ${values})`,
      submit_url_patterns_json: sql`(select ${values.submitUrlPatternsJson} from ${values})`,
      login_url_patterns_json: sql`(select ${values.loginUrlPatternsJson} from ${values})`,
      login_username_selectors_json: sql`(select ${values.loginUsernameSelectorsJson} from ${values})`,
      login_password_selectors_json: sql`(select ${values.loginPasswordSelectorsJson} from ${values})`,
      cookie_policy: sql`(select ${values.cookiePolicy} from ${values})`,
      adapter: sql`(select ${values.adapter} from ${values})`,
      updated_at: sql`(select ${values.now} from ${values})`,
    })
    .where(eq(siteConfigs.id, sql`(select ${values.id} from ${values})`))
    .prepare()
  return { run: (values) => prepared.run(values) }
}
