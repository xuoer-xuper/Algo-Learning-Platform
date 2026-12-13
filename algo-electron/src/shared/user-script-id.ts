// Match scripts IPC actions only; runtime and script-site bindings keep their own rules.
export function isUserScriptId(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 400) return false
  // Zod's 200-character bound counts code points, rather than UTF-16 units.
  return /\S/.test(value) && (value.length <= 200 || Array.from(value).length <= 200)
}

// Anonymous positions are render-only keys, never durable identities or operation IDs.
export function userScriptListKey(id: string | null, index: number): string {
  return JSON.stringify(id === null ? ['anonymous-user-script', index] : ['user-script-id', id])
}

export function userScriptIdReason(id: string | null): string {
  return id === null
    ? '脚本 ID 缺失，当前不会执行或检查更新，也无法配置、启停或移除；可重新导入并另存为本地副本。'
    : '脚本 ID 无效，无法配置、启停或移除。'
}
