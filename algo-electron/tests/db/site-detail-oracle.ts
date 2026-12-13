import type Database from 'better-sqlite3'

// Frozen SELECT and mapper from cc5bb64; no production query/mapper/type imports.
interface OriginalSiteRow {
  id: string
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

export function oldFindSiteDetailRow(
  db: Database.Database,
  id: string,
): OriginalSiteRow | undefined {
  return db.prepare<[string], OriginalSiteRow>('SELECT * FROM site_configs WHERE id = ?').get(id)
}

export function createSiteDetailOracle(deps: { getDb: () => Database.Database }) {
  const { getDb } = deps

  function getSiteById(id: string) {
    const db = getDb()
    const row = oldFindSiteDetailRow(db, id)
    return row ? rowToSite(row) : null
  }

  function rowToSite(row: OriginalSiteRow) {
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

  return { getSiteById }
}
