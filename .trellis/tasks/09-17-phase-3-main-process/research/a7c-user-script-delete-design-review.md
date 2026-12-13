# A7c physical user-script deletion: independent design review

Date: 2026-12-04. Reviewer: direct independent design-review worker.
Workspace: existing isolated C worktree, branch `codex/drizzle-user-script-lists`.
Observed HEAD: `82d44df9d1bb318c8f3556a0318f5b11b76ec861`; A7b changes are still
under independent review. Reviewed proposal:
`research/a7c-user-script-delete-design.md`.

## Decision

**Design GO, pending A7b exact integration; no A7c activation.** No blocking
source, public-API, binding, result, caller-order, or scope problem was found in
the proposed delete-only helper. Preserve the bounded contracts below when the
parent records the accepted specification and activates implementation after
A7b's tested-tree merge and exact integration CI.

The small public helper can go directly into permanent strict, differential and
actual-native verification. Another throwaway feasibility implementation is not
required: the installed adapter and accepted A6b delete precedent resolve the
construction question. This review is source evidence only, not compiler,
database, native, application, build, CI, or final implementation acceptance.

Only this review document was written. No product/test/spec files, database,
native/UI/full/build commands, or Git mutations were performed. A7b's concurrent
bounded-warning truncation correction remains A7b work and is not a deletion
change or justification to extend A7c.

## Source evidence and four answers

Paths below are relative to `algo-electron/` unless prefixed `.trellis/`.

| Question | Independent conclusion |
| --- | --- |
| 1. Does the explicit-handle public DELETE preserve one statement, one raw bind and native result identity? | Yes, subject to permanent verification. The exact proposed expression follows the installed public builder/adapter path described below; it introduces neither an encoder nor a second native operation. |
| 2. Are both `changes` reads, tombstones, malformed native bindings and FK/trigger/COMMIT behavior captured? | Yes. The wrapper tail must remain two independent comparisons; physical deletion has no active predicate. SQLite keeps ownership of constraints/cascades/transactions. The focused and native matrices cover the relevant distinctions, with the precision conditions below. |
| 3. Is IPC path/database/reference/unlink/refresh order correct, including null-ID survivors and post-delete errors? | Yes. The design describes actual source order accurately. The full active list remains the reference set; narrowing it to executable/actionable rows would violate A7b and could delete a shared file. |
| 4. Is the permanent test plan finite and confined to deletion? | Yes. A new helper, one wrapper initializer/import, independent oracle, focused/native deletion suites and bounded registered-caller cases are enough. No toggle/dynamic-update, renderer, file-policy, schema/history or connection changes are warranted. |

### Public construction and exact native boundary

- `electron/db/repositories/userScript/mutations.ts:181–186` is exactly the
  original five-line delete wrapper quoted by the design. Read-only Git diff
  showed no change to this file, and `git show` at the observed HEAD confirmed
  the same native SQL and both `info.changes > 0` expressions.
- `electron/db/repositories/site/toggle-delete.ts:23–28` already uses the accepted
  `createDrizzleClient(db).delete(...).where(...).prepare().run({ id })` pattern
  with a native `Database.RunResult` return. A7c needs only its ID equality; site
  builtin authorization must not be copied into the user-script predicate.
- `src/main/db/client.ts:10` wraps the supplied handle. Installed
  `drizzle-orm/better-sqlite3/driver.js` constructs its session around that handle;
  the supplied real Database does not take the string/undefined constructor
  branches. No new connection, pragma, migration, cache, clock or lifecycle
  operation is justified.
- Installed Drizzle version is 0.45.4. In
  `sql/expressions/conditions.js:14–21`, `bindIfParam` explicitly excludes
  `Placeholder` from column-encoder wrapping. Therefore
  `eq(userScripts.id, sql.placeholder('id'))` uses the bare placeholder path.
- `sqlite-core/dialect.js:50–63` constructs DELETE from the given table/WHERE;
  absent RETURNING/order/limit/CTEs add nothing. The expected qualified SQL has
  one `?`, with no active predicate or implicit soft-delete behavior.
- `sqlite-core/query-builders/delete.js:85–102` routes public `.prepare()` to
  `prepareQuery`, choosing `run` without RETURNING.
  `better-sqlite3/session.js:22–24` calls the supplied client's native prepare
  once. Its `run` at 69–72 directly returns `this.stmt.run(...params)`.
- `sql/sql.js:361–373` fills the bare placeholder by property presence and raw
  value lookup. An own `{ id: undefined }` is present and reaches native run as
  one undefined argument. Null stays bound equality rather than `IS NULL`.
  Array/object diagnostic values remain the original single argument object;
  the native driver, not Drizzle/application validation, decides any binding-
  container semantics. The normal public signature remains `id: string`.
