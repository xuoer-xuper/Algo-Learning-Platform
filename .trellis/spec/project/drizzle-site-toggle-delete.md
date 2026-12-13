# Drizzle Site Toggle And Delete

## 1. Scope / Trigger

A6b is the bounded replacement of toggleSite and deleteSite's native mutation
constructors after A6a. Parent accepts implementation GO2026-12-01 after both
complete strict programs, actual installed native137differentials/21controlled
seams/7negative controls/3qualified DDL cases and independent design review pass.
This approves the exact bounded implementation, not final product acceptance or
hosted integration. Original compiler/native artifacts remain frozen.

Approved production scope is electron/db/repositories/site/toggle-delete.ts
plus two expression substitutions/import in crud.ts. Keep A6a detail, both
lists, mapper/types, create/update/seeds/import, credential/cookie policies,
shared/IPC/preload/renderer, schema/history/recovery and versions unchanged.

## 2. Signatures

```ts
// Internal explicit-handle helpers; public exports remain unchanged.
toggleSiteRow(db: Database.Database, id: string,
  enabled: boolean, now: number): Database.RunResult
deleteCustomSiteRow(db: Database.Database, id: string): Database.RunResult
// Existing synchronous service and event contracts.
toggleSite(id: string, enabled: boolean): boolean
deleteSite(id: string): boolean
emitDataChanged(['sites'])
```

Malformed native diagnostic values do not widen the supported string/boolean/
millisecond API or IPC schemas. Return the original native RunResult object,
including descriptors and safe-integer fields; do not copy/destructure it.

## 3. Contracts

- Wrap only the supplied existing connection using createDrizzleClient. No
  helper lifecycle, caching, extra query, validation, error translation, clock,
  event, filesystem, prelookup, transaction, RETURNING or compensation.
- Toggle keeps getDb -> one nowMillis -> prepare -> enabled truthiness ->
  native run(flag, now, id). Put enabled ? 1 : 0 inside the post-prepare run
  object; use captured service locals without new getters/defaults.
- UPDATE sets exactly enabled and updated_at via SQL-wrapped named placeholders.
  Keep both run-object keys even when a diagnostic value is undefined. Current
  schema order already yields [flag, now, id]; object insertion order does not
  control Drizzle's SET order. No Date encoder, CTE or schema reordering.
- DELETE uses and(eq(id, sql.placeholder('id')), eq(is_builtin, sql`0`)) then
  prepare().run({ id }). Zero stays a SQL literal, not an additional parameter.
  Preserve physical deletion and native site_credentials ON DELETE CASCADE.
- Only SQL is_builtin=0 authorizes deletion. DTO isBuiltin===false is not
  equivalent: stored2/-1/TEXT/BLOB may map false but must not become deletable.
  Builtin toggles remain allowed; no new builtin or JSON check is introduced.
- Each original service tail stays two distinct result.changes > 0 evaluations
  with the conditional sites event between them. Do not cache changes or return
  a helper boolean. A controlled first/second getter error preserves its stage.
- Always execute the mutation, including same-value, missing, tombstoned or
  diagnostic NULL/undefined IDs. No null shortcut, IS NULL or added filter.
  Native arrays/objects may be binding containers; retain raw argument vectors.
- Native IGNORE0 returns false/no event. FAIL may preserve earlier trigger
  effects; ABORT rolls back the statement. No application compensation or catch.
  Preserve existing caller savepoints and notification scope around actual
  COMMIT, including deferred-FK failure and earlier partial autocommit effects.
- Only the existing sites topic is emitted, without credential or row payloads.
  Guarded throwing listeners stay isolated; synchronous reentrant listeners
  observe native effects at the original point. Delete never reads a clock.
- Existing IPC validates strict toggle object/bounded delete ID and refreshes
  user-script runtime only on true. Errors do not become false/success. The UI
  hide-delete flag is not authorization. No sites:update channel is added.
