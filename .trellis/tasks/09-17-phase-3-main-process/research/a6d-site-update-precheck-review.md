# A6d Site Update Independent Static Precheck Review

2026-12-01. Active task09-17-phase-3-main-process, managed C worktree.
Reviewer owns only this report. Reviewed a6d-site-update-precheck.md against
current repository/service/import/IPC/UI/event paths, accepted A6a and A5d
contracts, physical schema and installed Drizzle/better-sqlite3/Zod sources.
No candidate, compiler, lint, test, native execution, dependency operation, Git,
cleanup, retained database access, D-drive access or recursive delegation.
Source paths below are relative to algo-electron/ unless otherwise stated.

## Status: NOT GO

No blocking static defect remains in the worker's update-only recommendation
or tentative eager thirteen-binding scalar-carrier direction. The worker fixed
one report-only compiler-gate description during cross-review: the actual two
complete strict programs are production and tests, not separate renderer/main
programs. The report also now explicitly retains the integrated A6a detail
boundary and ignored-result sentinels.

This is not approval of an exact candidate or production implementation. No
A6d query has been compiled or executed, and no A6d native equivalence or cost
result exists here. Accepted A5d/A6a/A6b/A6c results are precedents, not proof
for this thirteen-field UPDATE. Parent owns the separate A6c integration gate;
this review neither re-verifies nor advances that gate.

## Independently Confirmed Contracts

At electron/db/repositories/site/crud.ts:67, the service updates exactly twelve
columns with thirteen native arguments, in this sequence:

```text
name, domainsJSON, homeURL, enabledFlag, problemJSON, submitJSON,
loginURLJSON, usernameJSON, passwordJSON, cookie, adapter, now, originalID
```

The final predicate uses the original function argument, not merged.id. The
statement does not SET id/is_builtin/created_at/deleted_at and has no builtin or
tombstone filter. Converting this one statement leaves two native lists and two
seed constructors; it does not finish the site domain or phase3.

### Lookup, Spread And Serialization

- Preserve getDb(A), clock, getSiteById(id), its independent getDb(B), full
  detail mapping, missing return or complete spread, prepare on A, argument
  evaluation, run, sites event, true. A clock/provider or getter can replace or
  close the current handle in controlled diagnostics. Reusing B for the write
  or collapsing the acquisitions is not equivalent.
- Missing returns false before touching data at all. Found malformed JSON
  throws during mapping before any patch, even if the patch would replace that
  field. Accepted A6a explicit sixteen-column projection and stored-ID invariant
  remain unchanged; do not silently return to SELECT-star or widen public IDs.
- Keep the complete native spread. Every own enumerable string/symbol key is
  processed, including ignored id/isBuiltin and unknown keys. Preserve proxy
  ownKeys/descriptor/get order, getter failures/mutations, integer-key ordering
  and enumerable __proto__ as a data property. Inherited/nonenumerable keys are
  not copied; nullish/primitive diagnostics are not a new supported input API.
- Omitted fields and present undefined are different. Empty patches still
  rewrite every target and the captured clock; mapper filtering/canonicalization
  may change stored JSON or flags. Do not use a whitelist, Object.assign,
  deep clone, undefined-skipping partial SET or empty-patch shortcut.
- Source getters run once during spread. Later repeated optional-field reads
  read ordinary copied properties, not source getters. Arrays/objects are
  shallow aliases, so later getters or nested toJSON can alter subsequently
  serialized content. Keep prepare after the entire merge but before any run
  argument serialization. Late JSON errors can precede native rejection of an
  earlier invalid argument because all arguments evaluate before native run.

### Result And Events

The service ignores the complete RunResult: no changes or lastInsertRowid read.
Successful IGNORE0 or a row disappearing after lookup still emits sites and
returns true. A direct helper with missing/NULL ID must nevertheless execute
the native statement; it must not copy the service's missing-lookup shortcut.
Thrown mapping/merge/prepare/serialization/run errors propagate without the
later success event. Earlier autocommit or FAIL-trigger effects can remain.

