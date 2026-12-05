# Drizzle User-Script Physical Delete

## 1. Scope / Trigger

A7c replaces the single native DELETE constructor in `deleteScript` after A7b
list/consumer integration. This specification records the independently reviewed
design GO. A7b PR55 squash2d04b23 matches testedtree9539db91, and exact
integration CI47330133203 passed on2026-12-04. Implementation is now GO on
codex/drizzle-user-script-delete under the maintainer's standing authorization.
This activation does not assert final A7c runtime or integration acceptance.

Local acceptance on2026-12-05: independent implementation GO with no findings,
complete production/test types and full lint, UTC17files274tests; parent first
actual native12, full265files4392tests/allnative-Electron/UI23 and build:check
pass. All1232 non-Trellis and12 reviewed package hashes are stable; original D
worktree is preserved. Workd523a0a passed normal hooks/immediate push;
PR56CI47502733448 passed, squash64a47e3 retained testedtree4dd04bf, and exact
PR8CI47503619461 passed. A7c is integrated and accepted; the parent phase stays open.

Production scope is new `electron/db/repositories/userScript/delete.ts` and an
import/one initializer replacement in `mutations.ts`. Keep the facade, both
`changes` expressions, all other parent/child writes, point/list queries, mapper,
types, schema/history/recovery, IPC/UI/file policies and versions unchanged.
Toggle delegates to dynamic update and belongs to a later slice.

## 2. Signatures

```ts
// Internal explicit-handle helper; no new facade export.
deleteUserScriptRow(db: Database.Database, id: string): Database.RunResult
// Existing public behavior.
deleteScript(id: string): boolean
runUserScriptTransaction<T>(operation: () => T): T
emitDataChanged(['scripts'])
```

No IPC, preload, environment or route contract changes. Unsafe native-binding
diagnostics do not widen the supported string API or public input schema.

## 3. Contracts

- Wrap the supplied handle with `createDrizzleClient`, use public
  `.delete(userScripts).where(eq(userScripts.id, sql.placeholder('id')))` and
  `.prepare().run({ id })`. The bare placeholder bypasses column encoding;
  preserve the original one native argument, including diagnostic undefined.
- Keep the wrapper's single getDb acquisition, native prepare/run, first
  `info.changes > 0`, conditional scripts event and second `info.changes > 0`
  in that order. Return the exact native RunResult from the helper, with its
  prototype/descriptors/safe-integer fields. No result copying or changes cache.
- Physical deletion includes tombstoned rows. The sole predicate is ID equality;
  no active filter, LIMIT, RETURNING, prelookup, null/truthiness shortcut, soft
  delete, application cascade, validation, clock, UUID, event or transaction
  inside the helper. Do not rewrite null equality to IS NULL.
- SQLite owns all four child FK cascades: values, resources, host permissions
  and update state. Honor the supplied connection's foreign_keys/query_only
  settings; no extra connection or cached handle. Parent changes count excludes
  cascade/trigger work exactly as before.
- Preserve IGNORE/FAIL/ABORT, native errors, earlier partial autocommit effects
  and existing native transactions/savepoints. Notification scope covers actual
  COMMIT; deferred constraint failure rolls back rows and queued topics.
- Keep direct synchronous/reentrant event observations and guarded listener
  failures. Only the scripts topic is emitted; no child payloads/topics.
- Existing IPC first validates, performs active point lookup, calculates managed
  path, calls delete with the stored ID, checks every active survivor, awaits
  any eligible unlink, then refreshes runtime. Actual unlink follows DB/event
  and references. Do not change the resolver/artifact-name/symlink/source policy.
- Full list references include null-ID survivors; they still protect shared
  artifacts. A false delete skips references/unlink/refresh. Reference errors
  propagate after DB/event and before refresh; unlink ENOENT or a logged ordinary
  unlink failure still allows refresh/true. Pending unlink keeps the handler
  pending. Direct tombstone deletion and active-only IPC are distinct contracts.
- Equivalence is qualified to frozen030. Damaged identifier DDL may produce
  differently quoted native messages; retain both messages and distinguish that
  diagnostic from supported-schema error equality. No startup check is relaxed.

## 4. Validation & Error Matrix

