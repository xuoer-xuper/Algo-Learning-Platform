import type Database from 'better-sqlite3'
import { eq, getTableColumns, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../src/main/db/client'
import { siteConfigs } from '../../src/main/db/schema'
import type { SiteConfigData, SiteConfigRow } from '../../electron/db/repositories/site/types'
import type { DataTable } from '../../src/shared/types/data'

// Independent original UPDATE/current service/A6a detail/mapper/import from Git476444a.
export type OriginalUpdateValues = {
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

export type SiteDetailDatabaseRow = Omit<
  typeof siteConfigs.$inferSelect,
  'created_at' | 'updated_at' | 'deleted_at'
> & {
  created_at: number
  updated_at: number
  deleted_at: number | null
}

// Even discarded timestamps must bypass Date decoding before service mapping.
const siteColumns = {
  ...getTableColumns(siteConfigs),
  created_at: sql<number>`${siteConfigs.created_at}`,
  updated_at: sql<number>`${siteConfigs.updated_at}`,
  deleted_at: sql<number | null>`${siteConfigs.deleted_at}`,
}

export function findSiteDetailRow(
  db: Database.Database,
  id: string,
): SiteDetailDatabaseRow | undefined {
  return createDrizzleClient(db)
    .select(siteColumns)
    .from(siteConfigs)
    .where(eq(siteConfigs.id, sql.placeholder('id')))
    .prepare()
    .get({ id })
}

function rowToSite(row: SiteConfigRow): SiteConfigData {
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

export const ORIGINAL_UPDATE_SQL = `
    UPDATE site_configs SET
      name = ?, domains_json = ?, home_url = ?, enabled = ?,
      problem_url_patterns_json = ?, submit_url_patterns_json = ?,
      login_url_patterns_json = ?, login_username_selectors_json = ?, login_password_selectors_json = ?,
      cookie_policy = ?, adapter = ?, updated_at = ?
    WHERE id = ?
  `

export function oldPrepareSiteUpdate(db: Database.Database): {
  run(values: OriginalUpdateValues): Database.RunResult
} {
  const prepared = db.prepare(ORIGINAL_UPDATE_SQL)
  return {
    run: (values) =>
      prepared.run(
        values.name,
        values.domainsJson,
        values.homeUrl,
        values.enabled,
        values.problemUrlPatternsJson,
        values.submitUrlPatternsJson,
        values.loginUrlPatternsJson,
        values.loginUsernameSelectorsJson,
        values.loginPasswordSelectorsJson,
        values.cookiePolicy,
        values.adapter,
        values.now,
        values.id,
      ),
  }
}

export function createOriginalSiteService(deps: {
  getDb: () => Database.Database
  nowMillis: () => number
  emitDataChanged: (tables: readonly DataTable[]) => void
}) {
  const { getDb, nowMillis, emitDataChanged } = deps

  function getSiteById(id: string): SiteConfigData | null {
    const db = getDb()
    const row = findSiteDetailRow(db, id)
    if (!row) return null
    const storedId = row.id
    if (storedId === null) throw new Error('Site detail equality query returned a null id')
    return rowToSite({ ...row, id: storedId })
  }

  function updateSite(id: string, data: Partial<SiteConfigData>): boolean {
    const db = getDb()
    const now = nowMillis()
    const existing = getSiteById(id)
    if (!existing) return false

    const merged = { ...existing, ...data }

    db.prepare(
      `
      UPDATE site_configs SET
        name = ?, domains_json = ?, home_url = ?, enabled = ?,
        problem_url_patterns_json = ?, submit_url_patterns_json = ?,
        login_url_patterns_json = ?, login_username_selectors_json = ?, login_password_selectors_json = ?,
        cookie_policy = ?, adapter = ?, updated_at = ?
      WHERE id = ?
    `,
    ).run(
      merged.name,
      JSON.stringify(merged.domains),
      merged.homeUrl,
      merged.enabled ? 1 : 0,
      merged.problemUrlPatterns ? JSON.stringify(merged.problemUrlPatterns) : null,
      merged.submitUrlPatterns ? JSON.stringify(merged.submitUrlPatterns) : null,
      merged.loginUrlPatterns ? JSON.stringify(merged.loginUrlPatterns) : null,
      merged.loginUsernameSelectors ? JSON.stringify(merged.loginUsernameSelectors) : null,
      merged.loginPasswordSelectors ? JSON.stringify(merged.loginPasswordSelectors) : null,
      merged.cookiePolicy ?? null,
      merged.adapter ?? null,
      now,
      id,
    )

    emitDataChanged(['sites'])
    return true
  }

  return { getSiteById, updateSite }
}

export function createOriginalImportCaller(deps: {
  createSite: (data: Omit<SiteConfigData, 'isBuiltin'>) => string
  getSiteById: (id: string) => SiteConfigData | null
  updateSite: (id: string, data: Partial<SiteConfigData>) => boolean
}) {
  const { createSite, getSiteById, updateSite } = deps

  function confirmImportSites(
    sites: SiteConfigData[],
    overwriteIds: string[],
  ): { imported: number; overwritten: number } {
    let imported = 0
    let overwritten = 0

    for (const site of sites) {
      const isOverwrite = overwriteIds.includes(site.id)
      if (isOverwrite) {
        if (getSiteById(site.id)?.isBuiltin) continue
        const ok = updateSite(site.id, site)
        if (ok) overwritten++
      } else {
        try {
          createSite(site)
          imported++
        } catch {
          // Duplicate custom site imports are skipped so one bad item does not abort the whole import.
        }
      }
    }

    return { imported, overwritten }
  }

  return confirmImportSites
}