Keep caller-owned synchronous transaction invocation, actual deferred COMMIT
failure, nested savepoint and notification scopes. Do not add batch atomicity,
compensation or new buffering. subscribeDataChanges guards listener errors;
test observations must be asserted outside guarded callbacks. Synchronous
listener reentrancy remains observable after run and before return.

## Installed Public Builder Assessment

sqlite-core/dialect.js:65 builds SET in table schema order, not object-key
order. siteConfigs puts cookie/adapter/updated_at before the three login fields.
utils.js:83 drops actual undefined SET values and wraps plain values in column
Params. Therefore a direct reordered .set object does not preserve the native
vector and can invoke timestamp_ms encoding rather than raw binding.

The worker's tentative eager factory is a plausible narrow direction: one
constant-row CTE with thirteen SQL-wrapped placeholders in original order;
public with/update/set uses scalar references for all twelve targets and the
original-ID predicate; prepare executes at the old prepare expression. A plain
run payload evaluates its fields in original order and contains every key even
when JSON.stringify returns undefined. No additional driver SELECT or bound
literal is proposed. The helper returns the exact native result and owns no
connection lifecycle, clock, mapper, validation, catch, transaction or event.

Installed session.js:69 forwards filled positional parameters to stmt.run;
sql/sql.js:361 distinguishes an absent key from a present undefined value.
This supports the proposed direction but is not exact-query strict/native
proof. A5d notes/content.ts has four scalar fields, not thirteen. No public API
name or payload type is approved by this review. Reject private dialect/schema
mutation, fabricated tables, raw UPDATE, Date coercion, casts or compiler
relaxation as escape routes. UPDATE-FROM is not silently interchangeable.

The UPDATE has no A6c extra deleted_at=NULL target. Preserve all four untouched
columns and exact twelve-target UPDATE OF membership. Frozen030 remains the
supported physical schema; changed views/defaults/removed columns need honest
diagnostic qualifications, not universal equivalence claims. In particular,
the full service still depends on A6a's explicit projection even for columns
the write itself does not touch. No per-write schema validator is introduced.

## Caller, Security And Refresh Review

The only production update invocation is importExport.ts:81. Successful
overwrite normally performs three getDb calls and two detail reads: the stored
builtin guard, then update's own outer acquisition and detail lookup. Do not
reuse the guard DTO, cache successive site.id getter reads, trust incoming
isBuiltin or move the guard into this helper. The original method id remains
the write target even when the later spread copies a different data.id.

includes/guard/update failures are outside the create-only per-item catch.
They abort the loop and leave earlier autocommit effects/events. Missing is
false without create fallback; successful IGNORE0 increments overwritten.
Non-overwrite create behavior and its separate catch remain exact.

The actual registered confirm handler executes importer, user-script runtime
refresh, legacy problem notify, success envelope. Its catch covers each of
those stages. Repository failure skips both callbacks; refresh/notify failures
can follow committed writes without rollback. Even zero-count success refreshes
and notifies. UserScriptRuntime.refresh increments generation, clears caches,
refreshes enabled-site snapshots and finally runs generation listeners; it must
not be moved into the helper or inferred from the independent data event.

Site events flow through the guarded bus and fixed50ms shell-only bridge. The
settings panel subscribes to sites and manually refetches after successful
confirm. A late confirm error can coexist with earlier site-event delivery.
These are separate existing paths, not redundant callbacks to collapse.

registerSitesIpc.ts:47 explicitly explains removal of sites:update because of
builtin credential-autofill domain/login-pattern privilege. Registration,
channels, preload and UI still have no such route. Keep the existing strict
full-import schema and caller-owned builtin protection; no new edit API,
credential/vault behavior or whitelist is authorized.

## Required Exact Evidence

Before any implementation GO, separately authorize and freeze an isolated
candidate plus independent original UPDATE/full-service/import oracles. Verify
Git provenance outside runtime source-text assertions. The complete service
oracle must account for the currently accepted A6a detail/invariant boundary:
the historical SELECT-star oracle alone cannot represent integrated failures
for projection-only missing columns. Do not alter old A6a/b/c oracles or route
expected outcomes through the new UPDATE implementation.

