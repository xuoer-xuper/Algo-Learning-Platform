import type Database from 'better-sqlite3'
import type { SiteConfigData } from '../../electron/db/repositories/site/types'
import type { DataTable } from '../../src/shared/types/data'

// Independent original INSERT and complete create/import bodies from integrated 1d9b093.
export type OriginalCreateValues = {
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

export function oldPrepareCreateSiteInsert(db: Database.Database): {
  run(values: OriginalCreateValues): Database.RunResult
} {
  const prepared = db.prepare(`
    INSERT INTO site_configs (id, name, domains_json, home_url, enabled, problem_url_patterns_json, submit_url_patterns_json, login_url_patterns_json, login_username_selectors_json, login_password_selectors_json, cookie_policy, adapter, is_builtin, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `)
  return {
    run(values) {
      return prepared.run(
        values.id,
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
        values.now,
      )
    },
  }
}

export function createOldSiteService(deps: {
  getDb: () => Database.Database
  nowMillis: () => number
  crypto: { randomUUID: () => string }
  emitDataChanged: (tables: readonly DataTable[]) => void
}): (data: Omit<SiteConfigData, 'isBuiltin'>) => string {
  const { getDb, nowMillis, crypto, emitDataChanged } = deps

  function createSite(data: Omit<SiteConfigData, 'isBuiltin'>): string {
    const db = getDb()
    const now = nowMillis()
    const id = data.id || crypto.randomUUID()

    db.prepare(
      `
      INSERT INTO site_configs (id, name, domains_json, home_url, enabled, problem_url_patterns_json, submit_url_patterns_json, login_url_patterns_json, login_username_selectors_json, login_password_selectors_json, cookie_policy, adapter, is_builtin, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `,
    ).run(
      id,
      data.name,
      JSON.stringify(data.domains),
      data.homeUrl,
      data.enabled ? 1 : 0,
      data.problemUrlPatterns ? JSON.stringify(data.problemUrlPatterns) : null,
      data.submitUrlPatterns ? JSON.stringify(data.submitUrlPatterns) : null,
      data.loginUrlPatterns ? JSON.stringify(data.loginUrlPatterns) : null,
      data.loginUsernameSelectors ? JSON.stringify(data.loginUsernameSelectors) : null,
      data.loginPasswordSelectors ? JSON.stringify(data.loginPasswordSelectors) : null,
      data.cookiePolicy ?? null,
      data.adapter ?? null,
      now,
      now,
    )

    emitDataChanged(['sites'])
    return id
  }

  return createSite
}

export function createOriginalImportCaller(deps: {
  createSite: (data: Omit<SiteConfigData, 'isBuiltin'>) => string
  getSiteById: (id: string) => SiteConfigData | null
  updateSite: (id: string, data: Partial<SiteConfigData>) => boolean
}): (sites: SiteConfigData[], overwriteIds: string[]) => { imported: number; overwritten: number } {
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
