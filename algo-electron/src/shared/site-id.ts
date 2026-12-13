// Match the unchanged sites/cookies IPC schemas; script bindings have their own rule.
export function isSiteId(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 400) return false
  // Zod counts code points; at most 400 UTF-16 units can fit its 200-point limit.
  return value.length <= 200 || Array.from(value).length <= 200
}

// Anonymous rows have only positional identity. These keys must never become IPC IDs.
export function siteListKey(id: string | null, index: number): string {
  return JSON.stringify(id === null ? ['anonymous-site', index] : ['site-id', id])
}