The next exact feasibility gate must include:

1. Both complete production and tests strict programs extended to include the
   exact candidate without narrowing existing coverage, plus truthful lint
   coverage. Exact serialized types must allow undefined where stringify can
   produce it; no public input widening or assertion-based workaround.
2. Actual installed Electron/better-sqlite3/SQLite original-vs-candidate evidence
   for all thirteen raw argument values/references and one prepare/run. Include
   numeric/string/BLOB/bigint instants/IDs, containers and first-invalid behavior.
   Same generic TypeError on both sides is not distinguishable provenance proof.
3. Complete raw sixteen-column rows/storage classes, untouched related rows,
   native results/errors/stages, counters, trigger OLD/NEW and audit effects;
   all twelve UPDATE OF targets and no four excluded targets. Include IGNORE0,
   FAIL versus ABORT, combined constraints, readonly/query_only and missing
   helper target versus missing service target. Controlled throwing result
   getters or undefined result must show that the service reads nothing.
4. Exact lookup/clock/A-versus-B, corrupt-row-before-patch, full-spread/proxy/
   symbols/ignored-key, omitted-versus-present-undefined, shallow-alias/toJSON,
   prepare-before-serialization and post-lookup-disappearance controls. Add
   real lifecycle, rollback/savepoint, actual deferred COMMIT and reentrancy
   cases, not just mocked success-shaped transaction functions.
5. Real import/registered-handler coverage for separate builtin recheck,
   counters, earlier committed items, overwrite failures outside the create
   catch, empty results, refresh/notify order and late failures. Diagnostic
   source getters are not an excuse to widen the strict renderer schema.
6. Site-specific plans and repeated prepare/run cost measurements with and
   without triggers: indexed equality, constant carrier, repeated scalar work
   and any materialization/update-payload spool must be disclosed. Include
   ordinary and maximum accepted individual/50-item import payloads, plus
   clearly separate large direct diagnostics. Installed Zod checks.js:272
   measures string Unicode code points; test actual astral max/over-limit
   schema controls rather than copying historical UTF-16/byte claims. No
   bounded result establishes a latency or peak-memory guarantee.

Unsafe alternatives must actually fail distinguishing controls: schema-order
binds, Date encoding, dropped undefined keys, missing SET targets, early
prepare/merge/serialization, skipped ignored getters/symbols, merged.id target,
collapsed handle acquisition, builtin predicate, empty-patch shortcut and
changes-gated events/return. Retain first failures and DDL/cost qualifications.

Only subsequent independent evidence review and a governing seven-section
contract can support bounded implementation GO. Permanent behavioral/native/
IPC coverage, both complete strict checks, full project lint, protected old
regressions and parent-owned serial DB/native/app/full/UI/build/hosted gates
remain separate final acceptance requirements.

## Findings And Scope Disposition

- Fixed in worker-owned report during cross-review: name the real production
  and tests compiler gates and explicitly retain their complete coverage. No
  product file was changed by either reviewer for this clarification.
- Not fixed, existing source-comment mismatch: src/shared/types/ipc/sites.ts:39
  claims update skips undefined, but actual full spread overwrites with present
  undefined. Parent and worker agree the code is authoritative; correcting that
  protected source comment is outside this static report-only scope.
- Not fixed, evidence not yet available: exact candidate compilation, native
  equivalence, thirteen-scalar plans/cost and formal design approval. These are
  required next gates, not findings that can be safely repaired in source now.
- No old-test observer exception is indicated. site-detail-callers.test.ts:78
  treats SELECT as detail and other statements as write; its original exact
  thirteen-argument and sequencing assertions should remain byte-identical.
  New behavioral tests must not weaken assertions, add broad WITH acceptance,
  change SQL budgets or silently rebaseline protected evidence.

Verification: static source/library/report inspection only. Lint, TypeCheck and
Tests were not run by design. No A6c pass is attributed to A6d. Final
recommendation remains NOT GO for A6d implementation.
