# A7c candidate: physical user-script deletion

Status: design research only, 2026-12-04. A7b implementation is frozen for
independent review and integration. This document neither activates A7c nor
claims compiled, differential, native, application, or CI acceptance.
Implementation requires A7b's exact integration gate and independent review of
this design. No production source or existing test was changed for this research.

## Scope and recommendation

Migrate only `deleteScript(id)` from one native SQL DELETE to the established
public Drizzle DELETE/prepare/run pattern. Keep the repository wrapper's handle
acquisition and two `changes` expressions unchanged. This is a physical delete,
including tombstoned rows when invoked directly. The IPC caller's existing active
lookup, path calculation, database deletion, reference check, unlink, and runtime
refresh order remain unchanged.

The smallest gap is statement construction in
`algo-electron/electron/db/repositories/userScript/mutations.ts:181`. Expected
production files are a new private `userScript/delete.ts` helper and the helper
import/one initializer replacement in `mutations.ts`. Tests and the parent's
specification/runner/acceptance records accompany them. No facade or caller
production changes are expected.

`toggleScript` delegates to dynamic `updateScript`; it belongs to that later
write slice. Creation, dynamic update, identity claiming, child writes, schema,
historical migrations, public input/output types, renderer behavior, clocks,
UUIDs, file-management policy, recovery, and directory relocation remain outside
this slice. No nullable-output change is needed for a boolean delete result.

The accepted precedent is
`project/drizzle-site-toggle-delete.md` and
`electron/db/repositories/site/toggle-delete.ts`. A7c has a simpler predicate:
one ID equality, with neither a builtin predicate nor an active-row predicate.
Permanent tests can prove this candidate; another throwaway service/native
feasibility implementation is unnecessary unless independent review identifies
a specific unresolved public-API question.

## Source contract and observable sequence

The original body, from `userScript/mutations.ts:181–186`, is:

```ts
export function deleteScript(id: string): boolean {
  const db = getDb()
  const info = db.prepare('DELETE FROM user_scripts WHERE id = ?').run(id)
  if (info.changes > 0) emitDataChanged(['scripts'])
  return info.changes > 0
}
```

The sequence is one `getDb`, one native prepare, one native `run(id)`, first
`changes` read/coercion, optional `scripts` notification, second `changes`
read/coercion, then boolean return. There is no preliminary lookup, validation,
clock, UUID, local transaction, catch, filesystem operation, or result mapping.

- Missing, repeated, empty-string, unusual-string, and tombstoned IDs still
  execute the DELETE. Do not add a truthiness shortcut or `deleted_at IS NULL`.
- The string signature remains unchanged. Deliberately unsafe test inputs must
  reach the same native argument boundary: null equality does not become
  `IS NULL`; undefined does not become an omitted parameter; native scalar,
  array, and object-container behavior is not replaced by application validation.
- Preserve the returned native `Database.RunResult` object itself. Do not copy,
  normalize, destructure, or replace it with a boolean. Own properties,
  descriptors, prototype, `lastInsertRowid`, safe-integer values, and controlled
  getter behavior remain observable to the unchanged wrapper.
- Do not cache `info.changes`. A first getter failure prevents notification; a
  second getter failure happens after any notification. Controlled getters that
  change their value between reads distinguish event and return decisions.
- Acquisition, preparation, execution, and getter errors propagate at their
  original stages. No fallback path or new catch is introduced.
- `runUserScriptTransaction` remains the existing
  `withDataChangeTransaction(() => getDb().transaction(operation)())` wrapper;
  delete does not acquire another handle or add a transaction/savepoint.

The facade continues to export the same function. A production search found the
registered scripts DELETE handler as the direct caller. Other delete references
are tests; the later importer/installer work does not justify widening A7c.

## Exact proposed helper

New `algo-electron/electron/db/repositories/userScript/delete.ts`:

```ts
import type Database from 'better-sqlite3'
import { eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScripts } from '../../../../src/main/db/schema'

export function deleteUserScriptRow(
  db: Database.Database,
  id: string,
): Database.RunResult {
  return createDrizzleClient(db)
    .delete(userScripts)
    .where(eq(userScripts.id, sql.placeholder('id')))
    .prepare()
    .run({ id })
}
```

Only the original initializer changes to
`const info = deleteUserScriptRow(db, id)`; retain both following expressions
verbatim. Do not re-export the helper from the repository facade.

Expected SQL is `delete from "user_scripts" where "user_scripts"."id" = ?`
with exactly one native argument, the original ID value. No RETURNING, literal
ID interpolation, additional binding, active filter, or column encoder belongs
in this candidate.

Installed source evidence, read without executing a database:

| Source | Relevant behavior |
| --- | --- |
| `src/main/db/client.ts` | Wraps the supplied handle with `drizzle(sqlite, { schema })`; owns no connection lifecycle. |
| `node_modules/drizzle-orm/sqlite-core/dialect.js:50` | Public delete builder produces DELETE with its supplied WHERE expression. |
| `node_modules/drizzle-orm/sqlite-core/query-builders/delete.js:85–102` | Preparation without RETURNING selects native `run`; `.prepare()` is a public path. |
| `node_modules/drizzle-orm/better-sqlite3/session.js:22–24,69–72` | Prepares one native statement and directly returns `this.stmt.run(...params)`. |
| `node_modules/drizzle-orm/better-sqlite3/session.d.ts:52` | Prepared `run` returns native `RunResult`. |
| `node_modules/drizzle-orm/sql/sql.js:361–373` | A bare placeholder returns the corresponding supplied value; the presence check uses `in`. The distinct Param/Placeholder branch applies an encoder and is not used here. |

These observations inherit the installed A7 dependency inventory; they are not
a new compiler/native result. The precedent and installed adapter justify the
small candidate; permanent strict/native checks must still confirm it.

The normal schema remains the frozen post-030 schema. Quoted/qualified builder
identifiers may alter the spelling of errors for deliberately damaged DDL; any
such diagnostic is reported separately, not silently claimed identical or used
to relax normal execution errors. Unlike a full-read migration, this statement
adds no row projection or timestamp decoder.

## Physical deletion, foreign keys, and native results

`src/main/db/schema.ts:538–623` defines `user_scripts`, including its nullable
text primary-key column and `deleted_at`. Its active-identity partial unique
indexes do not limit deletion. A direct string equality matches the stored
string representation; never replace it with a new JavaScript identity policy.

The frozen schema has four child relationships with `ON DELETE CASCADE`:

| Child table | Schema source | Relevant identity |
| --- | --- | --- |
| `user_script_host_permissions` | `schema.ts:625–649` | Non-null `script_id` FK. |
| `user_script_resources` | `schema.ts:652–696` | Non-null `script_id` FK. |
| `user_script_update_state` | `schema.ts:698–721` | Nullable primary-key `script_id` FK. |
| `user_script_values` | `schema.ts:723–742` | Non-null `script_id` FK. |

Corresponding baseline FK definitions occur in `drizzle/0000_baseline.sql`
(358, 378, 399, 411); historical migration 027 defines the same relationships.
Search of baseline and historical migrations found no application DELETE
trigger. Artificial audit/error triggers are native diagnostics, not a schema
change proposed for the application.

`electron/db/connection.ts:300–301` enables foreign keys during connection
initialization. The helper must preserve the supplied connection's pragmas and
let SQLite own cascade behavior. With foreign keys on, deleting a parent must
remove its four types of dependent rows; unrelated rows survive. A diagnostic
foreign-keys-off connection must retain orphan children, proving the helper did
not add application-side cascades. Null child FKs are separate from real string
references and must not be coerced into a match.

Native `changes` counts the directly affected parent rows, not every cascading
or trigger write. Preserve the native result instead of calculating a count.
Diagnostic BEFORE/AFTER and child triggers can verify audit order and exception
semantics: IGNORE can return no parent change while prior trigger work remains;
FAIL can preserve prior trigger work while throwing; ABORT rolls back its
statement. Each must be compared with the frozen native oracle on a fresh,
equivalent fixture. Read-only, closed-handle, ordinary FK, and actual deferred
FK COMMIT failures are also native behavior, not reasons for a catch or retry.

