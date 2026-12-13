import crypto from 'node:crypto'
import { getDb } from '../connection'
import { nowMillis } from '../../shared/time'
import { emitDataChanged } from '../../shared/dataEvents'
import { deleteUserScriptValueRow } from './userScript/value-delete'
import { deleteUserScriptResourceRows } from './userScript/resource-delete'
import {
  findUserScriptValueIdentityRow,
  prepareInsertUserScriptValueRow,
  prepareUpdateUserScriptValueRow,
} from './userScript/value-set'
import {
  findUserScriptValueRow,
  listUserScriptValueRows,
  type UserScriptValueDatabaseRow,
} from './userScript/value-reads'
import {
  listUserScriptResourceRows,
  listUserScriptResourceRowsByKind,
  type UserScriptResourceDatabaseRow as UserScriptResource,
  type UserScriptResourceEncoding,
  type UserScriptResourceKind,
} from './userScript/resource-reads'
import {
  prepareFindUserScriptResourceIdentityRow,
  prepareInsertUserScriptResourceRow,
  prepareUpdateUserScriptResourceRow,
} from './userScript/resource-upsert'

export type {
  UserScriptResourceKind,
  UserScriptResourceEncoding,
  UserScriptResourceDatabaseRow as UserScriptResource,
} from './userScript/resource-reads'
export type UserScriptUpdateStatus = 'idle' | 'checking' | 'current' | 'available' | 'error'

type UserScriptValueRow = UserScriptValueDatabaseRow

export interface UserScriptValue extends Omit<UserScriptValueRow, 'value_json'> {
  value: unknown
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

export interface UserScriptHostPermission {
  id: string
  script_id: string
  host_pattern: string
  granted_at: number
  last_used_at: number | null
  revoked_at: number | null
}

export interface UserScriptUpdateState {
  script_id: string
  last_checked_at: number | null
  next_check_at: number | null
  etag: string | null
  last_modified: string | null
  available_version: string | null
  status: UserScriptUpdateStatus
  last_error: string | null
  updated_at: number
}

export interface UserScriptUpdateStateInput {
  scriptId: string
  lastCheckedAt?: number | null
  nextCheckAt?: number | null
  etag?: string | null
  lastModified?: string | null
  availableVersion?: string | null
  status?: UserScriptUpdateStatus
  lastError?: string | null
}

export function setUserScriptValue(scriptId: string, key: string, value: unknown): string | null {
  const normalizedScriptId = requireNonEmpty(scriptId, 'scriptId')
  const normalizedKey = requireNonEmpty(key, 'key')
  const valueJson = serializeJson(value)
  const db = getDb()
  const now = nowMillis()
  const existing = findUserScriptValueIdentityRow(db, normalizedScriptId, normalizedKey)

  if (existing) {
    prepareUpdateUserScriptValueRow(db).run({ valueJson, now, id: existing.id })
    emitDataChanged(['scripts'])
    return existing.id
  }

  const id = crypto.randomUUID()
  prepareInsertUserScriptValueRow(db).run({
    id,
    scriptId: normalizedScriptId,
    key: normalizedKey,
    valueJson,
    now,
  })
  emitDataChanged(['scripts'])
  return id
}

export function getUserScriptValue(scriptId: string, key: string): UserScriptValue | null {
  const row = findUserScriptValueRow(getDb(), scriptId, key)
  return row ? normalizeValue(row) : null
}

export function listUserScriptValues(scriptId: string): UserScriptValue[] {
  const rows = listUserScriptValueRows(getDb(), scriptId)
  return rows.map(normalizeValue)
}

export function deleteUserScriptValue(scriptId: string, key: string): boolean {
  const result = deleteUserScriptValueRow(getDb(), scriptId, key)
  if (result.changes > 0) emitDataChanged(['scripts'])
  return result.changes > 0
}

// Returns null only when a legacy row with a NULL child ID already occupies this identity.
export function upsertUserScriptResource(input: UserScriptResourceWriteInput): string | null {
  const scriptId = requireNonEmpty(input.scriptId, 'scriptId')
  const key = requireNonEmpty(input.key, 'key')
  const sourceUrl = requireNonEmpty(input.sourceUrl, 'sourceUrl')
  if (!Number.isSafeInteger(input.declarationOrder) || input.declarationOrder < 0) {
    throw new TypeError('Userscript resource declarationOrder must be a non-negative integer')
  }

  const db = getDb()
  const now = nowMillis()
  const existing = prepareFindUserScriptResourceIdentityRow(db).get({
    scriptId,
    kind: input.kind,
    key,
  })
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
    prepareUpdateUserScriptResourceRow(db).run({
      declarationOrder: values[0],
      sourceUrl: values[1],
      content: values[2],
      contentEncoding: values[3],
      contentType: values[4],
      integrity: values[5],
      fetchedAt: values[6],
      now: values[7],
      id: existing.id,
    })
    emitDataChanged(['scripts'])
    return existing.id
  }

  const id = crypto.randomUUID()
  prepareInsertUserScriptResourceRow(db).run({
    id,
    scriptId,
    kind: input.kind,
    key,
    declarationOrder: values[0],
    sourceUrl: values[1],
    content: values[2],
    contentEncoding: values[3],
    contentType: values[4],
    integrity: values[5],
    fetchedAt: values[6],
    now,
  })
  emitDataChanged(['scripts'])
  return id
}

export function listUserScriptResources(
  scriptId: string,
  kind?: UserScriptResourceKind,
): UserScriptResource[] {
  const rows = kind
    ? listUserScriptResourceRowsByKind(getDb(), scriptId, kind)
    : listUserScriptResourceRows(getDb(), scriptId)
  return rows
}

