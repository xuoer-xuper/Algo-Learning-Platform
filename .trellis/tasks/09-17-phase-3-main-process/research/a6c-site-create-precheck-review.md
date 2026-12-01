# A6c Site Creation Independent Static Precheck Review

2026-12-01. Active task09-17-phase-3-main-process, managed C worktree.
Reviewer owns only this report. This is a source-only review of
a6c-site-create-precheck.md, current create/import/IPC callers, schema and
installed library sources. No compiler, tests, native/SQLite execution, Git,
dependency operation, cleanup, D-drive access or recursive delegation.
A6b source and all existing reports/tests remain untouched.

## Status: NOT GO

No blocking static defect was found in the proposed create-only boundary or
eager fourteen-argument carrier direction. It is reasonable to consider a later
isolated feasibility candidate, not production implementation. No exact A6c
candidate, typecheck, generated-query execution, native equivalence or cost
acceptance exists in this review. A5e precedent and passing A6b gates do not
establish any of those A6c results.

## Confirmed Source Contracts

- electron/db/repositories/site/crud.ts:35 names fifteen INSERT columns and
  sends fourteen native arguments. is_builtin is literal0; deleted_at is omitted.
  Current order is id/name/domainsJSON/homeUrl/flag/problemJSON/submitJSON/
  loginURLJSON/usernameJSON/passwordJSON/cookie/adapter/now/now. The two now
  entries must retain the same captured raw value and diagnostic reference.
- Acquisition/clock occur before data.id and its conditional UUID fallback;
  prepare occurs before all later argument getters/JSON serialization. Preserve
  id || UUID rather than nullish fallback. The five optional array properties
  each have a truthiness read and a second read only on the truthy branch.
  Domains reads once; late serialization errors precede native binding errors.
- The service ignores the entire RunResult, always emits sites after a
  successful run, and returns the captured input/fallback ID rather than a
  selected stored value. IGNORE0 is still success/event/id. Input changes from
  a listener do not cause a new id read; native failures skip the success event.
- Existing JSON.stringify, nullish cookie/adapter handling, enabled truthiness,
  native constraint/trigger failures, caller savepoints/actual COMMIT scope and
  earlier autocommit effects must remain. Do not add validation, conflict policy,
  lookup, result inspection, compensation, transaction, caching or normalization.
- Six native statements remain in site crud/builtins after A6b. This one-INSERT
  slice would leave five: two lists, update and two seed statements. It avoids
  importing the deferred nullable-list and overwrite authorization decisions.

## Installed Drizzle Assessment

Read package text confirms Drizzle0.45.4/better-sqlite3 13.0.3/Electron43.4.0;
this is not new runtime evidence. sqlite-core/query-builders/insert.js:33 checks
all selected table keys/order, and sqlite-core/dialect.js:336 emits enabled table
columns in schema order. siteConfigs places the three login fields after
cookie/adapter/times/deleted_at, unlike the original argument order. Reordering
the values object is therefore not a native-binding-order solution.

The proposed public CTE can plausibly separate original placeholder traversal
from the required sixteen-column target projection. It must use fourteen raw
SQL-wrapped placeholder occurrences, including two references to now, and SQL
literals for builtin0/deletedNULL. Eager prepare must execute before constructing
the service's plain run payload. Every required key must be present even when
its value is undefined; serialized JSON types must truthfully allow undefined
without casts or widening the public create input.

The accepted notes/create.ts is a construction pattern, not proof that the
site-specific selection aliases/types/parameter order or plans pass. The exact
typed site query remains unbuilt. Do not use private dialect/schema mutation,
fabricated tables, raw INSERT or untyped SELECT to evade the public constraints.

Frozen030 deleted_at is nullable without a default, so explicitNULL is a bounded
proposal, not universal omission equivalence. Changed default/missing column/
view diagnostics must retain actual differences; no startup guard may be
described as per-write validation on a live/test handle. INSERT SELECT plans,
trigger NEW rows, constraint priority and materialization/construction/run cost
need site-specific native evidence, not borrowed notes timings.

## Caller Review And Clarifications

The settings UI normalizes and prechecks its draft, but native collision handling
remains necessary. Strict create IPC forbids isBuiltin and malformed public
inputs; optional arrays/string bounds and import limits remain unchanged.
registerSitesIpc.ts:72 refreshes scripts unconditionally after successful create,
including IGNORE0. Service failure skips refresh; refresh failure may follow
committed state. No output parser or sites:update route should be introduced.

confirmImportSites preserves two different failure boundaries. Each item first
executes overwriteIds.includes(site.id) outside the create catch. In the
non-overwrite branch only createSite and the following increment are caught;
IGNORE0 counts as imported, duplicates do not upsert, and earlier items remain.
The overwrite stored-builtin guard/update path is outside that catch and must
remain byte-identical. Confirm IPC catches loop/refresh/notification failures
into its existing error envelope, with refresh preceding notify on normal return.

Three nonblocking wording/implementation cautions for the later exact candidate:

- "Catch every creation failure" must not become catch every per-item field or
  iteration failure. Include the outer site.id/overwriteIds boundary in caller
  regressions; no loop rewrite is approved.
- "Do not generate new IDs there" means do not add a new generation policy or
  move UI normalization into the repository. Preserve the existing falsey-ID
  UUID fallback, including controlled fallback failure/output diagnostics.
- The precheck's closing "scoped lint" is an authoring check, not sufficient
  final acceptance. Require full project lint as well as both complete strict
  type programs and parent-owned serial native/DB/full/UI/build and hosted gates.

These are clarifications recorded here, not edits to another agent's report or
reasons to start production work. No unresolved product decision is silently made.

## Required Next Gates

1. Parent may separately authorize an exact ignored feasibility candidate and
   independently frozen original SQL/full-service oracle. Persist precise scope,
   eager API/payload, frozen030 qualification and disjoint ownership first.
2. Compile that exact query in both complete strict programs. Preserve literals,
   raw fourteen-binding count/reference/order, preparation before getters, both
   optional reads and ignored-result/event/returned-local behavior.
3. Parent runs fresh contained actual-native differential/negative controls,
   complete raw row/storage/trigger/constraint/error/event/caller matrices,
   actual COMMIT/lifecycle and site-specific plan/cost evidence. Distinguish
   controlled sentinels/getters from native behavior; retain failures unchanged.
4. Independently review those actual results and explicit qualifications before
   a governing executable spec/implementation GO. Only afterward add permanent
   focused/native/IPC tests and perform all frozen-source acceptance gates.

Keep A6a/A6b/old tests and protected evidence exact, no SQL-budget allowance,
dependency rebuild or generic runner rewrite. Concurrency remains at most3.
Verification here: static source inspection only; lint/typecheck/tests are not
run by design. Final recommendation remains NOT GO for A6c implementation.
