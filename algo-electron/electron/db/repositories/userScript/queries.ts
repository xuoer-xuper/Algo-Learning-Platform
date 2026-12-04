import { getDb } from '../../connection'
import type { UserScript, UserScriptRead } from './types'
import { normalizeUserScriptRow } from './rowMapper'
import { findUserScriptByIdRow, findUserScriptByIdentityRow } from './detail'
import { listUserScriptRows, listEnabledUserScriptRows } from './lists'

export function getAllScripts(): UserScriptRead[] {
  const db = getDb()
  const rows = listUserScriptRows(db)
  return rows.map<UserScriptRead>(normalizeUserScriptRow)
}

export function getEnabledScripts(): UserScriptRead[] {
  const db = getDb()
  const rows = listEnabledUserScriptRows(db)
  return rows.map<UserScriptRead>(normalizeUserScriptRow)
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
