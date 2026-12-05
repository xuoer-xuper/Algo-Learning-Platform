import type Database from 'better-sqlite3'
import { eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScripts } from '../../../../src/main/db/schema'

export function deleteUserScriptRow(db: Database.Database, id: string): Database.RunResult {
  return createDrizzleClient(db)
    .delete(userScripts)
    .where(eq(userScripts.id, sql.placeholder('id')))
    .prepare()
    .run({ id })
}