## Notifications and transaction ownership

`electron/shared/dataEvents.ts` emits synchronously outside an event scope and
collects topic sets inside one. `withDataChangeTransaction` wraps actual commit,
discards pending topics on failure, and merges nested successful scopes. Keep
the existing `scripts` topic alone; child cascades do not add new topics.

Autocommit subscribers observe the database after parent/child deletion. The
transaction wrapper delays their observation until successful outer commit.
Tests need a real deferred-constraint COMMIT failure, not a mock of transaction
creation: delete can return true inside the callback, then commit fails, parent
and children return, and queued notifications disappear. A caught nested
savepoint failure must discard only its failed scope. Separate autocommit
deletes keep the first successful change/event if a later delete throws.

Subscriber reentrancy and exceptions retain the event utility's current
behavior. `subscribeDataChanges` catches listener exceptions; assertions inside
listeners can therefore be swallowed. Capture observations inside and assert
outside. A controlled result getter remains useful to prove the second
`changes` access follows notification even when the event invokes another write.

## Caller and managed-file ordering

The DELETE handler at `electron/ipc/registerScriptsIpc.ts:364–389` currently:

1. Validates with the existing strict `deleteInput` ID schema.
2. Uses active-only `getScriptById(id)`; a missing/tombstoned row returns false.
3. Computes `resolveManagedScriptPath(script.file_path, userScriptsDirectory())`.
4. Calls `deleteScript(script.id)` using the stored string ID.
5. Returns false immediately when deletion returns false.
6. For a managed artifact name, checks the full active `getAllScripts()` list for
   any surviving row with the same resolved non-null file path.
7. If unreferenced, awaits `fs.unlink(managedPath)`, ignoring ENOENT and warning
   on another unlink error.
8. Refreshes the runtime if configured, then returns true.

**Path calculation precedes database deletion; actual file unlink follows the
database deletion/event and survivor lookup.** Calling this "file-first
cleanup" would misdescribe the code. A7c preserves it; there is no reorder fix.

The resolver in `electron/scripts/managedScriptPath.ts` performs path operations,
not filesystem I/O. It admits only a direct child with a `.js` extension. Actual
unlink additionally requires the existing UUID or content-addressed artifact
name pattern. Outside, nested, non-JS, and arbitrary non-artifact `.js` paths
retain existing handling. No realpath, symlink, stat, or new path policy is added.

The reference lookup must retain A7b's full nullable list. A surviving active
row with `id: null` protects its shared artifact just as a string-ID survivor
does, even though it cannot be deleted or executed through an ID-bound action.
Do not replace this list with an actionable/executable subset or child-hydrated
runtime catalog. Tombstoned survivors stay outside the existing active list.

Failure and timing consequences to preserve:

- An early lookup/path failure prevents deletion. A native delete error leaves
  the file and skips refresh. A false result skips list/unlink/refresh.
- Reference-list or reference-path errors occur after committed deletion/event,
  propagate outside the unlink catch, and skip runtime refresh.
- A pending unlink leaves the handler pending after the database/event changed;
  runtime refresh follows its settlement. ENOENT and logged ordinary unlink
  failures still permit refresh and true return.
- A direct repository call can physically delete a tombstone; IPC deliberately
  hides that row through its existing active-only lookup.
- The strict shared ID schema (200 Unicode code points and a non-whitespace
  character), preload signature, `Promise<boolean>` API, and A7b UI action
  guards remain unchanged. Native malformed-input diagnostics are not new IPC
  permissions.

## Finite permanent acceptance plan

Use a new independent frozen SQL/full-wrapper oracle with provenance from the
pre-A7c accepted tree. It must not import the candidate helper or construct its
expected predicate from candidate code. Mutations run on fresh equivalent
database pairs, comparing outcome/error, complete relevant table/audit state,
native results where observable, and topic sequences. Existing tests and
assertions remain intact.

