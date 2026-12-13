import type Database from 'better-sqlite3'
import { eq, getTableColumns, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { siteConfigs } from '../../../../src/main/db/schema'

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
