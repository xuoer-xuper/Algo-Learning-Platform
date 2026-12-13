import type Database from 'better-sqlite3'
import { and, asc, eq, getTableColumns, isNull, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScripts } from '../../../../src/main/db/schema'
import type { UserScriptDetailDatabaseRow } from './detail'

// Keep frozen030 column order and native timestamp scalars before flag mapping.
const scriptColumns = {
  ...getTableColumns(userScripts),
  created_at: sql<number>`${userScripts.created_at}`,
  updated_at: sql<number>`${userScripts.updated_at}`,
  deleted_at: sql<number | null>`${userScripts.deleted_at}`,
}

export function listUserScriptRows(db: Database.Database): UserScriptDetailDatabaseRow[] {
  return createDrizzleClient(db)
    .select(scriptColumns)
    .from(userScripts)
    .where(isNull(userScripts.deleted_at))
    .orderBy(asc(userScripts.created_at), asc(userScripts.id))
    .prepare()
    .all()
}

export function listEnabledUserScriptRows(db: Database.Database): UserScriptDetailDatabaseRow[] {
  return createDrizzleClient(db)
    .select(scriptColumns)
    .from(userScripts)
    .where(and(eq(userScripts.enabled, sql`1`), isNull(userScripts.deleted_at)))
    .orderBy(asc(userScripts.created_at), asc(userScripts.id))
    .prepare()
    .all()
}
