import type Database from 'better-sqlite3'
import { and, eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { siteConfigs } from '../../../../src/main/db/schema'

export function toggleSiteRow(
  db: Database.Database,
  id: string,
  enabled: boolean,
  now: number,
): Database.RunResult {
  return createDrizzleClient(db)
    .update(siteConfigs)
    .set({
      enabled: sql`${sql.placeholder('enabled')}`,
      updated_at: sql`${sql.placeholder('now')}`,
    })
    .where(eq(siteConfigs.id, sql.placeholder('id')))
    .prepare()
    .run({ enabled: enabled ? 1 : 0, now, id })
}

export function deleteCustomSiteRow(db: Database.Database, id: string): Database.RunResult {
  return createDrizzleClient(db)
    .delete(siteConfigs)
    .where(and(eq(siteConfigs.id, sql.placeholder('id')), eq(siteConfigs.is_builtin, sql`0`)))
    .prepare()
    .run({ id })
}