export function deleteUserScriptResources(scriptId: string): number {
  const result = deleteUserScriptResourceRows(getDb(), scriptId)
  if (result.changes > 0) emitDataChanged(['scripts'])
  return result.changes
}

export function replaceUserScriptResources(
  scriptId: string,
  resources: readonly Omit<UserScriptResourceWriteInput, 'scriptId'>[],
): void {
  const normalizedScriptId = requireNonEmpty(scriptId, 'scriptId')
  deleteUserScriptResources(normalizedScriptId)
  for (const resource of resources) {
    upsertUserScriptResource({ scriptId: normalizedScriptId, ...resource })
  }
}

export function grantUserScriptHost(scriptId: string, hostPattern: string): string {
  const normalizedScriptId = requireNonEmpty(scriptId, 'scriptId')
  const normalizedHost = normalizeHostPattern(hostPattern)
  const db = getDb()
  const now = nowMillis()
  const existing = db
    .prepare(
      `
    SELECT id FROM user_script_host_permissions
    WHERE script_id = ? AND host_pattern = ?
  `,
    )
    .get(normalizedScriptId, normalizedHost) as { id: string } | undefined

  if (existing) {
    db.prepare(
      `
      UPDATE user_script_host_permissions
      SET granted_at = ?, revoked_at = NULL
      WHERE id = ?
    `,
    ).run(now, existing.id)
    emitDataChanged(['scripts'])
    return existing.id
  }

  const id = crypto.randomUUID()
  db.prepare(
    `
    INSERT INTO user_script_host_permissions (
      id, script_id, host_pattern, granted_at, last_used_at, revoked_at
    ) VALUES (?, ?, ?, ?, NULL, NULL)
  `,
  ).run(id, normalizedScriptId, normalizedHost, now)
  emitDataChanged(['scripts'])
  return id
}

export function revokeUserScriptHost(scriptId: string, hostPattern: string): boolean {
  const result = getDb()
    .prepare(
      `
    UPDATE user_script_host_permissions
    SET revoked_at = ?
    WHERE script_id = ? AND host_pattern = ? AND revoked_at IS NULL
  `,
    )
    .run(nowMillis(), scriptId, normalizeHostPattern(hostPattern))
  if (result.changes > 0) emitDataChanged(['scripts'])
  return result.changes > 0
}

export function markUserScriptHostUsed(scriptId: string, hostPattern: string): boolean {
  const result = getDb()
    .prepare(
      `
    UPDATE user_script_host_permissions
    SET last_used_at = ?
    WHERE script_id = ? AND host_pattern = ? AND revoked_at IS NULL
  `,
    )
    .run(nowMillis(), scriptId, normalizeHostPattern(hostPattern))
  if (result.changes > 0) emitDataChanged(['scripts'])
  return result.changes > 0
}

export function hasUserScriptHostPermission(scriptId: string, hostPattern: string): boolean {
  return Boolean(
    getDb()
      .prepare(
        `
    SELECT 1 FROM user_script_host_permissions
    WHERE script_id = ? AND host_pattern = ? AND revoked_at IS NULL
  `,
      )
      .get(scriptId, normalizeHostPattern(hostPattern)),
  )
}

export function listUserScriptHostPermissions(scriptId: string): UserScriptHostPermission[] {
  return getDb()
    .prepare(
      `
    SELECT * FROM user_script_host_permissions
    WHERE script_id = ? AND revoked_at IS NULL
    ORDER BY host_pattern ASC
  `,
    )
    .all(scriptId) as UserScriptHostPermission[]
}

export function getUserScriptUpdateState(scriptId: string): UserScriptUpdateState | null {
  return (
    (getDb()
      .prepare(
        `
    SELECT * FROM user_script_update_state
    WHERE script_id = ?
  `,
      )
      .get(scriptId) as UserScriptUpdateState | undefined) ?? null
  )
}

export function upsertUserScriptUpdateState(input: UserScriptUpdateStateInput): void {
  const scriptId = requireNonEmpty(input.scriptId, 'scriptId')
  const existing = getUserScriptUpdateState(scriptId)
  const value = <T>(next: T | undefined, current: T | undefined, fallback: T): T =>
    next === undefined ? (current ?? fallback) : next
  const now = nowMillis()

  getDb()
    .prepare(
      `
    INSERT INTO user_script_update_state (
      script_id, last_checked_at, next_check_at, etag, last_modified,
      available_version, status, last_error, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(script_id) DO UPDATE SET
      last_checked_at = excluded.last_checked_at,
      next_check_at = excluded.next_check_at,
      etag = excluded.etag,
      last_modified = excluded.last_modified,
      available_version = excluded.available_version,
      status = excluded.status,
      last_error = excluded.last_error,
      updated_at = excluded.updated_at
  `,
    )
    .run(
      scriptId,
      value(input.lastCheckedAt, existing?.last_checked_at, null),
      value(input.nextCheckAt, existing?.next_check_at, null),
      value(input.etag, existing?.etag, null),
      value(input.lastModified, existing?.last_modified, null),
      value(input.availableVersion, existing?.available_version, null),
      value(input.status, existing?.status, 'idle'),
      value(input.lastError, existing?.last_error, null),
      now,
    )
  emitDataChanged(['scripts'])
}

function normalizeValue(row: UserScriptValueRow): UserScriptValue {
  const { value_json: valueJson, ...rest } = row
  return { ...rest, value: JSON.parse(valueJson) as unknown }
}

function serializeJson(value: unknown): string {
  const serialized = JSON.stringify(value)
  if (serialized === undefined) throw new TypeError('Userscript value must be JSON serializable')
  return serialized
}

function requireNonEmpty(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`Userscript runtime ${field} must be a non-empty string`)
  }
  return value
}

function normalizeHostPattern(value: string): string {
  return requireNonEmpty(value, 'hostPattern').trim().toLowerCase()
}
