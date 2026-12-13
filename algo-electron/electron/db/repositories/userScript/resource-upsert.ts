import type Database from 'better-sqlite3'
import { and, eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScriptResources } from '../../../../src/main/db/schema'

type IdentityRow = Pick<typeof userScriptResources.$inferSelect, 'id'>
type ResourceValues = {
  declarationOrder: number
  sourceUrl: string
  content: Uint8Array | null
  contentEncoding: string
  contentType: string | null
  integrity: string | null
  fetchedAt: number | null
  now: number
}

// Each factory prepares eagerly on the supplied handle, so the wrapper keeps the original
// order: the statement is prepared before the row/input properties used as bindings are read.
// Placeholders are wrapped in sql`` so timestamps and BLOBs are bound as the raw values.

export function prepareFindUserScriptResourceIdentityRow(db: Database.Database): {
  get(values: { scriptId: string; kind: string; key: string }): IdentityRow | undefined
} {
  const prepared = createDrizzleClient(db)
    .select({ id: userScriptResources.id })
    .from(userScriptResources)
    .where(
      and(
        eq(userScriptResources.script_id, sql.placeholder('scriptId')),
        eq(userScriptResources.resource_kind, sql.placeholder('kind')),
        eq(userScriptResources.resource_key, sql.placeholder('key')),
      ),
    )
    .prepare()
  return { get: (values) => prepared.get(values) }
}

export function prepareUpdateUserScriptResourceRow(db: Database.Database): {
  run(values: ResourceValues & { id: string | null }): Database.RunResult
} {
  const prepared = createDrizzleClient(db)
    .update(userScriptResources)
    .set({
      declaration_order: sql`${sql.placeholder('declarationOrder')}`,
      source_url: sql`${sql.placeholder('sourceUrl')}`,
      content_blob: sql`${sql.placeholder('content')}`,
      content_encoding: sql`${sql.placeholder('contentEncoding')}`,
      content_type: sql`${sql.placeholder('contentType')}`,
      integrity: sql`${sql.placeholder('integrity')}`,
      fetched_at: sql`${sql.placeholder('fetchedAt')}`,
      updated_at: sql`${sql.placeholder('now')}`,
    })
    .where(eq(userScriptResources.id, sql.placeholder('id')))
    .prepare()
  return { run: (values) => prepared.run(values) }
}

export function prepareInsertUserScriptResourceRow(db: Database.Database): {
  run(
    values: ResourceValues & { id: string; scriptId: string; kind: string; key: string },
  ): Database.RunResult
} {
  const prepared = createDrizzleClient(db)
    .insert(userScriptResources)
    .values({
      id: sql`${sql.placeholder('id')}`,
      script_id: sql`${sql.placeholder('scriptId')}`,
      resource_kind: sql`${sql.placeholder('kind')}`,
      resource_key: sql`${sql.placeholder('key')}`,
      declaration_order: sql`${sql.placeholder('declarationOrder')}`,
      source_url: sql`${sql.placeholder('sourceUrl')}`,
      content_blob: sql`${sql.placeholder('content')}`,
      content_encoding: sql`${sql.placeholder('contentEncoding')}`,
      content_type: sql`${sql.placeholder('contentType')}`,
      integrity: sql`${sql.placeholder('integrity')}`,
      fetched_at: sql`${sql.placeholder('fetchedAt')}`,
      created_at: sql`${sql.placeholder('now')}`,
      updated_at: sql`${sql.placeholder('now')}`,
    })
    .prepare()
  return { run: (values) => prepared.run(values) }
}
