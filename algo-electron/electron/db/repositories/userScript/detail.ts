import type Database from 'better-sqlite3'
import { and, eq, getTableColumns, isNull, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScripts } from '../../../../src/main/db/schema'

export type UserScriptDetailDatabaseRow = Omit<
  typeof userScripts.$inferSelect,
  'created_at' | 'updated_at' | 'deleted_at'
> & {
  created_at: number
  updated_at: number
  deleted_at: number | null
}

// Preserve native timestamp scalars in the complete row before mapping flags.
const scriptColumns = {
  ...getTableColumns(userScripts),
  created_at: sql<number>`${userScripts.created_at}`,
  updated_at: sql<number>`${userScripts.updated_at}`,
  deleted_at: sql<number | null>`${userScripts.deleted_at}`,
}

export function findUserScriptByIdRow(
  db: Database.Database,
  id: string,
): UserScriptDetailDatabaseRow | undefined {
  return createDrizzleClient(db)
    .select(scriptColumns)
    .from(userScripts)
    .where(and(eq(userScripts.id, sql.placeholder('id')), isNull(userScripts.deleted_at)))
    .prepare()
    .get({ id })
}

export function findUserScriptByIdentityRow(
  db: Database.Database,
  namespace: string | null,
  identityName: string,
): UserScriptDetailDatabaseRow | undefined {
  const query = createDrizzleClient(db).select(scriptColumns).from(userScripts)
  if (namespace === null) {
    return query
      .where(
        and(
          isNull(userScripts.namespace),
          eq(userScripts.identity_name, sql.placeholder('identityName')),
          isNull(userScripts.deleted_at),
        ),
      )
      .prepare()
      .get({ identityName })
  }
  return query
    .where(
      and(
        eq(userScripts.namespace, sql.placeholder('namespace')),
        eq(userScripts.identity_name, sql.placeholder('identityName')),
        isNull(userScripts.deleted_at),
      ),
    )
    .prepare()
    .get({ namespace, identityName })
}
