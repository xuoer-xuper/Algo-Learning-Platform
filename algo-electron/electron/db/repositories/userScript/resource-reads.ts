import type Database from 'better-sqlite3'
import { and, asc, eq, getTableColumns, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScriptResources } from '../../../../src/main/db/schema'

export type UserScriptResourceKind = 'require' | 'resource'
export type UserScriptResourceEncoding = 'binary' | 'utf8'

export type UserScriptResourceDatabaseRow = Omit<
  typeof userScriptResources.$inferSelect,
  'resource_kind' | 'content_blob' | 'content_encoding' | 'fetched_at' | 'created_at' | 'updated_at'
> & {
  resource_kind: UserScriptResourceKind
  content_blob: Uint8Array | null
  content_encoding: UserScriptResourceEncoding
  fetched_at: number | null
  created_at: number
  updated_at: number
}

// Keep the frozen field order and native BLOB/time cells without decoding or copying.
const resourceColumns = {
  ...getTableColumns(userScriptResources),
  resource_kind: sql<UserScriptResourceKind>`${userScriptResources.resource_kind}`,
  content_blob: sql<Uint8Array | null>`${userScriptResources.content_blob}`,
  content_encoding: sql<UserScriptResourceEncoding>`${userScriptResources.content_encoding}`,
  fetched_at: sql<number | null>`${userScriptResources.fetched_at}`,
  created_at: sql<number>`${userScriptResources.created_at}`,
  updated_at: sql<number>`${userScriptResources.updated_at}`,
}

export function listUserScriptResourceRows(
  db: Database.Database,
  scriptId: string,
): UserScriptResourceDatabaseRow[] {
  return createDrizzleClient(db)
    .select(resourceColumns)
    .from(userScriptResources)
    .where(eq(userScriptResources.script_id, sql.placeholder('scriptId')))
    .orderBy(
      asc(userScriptResources.resource_kind),
      asc(userScriptResources.declaration_order),
      asc(userScriptResources.id),
    )
    .prepare()
    .all({ scriptId })
}

export function listUserScriptResourceRowsByKind(
  db: Database.Database,
  scriptId: string,
  kind: UserScriptResourceKind,
): UserScriptResourceDatabaseRow[] {
  return createDrizzleClient(db)
    .select(resourceColumns)
    .from(userScriptResources)
    .where(
      and(
        eq(userScriptResources.script_id, sql.placeholder('scriptId')),
        eq(userScriptResources.resource_kind, sql.placeholder('kind')),
      ),
    )
    .orderBy(asc(userScriptResources.declaration_order), asc(userScriptResources.id))
    .prepare()
    .all({ scriptId, kind })
}