| New coverage group | Bounded required cases |
| --- | --- |
| Focused repository/helper differential | Existing/missing/repeated/tombstoned parent; empty and representative quote/Unicode/NUL/surrogate IDs; null parent and unsafe null/undefined/native container binding controls; exactly one prepare and original native argument identity; exact raw result identity; no clock/UUID/lifecycle activity. |
| Controlled wrapper seams | Acquisition/prepare/run failures; first/second `changes` getter failures and changing values; event versus return ordering; non-boolean coercion diagnostic; no changes caching or result copying. |
| Actual Electron SQLite | All four child cascades plus unrelated rows; foreign-keys-off control; BEFORE IGNORE/FAIL/ABORT and AFTER/child audit behavior; read-only and stale/closed-handle failure; current-handle reopen; nested rollback/savepoint and actual deferred-FK COMMIT failure; successful/partial-autocommit and reentrant/throwing-listener observations. |
| Registered IPC/caller | Active lookup and stored ID; path-before-delete/database-before-unlink; false/throw; string and null-ID shared survivors; managed/unmanaged artifact handling; delayed unlink and ENOENT/non-ENOENT; reference lookup failure; strict input rejection before handler effects. |

Prefer a small `user-script-delete-oracle.ts`, focused
`user-script-delete.test.ts`, actual `user-script-delete-native.test.ts`, and
only the needed additional registered-handler tests (for example
`tests/ipc/user-script-delete-callers.test.ts`). Reuse fixture/event patterns
from site DELETE tests without copying toggle, vault, import, UI, or unrelated
schema matrices. Tests must assert behavior and order, not require source text
to spell the implementation a particular way.

Bounded negative controls should demonstrate that the suite detects an active
filter, soft delete, preliminary lookup/null shortcut, application-side cascade,
copied/cached result, extra binding, and filtering a null-ID file reference.
These are test-only wrong candidates, never alternative production paths.

Existing regression anchors include:

- `tests/db/repositories.test.ts` deletion true/repeat false.
- `tests/db/userScriptRuntimeRepository.test.ts` child cleanup round trip.
- `tests/db/dataChangeNotifications.test.ts` nested scopes, savepoints, actual
  deferred COMMIT failures, and committed topic observations.
- `tests/ipc/registerScriptsIpc.test.ts` managed/outside files and shared paths.
- `tests/db/user-script-detail-callers.test.ts` missing/tombstoned IPC and stored
  identity behavior.
- `tests/ipc/user-script-list-consumers.test.ts` null-ID survivor file protection,
  plus A7a/A7b point/list/native regressions.

After source freeze, complete both full TypeScript programs, full lint, focused
and existing related suites, and an independent implementation review. Parent
owns runner registration, serialized actual Electron native execution, global
test/build gates, normal hooks, push, feature CI, tested-tree integration, and
exact integration CI. This no-UI-change slice does not need a new bespoke UI
smoke; existing parent global application/UI checks still apply. Preserve old
test sources, baseline/history/schema, accepted A7b sources, and the original D
workspace. Retain first harness failures with separate corrected evidence.

## Independent design questions and activation gate

The reviewer can resolve four bounded questions from this design and source:

1. Does the public explicit-handle one-placeholder DELETE preserve the native
   one-statement/result boundary without an additional feasibility prototype?
2. Are two independent `changes` accesses, physical tombstone deletion, native
   malformed-binding behavior, and FK/trigger/COMMIT ownership fully captured?
3. Is the unchanged IPC path/database/reference/unlink/refresh order correct,
   including the A7b null-ID survivor and post-delete error boundary?
4. Does the finite permanent matrix prove those contracts without expanding to
   toggle/dynamic updates, renderer changes, file-policy repair, or new schema?

No source-level blocker was found for the delete-only candidate. Approval is
still pending independent design review and A7b's exact integration. The parent
should freeze the accepted contract in a dedicated project spec and update task
artifacts before dispatching implementation. No A7c product activation, native
acceptance, commit, or integration is asserted by this research report.
