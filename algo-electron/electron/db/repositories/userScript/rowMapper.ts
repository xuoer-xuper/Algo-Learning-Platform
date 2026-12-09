import type { UserScript, UserScriptRead, UserScriptReadRow, UserScriptRow } from './types'

export function normalizeUserScriptRow(row: UserScriptRow): UserScript
export function normalizeUserScriptRow(row: UserScriptReadRow): UserScriptRead
export function normalizeUserScriptRow(row: UserScriptReadRow): UserScriptRead {
  const { enabled, auto_update_enabled: autoUpdateEnabled, noframes, ...rest } = row
  return {
    ...rest,
    enabled: enabled === 1,
    auto_update_enabled: autoUpdateEnabled === 1,
    noframes: noframes === 1,
  }
}
