# Drizzle User-Script Value Delete

## 1. Scope / Trigger

Activated on 2026-12-08 after independent A7i DESIGN_GO/DRAFT_SPEC_GO and
exact A7h acceptance: PR61, squashd76f8a1, CI48021066473. Migrate only deleteUserScriptValue's DELETE, through a dedicated
explicit-handle userScript/value-delete.ts helper. The wrapper receives one
import and one result initializer replacement. Keep value reads/setter, other
child tables, runtime/bridge product, schema/history and dependencies unchanged.

## 2. Signatures

`deleteUserScriptValueRow(db: Database.Database, scriptId: string, key: string):
Database.RunResult` is internal. Existing public
`deleteUserScriptValue(scriptId: string, key: string): boolean` and runtime
`deleteValue(scriptId: string, key: string): void` signatures remain unchanged.
No new environment, action ID, payload, input validation or public input type.

## 3. Contracts

- Use createDrizzleClient(db).delete(userScriptValues), with and(eq(script_id,
  sql.placeholder('scriptId')), eq(value_key, sql.placeholder('key'))), then
  public prepare().run({ scriptId, key }). Keep exactly two native arguments in
  that order. Bare placeholders retain raw binding and native failure behavior.
- Return the native RunResult object directly. Preserve prototype, descriptors
  and safe-integer fields. The wrapper keeps getDb/prepare/run, first
  `result.changes > 0`, conditional emitDataChanged(['scripts']), second
  `result.changes > 0` and return in their original order. Do not cache changes.
- Match script_id/key only. Include NULL/empty child IDs and deleted parents;
  no parent lookup, active filter, child-ID shortcut, LIMIT/RETURNING, clock,
  UUID, explicit transaction, input normalization or cached/new connection.
- Keep SQLite trigger/error/outer transaction behavior. Existing dataEvents
  buffering remains authoritative, including rollback and commit failures.
- Actual runtime checks its enabled cache first, invokes repository delete,
  then deletes its Map entry even if repository returned false. Repository
  failure keeps the cache entry. In direct calls without an enclosing event
  scope, synchronous notification precedes runtime Map deletion; an enclosing
  event scope retains existing delayed delivery. Runtime/bridge need no edits.
- Bridge generation/allowed-script/GM delete grant validation remains intact.

## 4. Validation & Error Matrix

| Condition | Required outcome |
| --- | --- |
| Matching value with NULL/empty id or deleted parent | Delete the matching row and preserve >0 event/result |
| Missing/repeated key | Execute DELETE, return false, no scripts event |
| Another script or another key | Preserve its row |
| getDb/prepare/run error | Same error identity/stage and no later wrapper action |
| First changes getter throws | No notification or second read |
| Second changes getter throws | Propagate after any first-read notification |
| readonly/query_only or trigger failure | Keep native error/effects and original notification boundary |
| Existing outer transaction rolls back | Preserve row and discard queued events |
| Runtime repository returns false | Remove cached key normally |
| Runtime repository throws | Keep cached key and propagate |
| Runtime script disabled | Reject before repository access |

## 5. Good / Base / Bad Cases

Good: a NULL-ID value under a deleted parent is removed by its script/key and
the original scripts event is delivered. Base: repeated deletion returns false
after executing the statement. Bad: a parent-active predicate leaves a row
behind; cached changes or checking repository boolean changes caller behavior.

## 6. Required Tests / Ownership

Freeze the full old wrapper and SQL with source provenance; the independent
oracle must not import the new helper. Use finite focused/native/caller evidence
for this mature DELETE construction; no new broad feasibility/cost project.

- Focused: normal/missing/NULL-empty/tombstone keys, both raw bindings, exact
  native RunResult, dual changes access/notification order, failures and absence
  of added queries/clocks/lifecycle changes. Diagnostic raw inputs stay labelled.
- Actual Electron: original constraints and preserved unrelated rows, finite
  trigger abort and readonly/query_only cases, closed/reopened handles, current
  transaction success/rollback and notification buffering; retain synthetic
  fixtures and close all handles. Assert outside guarded subscribers.
- Actual runtime with repository: success, no DB row but cached value, native
  failure, disabled script, direct event-before-cache observation; original
  bridge tests retain generation/script/grant coverage unchanged.
- Causal checks reject ID/parent filters, wrong key predicate, changes
  normalization and conditional cache removal. Do not weaken old assertions.
- Register exact focused/native entries and native exclusion, README/specs,
  independent whole-slice check, complete two type programs/full lint/related
  tests, parent-serialized native/all/UI/build, normal hooks/immediate push,
  exact feature CI, tested squash tree and exact PR8 integration CI.

Core and native/caller implementation ownership is disjoint. Parent owns
runner/spec/docs/Git and native/full gates. Max three agents, no recursive
delegation. Preserve original D worktree and all first failure evidence.

## 7. Wrong Versus Correct

Wrong: select by child ID first, add parent deleted_at IS NULL, cache changes,
return a copied result or remove runtime cache only after a true result.
Correct: one public DELETE with two bare placeholders, exact native result and
the original wrapper/caller sequence.

## Local acceptance evidence (2026-12-08)

Independent FINAL_GO requires no implementation fixes. Focused34/runtime6,
actual native8 with74/74 handles closed, complete production/test types, full
lint and UTC12files201tests pass. First full all275files4860tests/all native and
Electron/UI23 plus build pass;1257sources/12reviewed and protected D62 stay stable.
Normal hooks and exact remote identities are recorded in the task ledger.

The first focused failure was a new test expectation, retained with evidence:
native changes stays a number in safe-integer mode, while lastInsertRowid can
be bigint. Only that expectation was corrected; product and old tests stayed
unchanged. Preserve the actual result instead of coercing either property.

Final acceptance: workff6d9cf, PR62, featureCI48034834419,
squash233f57c, testedtree89136edd and exact PR8CI48036493575
all pass. A7i is integrated; Phase3 remains open.
