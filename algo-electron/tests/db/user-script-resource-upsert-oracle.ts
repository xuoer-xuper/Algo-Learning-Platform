import type Database from 'better-sqlite3'
import type { UserScriptResourceWriteInput } from '../../electron/db/repositories/userScriptRuntimeRepository'
import type { DataTable } from '../../src/shared/types/data'

// Frozen SQL/full wrapper from the A7l-accepted source: squash a91bf5895ef1b52a6ffd1c4e95b40ba857d8ce81
// (PR #65), runtime repository blob d3c3a224b5c03f978b40f02152a39f670b49fc34.
// Independent historical behavior; no production helper, schema or query builder imports.
export function createUserScriptResourceUpsertOracle(deps: {
  getDb: () => Database.Database
  emitDataChanged: (tables: readonly DataTable[]) => void
  nowMillis: () => number
  randomUUID: () => string
}): { upsertUserScriptResource: (input: UserScriptResourceWriteInput) => string } {
  const { getDb, emitDataChanged, nowMillis, randomUUID } = deps

  function requireNonEmpty(value: string, field: string): string {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new TypeError(`Userscript runtime ${field} must be a non-empty string`)
    }
    return value
  }

  function upsertUserScriptResource(input: UserScriptResourceWriteInput): string {
    const scriptId = requireNonEmpty(input.scriptId, 'scriptId')
    const key = requireNonEmpty(input.key, 'key')
    const sourceUrl = requireNonEmpty(input.sourceUrl, 'sourceUrl')
    if (!Number.isSafeInteger(input.declarationOrder) || input.declarationOrder < 0) {
      throw new TypeError('Userscript resource declarationOrder must be a non-negative integer')
    }

    const db = getDb()
    const now = nowMillis()
    const existing = db
      .prepare(
        `
    SELECT id FROM user_script_resources
    WHERE script_id = ? AND resource_kind = ? AND resource_key = ?
  `,
      )
      .get(scriptId, input.kind, key) as { id: string } | undefined
    const content =
      input.content === undefined || input.content === null ? null : Buffer.from(input.content)
    const values = [
      input.declarationOrder,
      sourceUrl,
      content,
      input.contentEncoding ?? 'binary',
      input.contentType ?? null,
      input.integrity ?? null,
      input.fetchedAt ?? null,
      now,
    ] as const

    if (existing) {
      db.prepare(
        `
      UPDATE user_script_resources
      SET declaration_order = ?, source_url = ?, content_blob = ?,
          content_encoding = ?, content_type = ?, integrity = ?, fetched_at = ?, updated_at = ?
      WHERE id = ?
    `,
      ).run(...values, existing.id)
      emitDataChanged(['scripts'])
      return existing.id
    }

    const id = randomUUID()
    db.prepare(
      `
    INSERT INTO user_script_resources (
      id, script_id, resource_kind, resource_key, declaration_order,
      source_url, content_blob, content_encoding, content_type, integrity,
      fetched_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
    ).run(id, scriptId, input.kind, key, ...values.slice(0, 7), now, now)
    emitDataChanged(['scripts'])
    return id
  }

  return { upsertUserScriptResource }
}

// The exact text the migrated code must hand to the native driver. The focused and the
// native routing cases share this one copy; the normalized shapes drop parentheses and
// quoted identifiers, so only literal text can pin what the real handle received.
export const DRIZZLE_LOOKUP =
  'select "id" from "user_script_resources" where ("user_script_resources"."script_id" = ? and "user_script_resources"."resource_kind" = ? and "user_script_resources"."resource_key" = ?)'
export const DRIZZLE_UPDATE =
  'update "user_script_resources" set "declaration_order" = ?, "source_url" = ?, "content_blob" = ?, "content_encoding" = ?, "content_type" = ?, "integrity" = ?, "fetched_at" = ?, "updated_at" = ? where "user_script_resources"."id" = ?'
export const DRIZZLE_INSERT =
  'insert into "user_script_resources" ("id", "script_id", "resource_kind", "resource_key", "declaration_order", "source_url", "content_blob", "content_encoding", "content_type", "integrity", "fetched_at", "created_at", "updated_at") values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
