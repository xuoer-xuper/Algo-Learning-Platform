# Native Standalone User-Script Legacy Claim

## 1. Scope / Trigger

On2026-12-06 the parent accepts independent RETENTION_GO and retains the
single native `UPDATE OR IGNORE` in `claimLegacyScriptIdentity` under the
maintainer's standing authorization. A7e is integrated at52eccfa with exact
PR8 CI47633338384 passing; all384 executed inputs remain identical after merge.
The record is integrated at PR59/squashb845385 with tested treeaa89b130
and exact PR8 CI47756294340 passing on2026-12-07. Normal hooks and
full4675/UI23 push retry pass; the first EPERM log is retained, cause unproven.
This exception is limited to that standalone function and follows it if moved.
It does not cover either ordinary UPDATE in `updateScriptWithLegacyClaim`.

The standalone function remains exported through `userScriptRepository.ts`;
its current direct callers are identity repository tests. Production installers
use the separate transactional function. Do not create a new caller, remove the
API or merge the two functions as part of this decision.

Evidence: [source design review](../../tasks/09-17-phase-3-main-process/research/a7f-user-script-legacy-claim-design-review.md),
[actual experiment](../../tasks/09-17-phase-3-main-process/research/a7f-user-script-legacy-claim-feasibility.md)
and [independent evidence review](../../tasks/09-17-phase-3-main-process/research/a7f-user-script-legacy-claim-feasibility-review.md).

## 2. Signatures

```ts
claimLegacyScriptIdentity(id: string, namespace: string): boolean
```

The retained statement is:

```sql
UPDATE OR IGNORE user_scripts
SET namespace = ?, updated_at = ?
WHERE id = ?
  AND namespace IS NULL
  AND deleted_at IS NULL
```

The three positional inputs are the original namespace, `nowMillis()` and
original ID, in that order. Preserve the existing complete SQL template and
prepare/run call rather than reconstructing it for a cosmetic migration.

## 3. Contracts

- Call the original namespace value's `startsWith('local:')` before `getDb`.
  A true result returns false without DB, clock or notification. Keep original
  method receiver and JavaScript failures; no normalization or extra validation.
- Acquire the existing connection, prepare, then evaluate the clock as the
  middle run argument. A preparation failure precedes the clock. Bind raw values
  without Date encoding, extra reads, copied payloads or reordered parameters.
- Retain equality on the bound ID. NULL ID does not become `IS NULL`; empty ID
  and namespace keep their original storage and case-sensitive identity rules.
- Inspect `info.changes > 0` for the scripts event and independently inspect it
  again for the return value. Do not cache changes across the event, copy the
  native result, inspect rowid or reselect the target.
- Missing, tombstoned, already-claimed and canonical-conflicting rows follow
  the native result; zero changes returns false without scripts notification.
  Do not convert native exceptions into false with a new catch.
- The standalone function owns no transaction, connection lifecycle or file
  cleanup. Caller-owned transaction and `withDataChangeTransaction` scopes stay
  intact, including real COMMIT failure and caught inner rollback.
- No schema, dependency, runtime/ABI, migration/recovery, IPC or installer change
  follows from retaining this statement. A raw SQL count must not force an
  incompatible replacement or a misleading budget change.

## 4. Validation / Error Matrix

Observed on frozen030 with Electron43.4.0, Node24.18.1, ABI148, SQLite3.53.4,
better-sqlite3 13.0.3 and Drizzle0.45.4. The plain control changes only the SQL
conflict clause; it is not a complete Drizzle migration candidate.

| Case | Retained OR IGNORE | Plain UPDATE / other diagnostic |
| --- | --- | --- |
| Normal legacy claim, including empty namespace | Changes namespace/time, keeps complete parent/children, returns true and emits scripts | No replacement acceptance inferred |
| Existing active canonical identity | changes0, false, prior rows preserved, no event | Native UNIQUE error |
| Same conflict with diagnostic BEFORE audit | false, parent/children unchanged, BEFORE audit survives | Plain error rolls back audit; catch-false and prefilter also leave no audit |
| Diagnostic AFTER NOTNULL write followed by marker | Parent claim and later marker survive; true and scripts event | Native NOTNULL error rolls back current statement and marker |
| Real caller deferred-FK COMMIT failure | Callback succeeds and observes claim; COMMIT throws, parent/children and topics roll back | OR IGNORE does not suppress FK failure |
| Caught inner transaction rollback | Inner claim rolls back; only successful outer sites topic survives | No outer scripts write used to hide a leaked topic |
| query_only | Native READONLY failure, unchanged state and no scripts notification | No added connection recovery |
| Supplied closed handle | Original closed-connection TypeError; this case did not subscribe to events | No added connection recovery |

The canonical UNIQUE conflict is reachable under the actual frozen partial
indexes. Extra trigger tables and constraints are diagnostic DDL, not supported
schema extensions. These finite observations do not prove arbitrary malformed
bindings, external schema damage, full application startup or performance.

Direct baseline samples record DELETE journaling; actual initializer-backed
transaction samples record WAL, foreign_keys1 and synchronous1. Do not present
the first group's conditions as the production transaction conditions. No cost,
memory, throughput or performance-parity claim is part of this decision.

## 5. Good / Base / Bad Cases

- Good: retain the original standalone native statement and wrapper unchanged;
  independently migrate the separate transactional function only after its own
  design, exact candidate and verification gates.
- Base: the original normal claims behave as recorded; those cases alone do not
  prove replacement equivalence. The frozen canonical conflict and diagnostic
  side effects establish material differences from the tested controls.
- Bad: infer OR IGNORE equals plain UPDATE plus catch-false or NOT EXISTS, or
  switch to INSERT/REPLACE to access an unrelated conflict API.

Drizzle0.45.4's public SQLite UPDATE config/builder has no conflict-action
option, and its dialect emits ordinary UPDATE. Do not use private config,
monkey-patched dialects, invented table names, raw UPDATE hidden inside a builder
or dependency upgrades to claim this operation has been migrated.

## 6. Tests Required

The retention decision changes documentation and context only; the product
function, existing tests and runner stay unchanged. Validate documentation and
context consistency and run normal commit/push/CI gates for the recorded change.

Before revisiting the statement, compare the exact original and proposed query
on new isolated actual-native databases. Preserve complete 27-column parent and
four-child snapshots, raw inputs/results, exception stage and identity, query
count, ordered notifications and real transaction/COMMIT observations. Require
the canonical UNIQUE and BEFORE/AFTER causal controls above; simple success or
matching false alone is insufficient. Keep assertions outside guarded event
listeners and rethrow assertion failures from operation capture helpers.

The accepted finite probe has11 normal cases,3 policy groups/8 variants,
12 controlled seams and6 lifecycle groups; all25 connections close without error.
Source, bundle and dependency hashes must be stable. A commit-ID change alone
does not require rerunning an unchanged experiment, but relevant source/dependency
changes require renewed review. Never overwrite a first failure or reopen retained
databases to turn a failed sample into a passing one.

## 7. Wrong vs Correct

```ts
// Wrong as an assumed equivalent:
try {
  return plainUpdate.run(namespace, nowMillis(), id).changes > 0
} catch {
  return false
}

// Correct: keep the existing native prepare/run and original wrapper sequence.
const info = db.prepare(originalClaimSql).run(namespace, nowMillis(), id)
if (info.changes > 0) emitDataChanged(['scripts'])
return info.changes > 0
```

The example's `originalClaimSql` denotes the unchanged template already in the
function; it does not authorize moving preparation or extracting a shared query.
The retained BEFORE audit distinguishes the two paths even when both return false.