- `better-sqlite3/session.d.ts:52` and the public delete prepare types preserve
  native `RunResult`. Direct return preserves reference, prototype, descriptors,
  safe-integer fields and controlled getters. No copy/destructure/cache is
  acceptable even if ordinary numeric results look equivalent.

The helper should remain internal to `userScript/delete.ts`; the facade
`electron/db/repositories/userScriptRepository.ts` continues exporting the
existing boolean `deleteScript` function. Only its statement initializer changes.
The existing `getDb` acquisition and two following comparisons stay in place.

The supported handle is the current real lifecycle-owned connection. This does
not promise equivalence for fabricated invalid provider return values or mutated
Drizzle schema metadata. Controlled provider/prepare/run *throws* remain useful
and must preserve error identity and failure stage.

### Physical deletion, constraints and notifications

The current repository predicate is solely `id = ?`. Missing, repeated, empty,
unusual and tombstoned IDs all execute that statement. Direct deletion of a
tombstone is intentional; the active-only point lookup belongs to the IPC
caller and must not be inserted into the repository helper. Null parents cannot
match bound-null equality. No column projection or timestamp mapping occurs.

`src/main/db/schema.ts:538–742`, baseline SQL and historical
`027_userscript_runtime.ts` agree on four child relationships: host permissions,
resources, update state and values all cascade from a real string parent. The
update-state FK may itself be null, unlike the other three non-null script FKs.
The active identity indexes do not authorize or restrict deletion. Source search
found no application triggers in the baseline/history; test audit/error triggers
remain separately identified synthetic diagnostics.

The connection owner enables foreign keys at
`electron/db/connection.ts:300–301`. The helper neither changes that pragma nor
manually removes child rows. Required native comparisons include all four
cascades/unrelated survivors, a foreign-keys-off control, and a null update-state
FK survivor. Native `changes` describes direct parent effects; cascades and
trigger writes do not authorize an application-computed replacement result.

The exact repository sequence remains:

`getDb → prepare → run(original ID) → changes comparison → optional scripts
event → second changes comparison → boolean return`.

Controlled first/second values of `[1, 0]` and `[0, 1]` distinguish notification
from return decisions. The first getter/coercion error precedes any event;
the second follows any event. A subscriber may reenter and mutate the database
between them; do not collapse those reads into one boolean.

`electron/shared/dataEvents.ts` and `runUserScriptTransaction` at
`mutations.ts:330` confirm the stated ownership: the notification scope wraps
the synchronous native transaction invocation, including COMMIT. Ordinary
autocommit publishes after deletion. Successful nested scopes merge; failed
ones discard their pending topics. A real deferred constraint can let delete
return true inside the callback and then fail at COMMIT, restoring parents and
cascaded children and suppressing the scoped event. No helper transaction,
savepoint, compensation, catch/retry or added child topic belongs in A7c.

Native IGNORE/FAIL/ABORT behavior must be compared against the original on fresh
equivalent fixtures rather than inferred from SQL success alone. IGNORE may
leave prior trigger work without a parent change/event; FAIL may throw after
prior trigger writes; ABORT rolls the statement back. Read-only/query-only,
closed/replaced handles and actual FK failures remain native errors. Listener
exceptions are guarded by the existing event utility; capture observations and
assert outside listeners so assertion failures cannot be swallowed.

### Registered DELETE and managed files

The sole production direct caller found is
`electron/ipc/registerScriptsIpc.ts:364–389`. Independent source inspection
confirms this sequence:

1. Existing `deleteInput` validates the request before handler effects.
2. Active-only `getScriptById(id)` returns a stored string identity or absence.
3. Compute the managed path using `script.file_path` and `userScriptsDirectory()`.
4. Execute `deleteScript(script.id)`; its event precedes return. False exits.
5. Only for a managed artifact, read **all active rows** and compare non-null
   file paths against the computed path.
6. Only when unreferenced, await unlink; ignore ENOENT and log other unlink
   errors under the existing catch.
7. Invoke the configured runtime refresh, then return true.

Thus path calculation is before deletion; actual unlink is after database
deletion/event and reference lookup. The resolver has no filesystem I/O.
`managedScriptPath.ts` only admits direct `.js` children for resolution; the
additional UUID/content-addressed artifact-name predicate gates actual cleanup.
No stat, realpath, symlink, path normalization policy or file ownership change
is part of this migration.

A7b's `getAllScripts` retains null-ID rows and filters only tombstones. Such an
active survivor protects the shared artifact. A tombstoned reference remains
excluded as before. Caller tests must preserve the distinction between this
reference list and executable/actionable subsets. Invalid incoming IDs remain
rejected by the existing 200-code-point/non-whitespace schema; native diagnostic
inputs in repository tests do not widen IPC permissions.