| Condition | Required outcome |
| --- | --- |
| Existing active/tombstoned string ID | Physical parent delete and native cascades; event/result from native changes. |
| Missing/repeated/diagnostic null ID | Execute original equality DELETE; no early return or new validation. |
| query_only/readonly, matched or missing | Preserve native write-attempt error, including a no-match row. |
| getDb/prepare/run failure | Same thrown identity/stage, no later effects. |
| First changes getter failure | No event or second read. |
| Second changes getter failure | Follows any first-read event, with no compensation. |
| Trigger IGNORE/FAIL/ABORT | Native no-change/partial effects/statement rollback and original notification behavior. |
| FK off / deferred COMMIT failure | Native orphan behavior / parent-child rollback and discarded event scope. |
| Missing/tombstoned IPC lookup | False before delete or file cleanup. |
| Surviving null-ID shared reference | Retain file, then normal runtime refresh. |
| Reference failure / unlink failure | Propagate before refresh / preserve original catch and refresh behavior. |

## 5. Good / Base / Bad Cases

Good: deleting one parent removes its four related child kinds through SQLite,
retains unrelated rows, and publishes one scripts event at the existing commit
boundary. A shared managed file survives if an active null-ID row references it.

Base: repeat deletion still executes the statement and then returns false with
no event. A direct tombstone delete succeeds while the existing IPC hides that
row at its active-only point lookup.

Bad: an active filter leaves tombstones behind, a null shortcut hides readonly
failure, or a cached changes value changes the result after a synchronous event.
Filtering unaddressable survivors can remove an artifact still in use.

## 6. Required Tests / Ownership

Freeze independent original SQL and full-wrapper oracle with Git provenance.
Compare fresh equivalent stores, complete parent/child/audit state, exact native
bindings/results/errors and event observations. Keep all existing assertions.

- Focused repository/helper: active/missing/repeated/tombstone, empty/quoted/
  Unicode/NUL/surrogate strings, null parent and unsafe null/undefined/native
  binding containers; one prepare/run, original argument and result identity,
  no clock/UUID/lifecycle effects. Controlled getters test both changes reads,
  failures/coercion and event ordering separately from native evidence.
- Actual Electron: all four cascades, unrelated rows and foreign_keys-off
  control; BEFORE IGNORE/FAIL/ABORT plus parent/child audit triggers; matched
  and missing readonly/query_only; stale/closed/reopened handle; rollback,
  nested savepoint and actual deferred-FK COMMIT failure, partial autocommit,
  reentrant/throwing listeners. Capture callbacks and assert outside guarded
  listeners. Include a failed nested scope without a successful outer scripts
  write, so scripts-topic deduplication cannot hide leaked notifications. A
  deferred constraint fixture must prove callback success before COMMIT failure.
- Caller: active lookup/stored identity; path-before-delete and DB-before-unlink;
  false/throw; actual eligible UUID `.js` or
  `<slug>--<12hex-identity>--<12hex-content>.user.js` artifact paths, not the old
  ineligible 64hex fixture; string/null survivors; pending
  unlink, ENOENT/ordinary unlink error and reference failure; unchanged strict
  inputs and no accidental refresh on rejected/false operations.
- Negative controls expose extra active predicate, soft delete, prelookup/null
  shortcut, application cascade, copied/cached native result, extra bind and
  filtered nullable references. Test behavior rather than source spelling.

Implementation ownership may split core/helper/oracle/focused tests and dedicated
native/caller tests. Parent owns spec/runner/docs, serial native/all/build and Git;
the independent reviewer owns final scope review, both complete type programs,
lint and relevant old/new regression. No new UI-specific suite is needed; the
normal full UI/Electron gate still runs. No extra driver/ABI rebuild, dependency
change, broad exclusion or weakened gate is authorized.

After source freeze: complete independent review and actual native acceptance,
all/build, normal hooks/immediate push, exact feature CI, tested squash tree and
exact integration CI before advancing. Preserve original D workspace and first
failed evidence; never mark the whole phase complete from one query slice.

## 7. Wrong Versus Correct

Wrong: `.where(and(eq(id, value), isNull(deletedAt)))`, cache `const changed =
info.changes > 0`, or fetch the row to skip missing/null IDs. Those change the
physical predicate, native write attempt or event/result observations.

Correct: a single bare-placeholder equality DELETE returning the native result;
the existing wrapper retains its two independent changes expressions and event
between them. Caller cleanup continues to use every active list row.
