import { getDb } from '../../connection'
import type { UserScript, UserScriptRead, UserScriptRow } from './types'
import { normalizeUserScriptRow } from './rowMapper'
import { findUserScriptByIdRow, findUserScriptByIdentityRow } from './detail'

export function getAllScripts(): UserScript[] {
  const db = getDb()
  const rows = db
    .prepare(
      `
    SELECT * FROM user_scripts
    WHERE deleted_at IS NULL
    ORDER BY created_at ASC, id ASC
  `,
    )
    .all() as UserScriptRow[]
  return rows.map<UserScript>(normalizeUserScriptRow)
}

export function getEnabledScripts(): UserScript[] {
  const db = getDb()
  const rows = db
    .prepare(
      `
    SELECT * FROM user_scripts
    WHERE enabled = 1 AND deleted_at IS NULL
    ORDER BY created_at ASC, id ASC
  `,
    )
    .all() as UserScriptRow[]
  return rows.map<UserScript>(normalizeUserScriptRow)
}

export function getScriptById(id: string): UserScript | null {
  const db = getDb()
  const row = findUserScriptByIdRow(db, id)
  if (!row) return null
  const storedId = row.id
  if (storedId === null) throw new Error('User script detail equality query returned a null id')
  return normalizeUserScriptRow({ ...row, id: storedId })
}

export function getScriptByIdentity(
  namespace: string | null,
  identityName: string,
): UserScriptRead | null {
  const db = getDb()
  const row = findUserScriptByIdentityRow(db, namespace, identityName)
  return row ? normalizeUserScriptRow(row) : null
}

export function getLegacyScriptByIdentityName(identityName: string): UserScriptRead | null {
  return getScriptByIdentity(null, identityName)
}
