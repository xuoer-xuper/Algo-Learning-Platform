import type Database from 'better-sqlite3'
import { and, asc, eq, getTableColumns, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScriptValues } from '../../../../src/main/db/schema'

export type UserScriptValueDatabaseRow = Omit<
  typeof userScriptValues.$inferSelect,
  'created_at' | 'updated_at'
> & {
  created_at: number
  updated_at: number
}

// Keep the complete frozen row and native timestamp scalars before JSON mapping.
const valueColumns = {
  ...getTableColumns(userScriptValues),
  created_at: sql<number>`${userScriptValues.created_at}`,
  updated_at: sql<number>`${userScriptValues.updated_at}`,
}

export function findUserScriptValueRow(
  db: Database.Database,
  scriptId: string,
  key: string,
): UserScriptValueDatabaseRow | undefined {
  return createDrizzleClient(db)
    .select(valueColumns)
    .from(userScriptValues)
    .where(
      and(
        eq(userScriptValues.script_id, sql.placeholder('scriptId')),
        eq(userScriptValues.value_key, sql.placeholder('key')),
      ),
    )
    .prepare()
    .get({ scriptId, key })
}

export function listUserScriptValueRows(
  db: Database.Database,
  scriptId: string,
): UserScriptValueDatabaseRow[] {
  return createDrizzleClient(db)
    .select(valueColumns)
    .from(userScriptValues)
    .where(eq(userScriptValues.script_id, sql.placeholder('scriptId')))
    .orderBy(asc(userScriptValues.value_key))
    .prepare()
    .all({ scriptId })
}
