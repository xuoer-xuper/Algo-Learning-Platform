# Drizzle User-Script Resource Upsert

- Query: Define an executable contract for migrating only upsertUserScriptResource's identity SELECT, UPDATE and INSERT.
- Scope: internal source-derived specification.
- Date: 2026-12-13 (Asia/Shanghai)
- Active task: .trellis/tasks/09-17-phase-3-main-process
- Status: ACTIVATED on the A7l squash a91bf5895ef1b52a6ffd1c4e95b40ba857d8ce81 (PR #65, exact PR8 CI 49080217088).

## 1. Scope / Trigger

Migrate the three statements of `upsertUserScriptResource` through dedicated explicit-handle
factories in `userScript/resource-upsert.ts`. The wrapper keeps its validation, `values`
array, branch structure and notification lines; only the lookup call and the two statement
sites change. Resource listing, deletion, replacement orchestration, installer/import/update
state/runtime product, schema, history and dependencies are outside scope.

## 2. Signatures

```ts
// Public; the return truthfully declares the stored NULL child ID (same decision as A7j).
upsertUserScriptResource(input: UserScriptResourceWriteInput): string | null

// Internal, all on the supplied native handle.
prepareFindUserScriptResourceIdentityRow(db): {
  get(values: { scriptId: string; kind: string; key: string }): { id: string | null } | undefined
}
prepareUpdateUserScriptResourceRow(db): {
  run(values: {
    declarationOrder: number; sourceUrl: string; content: Uint8Array | null
    contentEncoding: string; contentType: string | null; integrity: string | null
    fetchedAt: number | null; now: number; id: string | null
  }): Database.RunResult
}
prepareInsertUserScriptResourceRow(db): {
  run(values: {
    id: string; scriptId: string; kind: string; key: string
    declarationOrder: number; sourceUrl: string; content: Uint8Array | null
    contentEncoding: string; contentType: string | null; integrity: string | null
    fetchedAt: number | null; now: number
  }): Database.RunResult
}
```

No other public type, input, action or environment contract changes. The only caller,
`replaceUserScriptResources`, discards the return value.

## 3. Contracts

- Validation order is unchanged: scriptId, key, sourceUrl (trimmed-emptiness check returning
  the original string), then the safe non-negative integer check on declarationOrder. All of
  it precedes `getDb()` and the single `nowMillis()` read.
- The lookup selects `id` only with three bare placeholders bound to `scriptId`, `input.kind`
  and `key`. It is prepared eagerly, so `input.kind` is read after the prepare exactly as the
  former argument list was. No active-parent, child-ID or kind filter beyond the predicate.
  It reads the resource table alone: a soft-deleted parent neither hides the resource it
  already has nor stops a new one from being inserted.
- `requireNonEmpty` trims only to reject. `scriptId`, `key` and `sourceUrl` are bound and
  stored exactly as passed, on both branches.
- A failure of either `run` propagates from that call: no notification, no later statement,
  and the stored row untouched.
- A found row takes the UPDATE branch even when its ID is NULL or empty. Equality with NULL
  changes no row; the write still notifies and returns the stored ID. An empty-string ID is an
  ordinary value and updates its own row.
- The UPDATE is prepared before the first `existing.id` read. Its nine bindings keep the
  original order: declarationOrder, sourceUrl, content, contentEncoding, contentType,
  integrity, fetchedAt, now, id. `existing.id` is read again for the return after the event.
- A miss generates the UUID, then prepares the INSERT before reading `input.kind` a second
  time. Thirteen bindings in the original order: id, scriptId, kind, key, the first seven
  `values` entries, now, now. Both timestamps reuse the single clock read.
- Every written field is a bare placeholder wrapped in `sql` so the raw number/Buffer/null is
  bound without timestamp or BLOB encoder conversion; comparisons use bare placeholders.
- Drizzle orders SET and VALUES columns by the schema definition, not by the object literal,
  and `fillPlaceholders` binds by placeholder name in SQL order. Both orders equal the former
  SQL, which the routing case asserts on the exact statement text.
- No ON CONFLICT, RETURNING, cache, new connection, transaction, precheck, compensation or
  result inspection. Native constraints, trigger IGNORE/ABORT, and existing outer
  transaction buffering keep their effects. The RunResult is returned by the factories and
  ignored by the wrapper, as before.
- `replaceUserScriptResources` always deletes first and then upserts each item, so it never
  reaches the UPDATE branch. `persistUserScriptInstall` keeps its transaction, one buffered
  topic per commit, and its file staging and cleanup. Neither is edited.

## 4. Validation / Error Matrix

| Trigger                                                   | Required outcome                                                                          |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Identity missing, all fields given                        | One clock read, lookup miss, UUID, INSERT with thirteen raw bindings, notify, return UUID |
| Identity missing, optional fields omitted                 | content NULL, encoding `binary`, type/integrity/fetched_at NULL                           |
| Identity present with a string ID                         | No UUID, UPDATE with nine bindings, notify, return the stored ID                          |
| Identity present with a NULL ID                           | Zero-row UPDATE, notify, return null                                                      |
| Identity present with an empty ID                         | One-row UPDATE on that row, notify, return `''`                                           |
| Same key under another script or kind                     | Lookup misses; a new row is inserted                                                      |
| Soft-deleted parent, identity present or missing          | UPDATE / INSERT exactly as for an active parent                                           |
| Padded scriptId, key or sourceUrl                         | Original strings in every binding and in the stored row                                   |
| Two invalid fields at once                                | The one earlier in the validation order is named                                          |
| Blank scriptId/key/sourceUrl, or invalid declarationOrder | Original TypeError before the connection, clock or any statement                          |
| getDb / clock / lookup get / UUID / run failure           | Original error at the same stage, no later statement, no notification                     |
| UPDATE run failure, injected or trigger ABORT             | Original error at the run, stored row untouched, no notification                          |
| UNIQUE conflict, foreign key, trigger ABORT               | Native error from `run`, no notification, no row                                          |
| trigger IGNORE on UPDATE                                  | Zero-row write that still notifies and returns the stored ID                              |
| Existing outer transaction                                | Notification buffered to commit; rollback removes row and topic                           |

## 5. Good / Base / Bad Cases

Good: a repeated identity is updated in place with `created_at` preserved; a stored NULL child
ID yields a zero-row update that still notifies and returns null.

Base: a fresh resource is inserted with both timestamps equal to the one clock read; optional
fields fall back to the native defaults.

Bad: an upsert (`ON CONFLICT`), UUID before the lookup, a second clock read, binding
`existing.id` before the prepare, trimming the lookup key, or widening validation.

## 6. Required Tests / Ownership

Freeze the full old wrapper and its three SQL statements in an independent oracle with commit
and blob provenance; it must not import the production helper, schema or query builder.

- Focused differential through the shared `tests/db/user-script-runtime-fixture.ts`: result,
  trace, events, statement shapes, bindings, `run` results and whole-database state must match
  the oracle for every matrix row, including a soft-deleted parent on both branches, padded
  scriptId/key/sourceUrl on both branches, every pair of invalid fields, and an injected and a
  trigger-ABORT failure of the UPDATE run. One case pins the exact Drizzle text of all three
  statements so routing back to raw SQL cannot stay green. That text is declared once, next to
  the oracle, and shared with the native suite.
- Actual Electron native suite on the frozen template database through the shared
  `tests/db/user-script-runtime-native-fixture.ts`: both kinds, NULL/empty child IDs, a
  soft-deleted parent, UNIQUE/foreign key/trigger ABORT on INSERT and UPDATE/trigger IGNORE,
  outer transaction commit and rollback, closed/reopened/replaced handles; every handle
  closed. It pins the raw statement text too: the normalized shape drops parentheses.
- Actual callers: `replaceUserScriptResources` (bytes and metadata, fresh IDs after the
  leading delete, native defaults, padding kept) and `persistUserScriptInstall` (create then
  update, one post-commit topic); the public upsert's in-place update branch directly.
- Register the focused file in `dbVitestFiles`, the native file in `runDbElectronTests`, and
  exclude the native file from Vitest. Update the four READMEs.

## 7. Wrong / Correct

Wrong: `insert().onConflictDoUpdate()`; reading `input.kind` before the lookup prepare;
generating the UUID before the lookup; calling `nowMillis()` twice; binding `existing.id`
into the lookup; filtering the lookup by active parent; casting the nullable return to string.

Correct:

```ts
const existing = prepareFindUserScriptResourceIdentityRow(db).get({
  scriptId,
  kind: input.kind,
  key,
});
// ...
prepareUpdateUserScriptResourceRow(db).run({
  declarationOrder: values[0],
  /* … */ id: existing.id,
});
// ...
prepareInsertUserScriptResourceRow(db).run({
  id,
  scriptId,
  kind: input.kind,
  key,
  /* … */ now,
});
```

## Caveats / Not Found

Native `get`/`all` results are not recorded by the shared fixture: Drizzle reads selects
through the statement's raw mode, so the native result is an array there and an object for
raw SQL. The lookup result is covered through the wrapper's branch and return value. The
native harness compares normalized statement shapes for old/new parity and returns
production's raw text separately as `sql`; anything the shape drops (parentheses, quoted
identifiers) must be asserted on `sql`. Related specs:
`drizzle-user-script-resource-delete.md`, `drizzle-user-script-value-set.md`,
`data-refresh.md`, `../backend/database.md`.