- Equivalence is for frozen030. Damaged DDL may produce differently quoted
  native messages; retain both exact messages as evidence and compare native
  class/code/stage only in those qualified cases. Never weaken startup checks.

## 4. Validation And Error Matrix

| Condition | Required behavior |
| --- | --- |
| Same-value or malformed-JSON row | Real mutation, original changes/event result |
| Missing/NULL/undefined ID | Native equality and write attempt, no early return |
| Builtin toggle / builtin delete | Allowed toggle / SQL refusal without event |
| Stored flag2/-1/TEXT/BLOB | Native SQL comparison, not DTO authorization |
| Undefined raw now, matched/missing | Original native constraint/no-match behavior |
| getDb/clock/prepare/run failure | Same stage and thrown identity; no later effects |
| First/second changes getter failure | Before event / after any event respectively |
| query_only/readonly missing row | Native write attempt can still fail |
| IGNORE/FAIL/ABORT | False/no event / throw with partial effects / rollback |
| FK cascade or deferred COMMIT failure | Native cascade and original rollback/topics |
| Alternate/closed/replaced handle | No cached connection, original native outcome |
| IPC false/throw | No script refresh, unchanged result/rejection |

## 5. Good / Base / Bad Cases

- Good: raw UPDATE3 and DELETE1 bindings, original native result and unchanged
  service clocks/notifications with synthetic credential cascades.
- Base: same-value toggle remains a real two-target UPDATE; missing deletion
  returns false without event only after its native statement completes.
- Bad: an invalid stored flag is mistaken for custom using mapper truthiness,
  or a NULL shortcut hides a readonly error. Neither is an ORM migration.
- Bad: Date encoding, dropping undefined SET, cached changes, extra zero bind,
  application cascade, new credential event or new transaction changes behavior.

## 6. Required Tests And Ownership

Use frozen independent original SQL and complete services. New behavioral tests
compare full rows/storage types/audits/cascades/results/descriptors/errors/topics,
exact prepare/run counts and argument identity/order. Retain matched literal/
Unicode/NUL/surrogate cases, native malformed containers, extreme raw instants,
strict flag authorization, both UPDATE OF targets, readonly, all trigger modes,
actual COMMIT/savepoints, clock/result errors, reentrancy and lifecycle.

Controlled result/getter seams are not labeled native behavior. Permanent native
tests run under the existing Electron runner on fresh contained synthetic
fixtures. Keep A6a and all old tests byte-identical. Parent may register only
new focused DB/native suites and the exact corresponding Vitest exclusion.
No SQL-budget exception, generic runner, dependency install or ABI rebuild.
Capture listener observations and assert outside guarded callbacks, which can
otherwise swallow test assertion failures. Diagnostic undefined values must not
be replaced by invocation-helper default parameters.

Negative controls reject encoder/omitted-target/binding-order/count errors,
early return, DTO-false deletion and cached changes. Native evidence must use
installed Electron/better-sqlite3, not an alternate-driver or mock substitute.
Original-source provenance belongs in review evidence, not source-text unit tests.

Both complete strict programs/full lint, independent review, serial native/DB/
full/UI/build and normal hooks/feature/integration CI precede acceptance. Keep
real-OJ login/manual gaps explicit. Maximum3agents; parent owns native/Git gates.

## 7. Wrong Versus Correct

```ts
// Wrong: extra builtin parameter or mapper-based deletion policy.
// where(and(eq(siteConfigs.id, id), eq(siteConfigs.is_builtin, 0)))
// if (!getSiteById(id)?.isBuiltin) deleteSiteWithoutSqlGuard(id)

// Correct: one raw ID binding and unchanged SQL authorization predicate.
.where(and(eq(siteConfigs.id, sql.placeholder('id')),
  eq(siteConfigs.is_builtin, sql`0`)))
.prepare().run({ id })
```

Wrong: store const changed=result.changes>0, notify and return changed.
Correct: preserve both original changes comparisons with the event between.
