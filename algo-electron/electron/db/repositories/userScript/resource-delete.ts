import type Database from 'better-sqlite3'
import { eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScriptResources } from '../../../../src/main/db/schema'

export function deleteUserScriptResourceRows(
  db: Database.Database,
  scriptId: string,
): Database.RunResult {
  return createDrizzleClient(db)
    .delete(userScriptResources)
    .where(eq(userScriptResources.script_id, sql.placeholder('scriptId')))
    .prepare()
    .run({ scriptId })
}
