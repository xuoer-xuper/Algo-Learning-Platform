import type Database from 'better-sqlite3'
import { asc, desc, getTableColumns, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { siteConfigs } from '../../../../src/main/db/schema'

export type SiteListDatabaseRow = Omit<
  typeof siteConfigs.$inferSelect,
  'created_at' | 'updated_at' | 'deleted_at'
> & {
  created_at: number
  updated_at: number
  deleted_at: number | null
}

// Lists materialize every column before the mapper, including discarded times.
const siteColumns = {
  ...getTableColumns(siteConfigs),
  created_at: sql<number>`${siteConfigs.created_at}`,
  updated_at: sql<number>`${siteConfigs.updated_at}`,
  deleted_at: sql<number | null>`${siteConfigs.deleted_at}`,
}

export function listAllSiteRows(db: Database.Database): SiteListDatabaseRow[] {
  return createDrizzleClient(db)
    .select(siteColumns)
    .from(siteConfigs)
    .orderBy(desc(siteConfigs.is_builtin), asc(siteConfigs.name))
    .prepare()
    .all()
}

export function listEnabledSiteRows(db: Database.Database): SiteListDatabaseRow[] {
  return createDrizzleClient(db)
    .select(siteColumns)
    .from(siteConfigs)
    .where(sql`${siteConfigs.enabled} = 1`)
    .orderBy(asc(siteConfigs.name))
    .prepare()
    .all()
}
