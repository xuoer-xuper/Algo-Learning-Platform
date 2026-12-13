import type Database from 'better-sqlite3'
import { and, eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScriptValues } from '../../../../src/main/db/schema'

export function findUserScriptValueIdentityRow(
  db: Database.Database,
  scriptId: string,
  key: string,
): Pick<typeof userScriptValues.$inferSelect, 'id'> | undefined {
  return createDrizzleClient(db)
    .select({ id: userScriptValues.id })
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

export function prepareUpdateUserScriptValueRow(db: Database.Database): {
  run(values: { valueJson: string; now: number; id: string | null }): Database.RunResult
} {
  const prepared = createDrizzleClient(db)
    .update(userScriptValues)
    .set({
      value_json: sql`${sql.placeholder('valueJson')}`,
      updated_at: sql`${sql.placeholder('now')}`,
    })
    .where(eq(userScriptValues.id, sql.placeholder('id')))
    .prepare()
  return { run: (values) => prepared.run(values) }
}

export function prepareInsertUserScriptValueRow(db: Database.Database): {
  run(values: {
    id: string
    scriptId: string
    key: string
    valueJson: string
    now: number
  }): Database.RunResult
} {
  const prepared = createDrizzleClient(db)
    .insert(userScriptValues)
    .values({
      id: sql`${sql.placeholder('id')}`,
      script_id: sql`${sql.placeholder('scriptId')}`,
      value_key: sql`${sql.placeholder('key')}`,
      value_json: sql`${sql.placeholder('valueJson')}`,
      created_at: sql`${sql.placeholder('now')}`,
      updated_at: sql`${sql.placeholder('now')}`,
    })
    .prepare()
  return { run: (values) => prepared.run(values) }
}
