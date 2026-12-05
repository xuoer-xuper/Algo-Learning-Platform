import type Database from 'better-sqlite3'

// Frozen queries and mapper from 5c8b548 (also unchanged in fe63cc4).
// No production query, mapper, schema, or output-type imports.
export interface OriginalSiteListRow {
  id: string | null
  name: string
  domains_json: string
  home_url: string
  enabled: number
  problem_url_patterns_json: string | null
  submit_url_patterns_json: string | null
  cookie_policy: string | null
  adapter: string | null
  is_builtin: number
  created_at: number
  updated_at: number
  deleted_at: number | null
  login_url_patterns_json: string | null
  login_username_selectors_json: string | null
  login_password_selectors_json: string | null
}

export function oldListAllSiteRows(db: Database.Database): OriginalSiteListRow[] {
  return db
    .prepare<[], OriginalSiteListRow>(
      'SELECT * FROM site_configs ORDER BY is_builtin DESC, name ASC',
    )
    .all()
}

export function oldListEnabledSiteRows(db: Database.Database): OriginalSiteListRow[] {
  return db
    .prepare<[], OriginalSiteListRow>(
      'SELECT * FROM site_configs WHERE enabled = 1 ORDER BY name ASC',
    )
    .all()
}

export function createSiteListOracle(deps: { getDb: () => Database.Database }) {
  function getAllSites() {
    const db = deps.getDb()
    const rows = oldListAllSiteRows(db)
    return rows.map(rowToSite)
  }

  function getEnabledSites() {
    const db = deps.getDb()
    const rows = oldListEnabledSiteRows(db)
    return rows.map(rowToSite)
  }

  function rowToSite(row: OriginalSiteListRow) {
    return {
      id: row.id,
      name: row.name,
      domains: parseStringArray(row.domains_json),
      homeUrl: row.home_url,
      enabled: row.enabled === 1,
      problemUrlPatterns: row.problem_url_patterns_json
        ? parseStringArray(row.problem_url_patterns_json)
        : undefined,
      submitUrlPatterns: row.submit_url_patterns_json
        ? parseStringArray(row.submit_url_patterns_json)
        : undefined,
      loginUrlPatterns: row.login_url_patterns_json
        ? parseStringArray(row.login_url_patterns_json)
        : undefined,
      loginUsernameSelectors: row.login_username_selectors_json
        ? parseStringArray(row.login_username_selectors_json)
        : undefined,
      loginPasswordSelectors: row.login_password_selectors_json
        ? parseStringArray(row.login_password_selectors_json)
        : undefined,
      cookiePolicy: row.cookie_policy ?? undefined,
      adapter: row.adapter ?? undefined,
      isBuiltin: row.is_builtin === 1,
    }
  }

  function parseStringArray(json: string): string[] {
    const parsed: unknown = JSON.parse(json)
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string')
      : []
  }

  return { getAllSites, getEnabledSites }
}
