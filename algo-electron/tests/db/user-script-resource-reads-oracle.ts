import type Database from 'better-sqlite3'

// Frozen public types, full list wrapper and exact SQL from A7j integration
// e74aa625451345813c64fda34088daf48279ab29, runtime repository blob
// e6e66fac2dfe1ba9ad5dc641e11d273f52bb251d. No candidate or schema imports.
// The original interface/wrapper deliberately retain their inaccurate nonnull id.
export type UserScriptResourceKind = 'require' | 'resource'
export type UserScriptResourceEncoding = 'binary' | 'utf8'

export interface UserScriptResource {
  id: string
  script_id: string
  resource_kind: UserScriptResourceKind
  resource_key: string
  declaration_order: number
  source_url: string
  content_blob: Uint8Array | null
  content_encoding: UserScriptResourceEncoding
  content_type: string | null
  integrity: string | null
  fetched_at: number | null
  created_at: number
  updated_at: number
}

export interface UserScriptResourceWriteInput {
  scriptId: string
  kind: UserScriptResourceKind
  key: string
  declarationOrder: number
  sourceUrl: string
  content?: Uint8Array | null
  contentEncoding?: UserScriptResourceEncoding
  contentType?: string | null
  integrity?: string | null
  fetchedAt?: number | null
}

// Explicit-handle oracle probes admit NULL IDs already returned by SQLite.
export type OriginalUserScriptResourceRow = Omit<UserScriptResource, 'id'> & {
  id: string | null
}

export function oldListUserScriptResourceRows(
  db: Database.Database,
  scriptId: string,
): OriginalUserScriptResourceRow[] {
  return db
    .prepare<[string], OriginalUserScriptResourceRow>(
      `
        SELECT * FROM user_script_resources
        WHERE script_id = ?
        ORDER BY resource_kind ASC, declaration_order ASC, id ASC
      `,
    )
    .all(scriptId)
}

export function oldListUserScriptResourceRowsByKind(
  db: Database.Database,
  scriptId: string,
  kind: UserScriptResourceKind,
): OriginalUserScriptResourceRow[] {
  return db
    .prepare<[string, UserScriptResourceKind], OriginalUserScriptResourceRow>(
      `
        SELECT * FROM user_script_resources
        WHERE script_id = ? AND resource_kind = ?
        ORDER BY declaration_order ASC, id ASC
      `,
    )
    .all(scriptId, kind)
}

export function createUserScriptResourceReadsOracle(deps: { getDb: () => Database.Database }) {
  const { getDb } = deps

  function listUserScriptResources(
    scriptId: string,
    kind?: UserScriptResourceKind,
  ): UserScriptResource[] {
    const rows = kind
      ? getDb()
          .prepare(
            `
        SELECT * FROM user_script_resources
        WHERE script_id = ? AND resource_kind = ?
        ORDER BY declaration_order ASC, id ASC
      `,
          )
          .all(scriptId, kind)
      : getDb()
          .prepare(
            `
        SELECT * FROM user_script_resources
        WHERE script_id = ?
        ORDER BY resource_kind ASC, declaration_order ASC, id ASC
      `,
          )
          .all(scriptId)
    return rows as UserScriptResource[]
  }

  return { listUserScriptResources }
}
