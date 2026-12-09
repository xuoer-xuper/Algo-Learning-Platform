// Match the notes IPC identifier schema, not the stricter internal-page route policy.
export function isNoteId(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 400) return false
  // Zod counts code points; at most 400 UTF-16 units can fit its 200-point limit.
  return value.length <= 200 || Array.from(value).length <= 200
}
