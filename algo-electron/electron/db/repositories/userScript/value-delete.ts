import type Database from 'better-sqlite3'
import { and, eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScriptValues } from '../../../../src/main/db/schema'

export function deleteUserScriptValueRow(
  db: Database.Database,
  scriptId: string,
  key: string,
): Database.RunResult {
  return createDrizzleClient(db)
    .delete(userScriptValues)
    .where(
      and(
        eq(userScriptValues.script_id, sql.placeholder('scriptId')),
        eq(userScriptValues.value_key, sql.placeholder('key')),
      ),
    )
    .prepare()
    .run({ scriptId, key })
}