The design correctly retains non-atomic error consequences: lookup/path errors
occur before deletion; native errors or false results skip later cleanup;
reference-list/path errors happen after the committed delete/event and before
refresh, outside the unlink catch. Pending unlink delays refresh and resolution.
ENOENT and logged ordinary unlink failures permit refresh and true return.
An existing synchronous refresh exception would still reject after database/
file effects; no new catch or compensation should be introduced to hide it.

## Finite acceptance conditions and evidence precision

The proposed four coverage groups are sufficient. Apply these focused conditions
within them; they do not expand product scope or require another domain inventory:

1. **Freeze the original from the accepted pre-A7c tree.** Record provenance
   after A7b integration and compare the original SQL/full wrapper independently.
   The inspected original is unchanged at the current base. Never derive the
   oracle predicate or notification decision from the candidate helper.
2. **Prove argument and result identity, not only equal values.** Observe one
   mutation-local acquisition/prepare/run; the one native argument must be the
   original diagnostic object/array when applicable. Distinguish undefined from
   an omitted helper default. Compare the returned RunResult reference itself in
   controlled/helper tests, both reads/coercions in wrapper seams, and ordinary
   result fields/descriptors in native evidence. No clock/UUID/lifecycle effects.
3. **Exercise readonly/query_only on matched and missing IDs.** Include a null
   or missing shortcut negative control so a prelookup/early return cannot hide
   a required write attempt/error. Keep `deleted_at = 0` as a tombstone case;
   direct delete must still remove it while existing IPC absence behavior stays.
4. **Make nested event observations distinguishable.** A successful outer script
   write emits the same deduplicated `scripts` topic as a leaked failed inner
   deletion, so that case alone cannot prove failed-scope suppression. Include a
   caught inner delete rollback with no successful outer script write (or a
   distinct outer marker topic) and assert restored parent/children plus no leaked
   scripts event. The actual deferred-FK test must mark callback completion/true
   before failed COMMIT and verify rollback afterward; a transaction-construction
   mock is insufficient. Do not modify unrelated production repositories to make
   these observations.
5. **Use a qualifying artifact to test the reference branch.** The existing
   A7a caller test using a 64-hex `.user.js` filename does not match either current
   artifact regex and cannot alone prove shared-reference cleanup. Preserve that
   old test, but use a real UUID or `slug--12hex--12hex.user.js` fixture for the
   new string/null survivor cases and reference-list failure/order tests. A7b's
   actual importer-based null-survivor regression supplies a valid existing
   anchor. Assert full list lookup and preserved bytes, not merely file existence
   on a path that cleanup never considers.
6. **Keep failure evidence precise.** Compare class/code/message and stage for
   supported frozen030 native cases, identity for controlled thrown sentinels.
   Only separately labeled damaged-DDL cases may qualify quoted/qualified SQL
   diagnostic spelling differences; do not weaken normal errors. Retain original
   failed harness evidence separately from any corrected run.

The negative controls already proposed are appropriately bounded: active filter,
soft-delete substitution, prelookup/null shortcut, application cascade, copied
or cached result, extra binding, and filtering a null-ID file reference. They
must demonstrate detection in meaningful behavioral tests, not source-text
matching. Reuse existing fixture/event patterns without copying site toggle,
vault/import/renderer or schema-wide matrices. A small final caller assertion
for refresh throwing after cleanup may document its existing rejection stage;
it does not warrant a production change or a new error policy.

Keep A7a point, A7b list/runtime/import/file-reference, current repository/event
and registered IPC regressions intact. Both full TypeScript programs, full lint,
focused/related tests, independent implementation review, serialized installed
Electron native cases and parent global test/UI/build gates remain required.
No bespoke new UI smoke is necessary for this source-only delete migration.
Parent owns runner entries/exclusion, Git hooks/push, feature CI, tested squash
tree verification and exact integration CI.

## Activation and assumptions

Approval is limited to the quoted public explicit-handle helper and replacement
of the original deletion initializer/import. Normal frozen030 schema, installed
Drizzle/better-sqlite3 versions, lifecycle-owned connections and existing IPC/
event/file policies are the assumptions. No API widening, nullable schema change,
toggle/update/identity/child-write migration or file-policy repair is approved.

A7b exact integration has not been accepted by this reviewer. The parent must
finish that gate, freeze the deletion contract in its own project specification
and update task artifacts before dispatching A7c. This source GO is not a claim
that A7c is activated, implemented, compiled, tested, merged or accepted.
