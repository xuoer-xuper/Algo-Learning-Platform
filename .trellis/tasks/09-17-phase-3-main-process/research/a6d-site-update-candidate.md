# A6d Site Update Feasibility Candidate

2026-12-01 continuation starts clean at integrated
476444a790b4b46c7f8220172736f98d6f1ea2b4, branch codex/drizzle-site-update.
PR47CI46628841119 and latest PR8CI46630608057 pass; PR8 is open/draft/base dev.
Parent verifies equal handoff/integration trees and freezes864original product,
config and test files. Original DHEAD20ee62c/62dirty and all prior evidence are
unchanged. This document authorizes isolated feasibility, not product edits.

## Smallest Boundary And Ownership

The sole gap is updateSite's one native UPDATE constructor. If proven and
independently approved later, production scope is new site/update.ts plus one
helper import and the original prepare/run expression in site/crud.ts. Keep
both lists, all A6a/b/c code, seed statements, mapper/types, import policy,
shared/IPC/preload/UI, credentials/cookies, schema/history/recovery/layout and
version unchanged. Do not correct the stale undefined-skipping shared comment
as part of this feasibility. Five site native constructors remain now.

- Implement worker owns only ignored tmp/a6d-site-update-feasibility sources,
  independent original oracles, compiler configs/type contracts/probe and
  research/a6d-site-update-feasibility.md. No actual native run or product edit.
- Independent checker owns only research/a6d-site-update-design-review.md and
  uniquely named ignored review logs; review exact candidate, compiler/probe
  and actual native/cost results. No product/test edits or actual native run.
- Parent owns candidate/task/spec/context, protected hashes/provenance, actual
  native/serial global gates, explicit design decision and Git integration.

Maximum3agents including parent; no recursive delegation. All workers use the
managed C worktree explicitly. No dependency install/rebuild, alternate driver,
user database, retained SQLite open/cleanup or original D edits. Fixtures are
fresh/contained, all handles close and proof remains retained after execution.

## Exact Public Candidate

Tentative prepareSiteUpdate(db: Database.Database) returns a typed facade
run(values: UpdateSiteValues): Database.RunResult. The payload contains name,
domainsJson, homeUrl, enabled, problemUrlPatternsJson, submitUrlPatternsJson,
loginUrlPatternsJson, loginUsernameSelectorsJson, loginPasswordSelectorsJson,
cookiePolicy, adapter, now and id, in that evaluation order. JSON outputs must
truthfully allow undefined; optional arrays allow null too. Required keys stay
present for explicit undefined. Public SiteConfigData/signatures do not widen.

Use createDrizzleClient on the supplied handle, then a public constant-row
site_update_values CTE with thirteen SQL-wrapped placeholder occurrences in
the original argument order. Public with/update/set assigns exactly twelve
existing columns using scalar SELECTs from carrier aliases; WHERE id equals
its final raw carrier id. Schema-order SET construction must not reorder the
bound vector. No id/is_builtin/created_at/deleted_at SET or extra predicate.
No raw UPDATE, private API/schema mutation, fabricated table, Date encoding,
untyped escape/assertion, caching, extra driver query, RETURNING or transaction.
The factory prepares eagerly and returns the exact native result untouched.
UPDATE-FROM is not approved as an interchangeable substitute in this candidate.

## Service And Caller Contract

Preserve outer getDb(A) -> one clock -> getSiteById(id) with its separate
getDb(B), accepted raw16 projection/invariant/mapper -> missing false OR full
{ ...existing, ...data } -> prepare on A -> original ordered run expressions ->
run -> unconditional sites event -> true. No input read on missing. Preserve
mapping errors before patch application, even when the patch could repair JSON.
Empty patches still rewrite every SET target and may canonicalize mapped JSON
and flags. A different/closed/replaced inner connection never replaces A.

Keep native object spread: own enumerable strings/symbols/ignored id/isBuiltin/
extra keys, proxy traps and enumeration order, throwing or mutating getters,
explicit undefined and enumerable __proto__ as data. Source getters run once
during spread. Later repeated optional reads are of copied properties; nested
toJSON/element getters and shared references still affect serialization.
Prepare follows the complete spread but precedes all thirteen run arguments.
Late JSON errors can precede earlier invalid native bind errors. No whitelist,
Object.assign, undefined skipping, shallow-copy replacement or early JSON.
Use original id in WHERE, not merged.id; never inspect the whole native result.
IGNORE0, same-value and post-lookup disappearance still emit/return true.

Keep current caller-owned actual COMMIT/savepoint/topic scopes and partial
autocommit effects. confirmImportSites retains includes/id reads, separate
stored builtin guard/detail read, update call and counter ordering. Overwrite
failure is outside create-only catch; no loop-wide catch, create fallback or
new batch transaction. Keep all repeated site.id reads, not cached DTO/IDs.
Actual confirm IPC keeps importer -> refresh -> legacy notify -> success, with
existing catch/error envelope and late committed-error possibilities. Direct
sites:update stays absent for credential-domain security. No public policy or
trusted-sender/vault/login claims follow from synthetic/mocked diagnostics.

## Proof Gates And Qualification

Independently freeze original UPDATE, entire current update service and import
caller from Git476444a, retaining the already integrated A6a detail boundary.
Do not use the old SELECT-star service oracle as the integrated baseline. Parent
verifies provenance outside runtime source-text tests; no old oracle changes.
Compile the exact helper/service expression in both complete production and
test strict programs, preserving every original include/reference and option.
Record truthful lint coverage and retain every failed authoring/native attempt.

Required native matrix is in both static reports: raw13vector/references/native
containers/first-invalid, all16stored cells/classes/untouched related state,
lookup/clock/A-versus-B/lifecycle, spread/proxy/symbol/ignored keys/undefined,
prepare/JSON stages, unreadable or undefined ignored results, native readonly/
query_only/constraints/IGNORE/FAIL/ABORT and exact12UPDATE OF membership, actual
deferred COMMIT/savepoint/events/reentrancy and import/IPC boundary controls.
Controlled faults are separate from actual-native stateful behavior. Capture
listener observations and assert outside guarded callbacks; never compare
caught harness assertions as equal database outcomes. Negative controls must
distinguish the specific wrong behavior, not identical generic TypeErrors.

Frozen030 is the physical-schema boundary. This UPDATE adds no omitted INSERT
column/default change. Full service still needs A6a's explicit projection even
for columns not SET. Record actual altered defaults/missing columns/views and
quoted-identifier diagnostic differences, never universal or per-write schema
validation claims. Schema, legacy history and startup/recovery stay unchanged.

Measure exact site-specific EXPLAIN/EQP, indexed equality, repeated scalar work,
carrier/update-payload spool with no/before/after/both triggers. Measure separate
construction and execution/full-call costs across repeated ordinary, maximum
schema-valid individual/50-item overwrite inputs and clearly larger synthetic
payloads. Validate actual Zod Unicode code-point limits with astral max/over
controls. Do not borrow prior notes/create timings or infer peak-memory/WAL/
latency guarantees from bounded file-backed measurements. Disclose regressions;
do not add cache or silently substitute another query to hide them.

Both complete strict proofs, parent-run frozen actual-native evidence and final
independent design review must precede governing spec/production GO. Permanent
focused/native/IPC, independent implementation check, full/UI/build and ordinary
hooks/required hosted gates remain later obligations. No old-test observer or
SQL-budget exception, release/tag/PR8 merge to dev/master or phase archive.
