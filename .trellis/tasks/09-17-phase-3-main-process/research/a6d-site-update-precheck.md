# A6d Site Update Static Precheck

2026-12-01. **NOT GO: source-only next-slice research.** Propose only the
`updateSite` UPDATE after A6c. No candidate was implemented, compiled or executed;
this report neither grants implementation approval nor re-verifies A6c. Parent
reported A6c PR46 CI46621173352 passed and squash458840c preserves tested tree
80e80abefd75fead8935934c0d2a14652a87b1c4. PR8 integration CI46623007913 was still
running at that handoff; this report makes no claim about its outcome.

Only this report is written. Inspection used source text, including installed
library sources, in the managed C: worktree. No test/compiler/native probe,
dependency operation, Git write, original D: access, retained SQLite fixture,
user database or recovery cleanup is involved. Paths below are relative to
`algo-electron/` unless prefixed `.trellis/`.

## Recommendation And Inventory

Take the single `electron/db/repositories/site/crud.ts:75` UPDATE next. It avoids
the unresolved list-ID/credential policy and the seed loop's two statements,
COALESCE behavior and per-item events. It is not a trivial `.update().set()`
replacement: binding order, eager preparation and complete object-spread
semantics are observable.

Five native SQL constructors remain in this site repository:

| Location | Remaining responsibility |
| --- | --- |
| `site/crud.ts:14` | Full list ordered by builtin/name |
| `site/crud.ts:22` | Enabled list ordered by name |
| `site/crud.ts:75` | Partial-input, full-target UPDATE proposed here |
| `site/builtins.ts:140` | Eager INSERT OR IGNORE reused by seed loop |
| `site/builtins.ts:145` | Eager COALESCE UPDATE reused by seed loop |

The inventory paths in this table abbreviate `electron/db/repositories/`.
Successful A6d would leave four native constructors, not finish the site domain.
Public Drizzle `.prepare()` calls in migrated helpers are not native SQL
constructors. Do not combine lists, seeds, import/security policy, schema/history,
IPC/UI changes, connection/recovery work, layout or a generic query framework.

## Exact Original Boundary

`crud.ts:67` retains public `updateSite(id: string,
data: Partial<SiteConfigData>): boolean`. Its UPDATE has twelve SET targets and
exactly thirteen positional native arguments, in this order:

| Position | Target / predicate | Original argument expression |
| --- | --- | --- |
| 1 | name | `merged.name` |
| 2 | domains_json | `JSON.stringify(merged.domains)` |
| 3 | home_url | `merged.homeUrl` |
| 4 | enabled | `merged.enabled ? 1 : 0` |
| 5 | problem_url_patterns_json | `merged.problemUrlPatterns ? JSON.stringify(merged.problemUrlPatterns) : null` |
| 6 | submit_url_patterns_json | `merged.submitUrlPatterns ? JSON.stringify(merged.submitUrlPatterns) : null` |
| 7 | login_url_patterns_json | `merged.loginUrlPatterns ? JSON.stringify(merged.loginUrlPatterns) : null` |
| 8 | login_username_selectors_json | `merged.loginUsernameSelectors ? JSON.stringify(merged.loginUsernameSelectors) : null` |
| 9 | login_password_selectors_json | `merged.loginPasswordSelectors ? JSON.stringify(merged.loginPasswordSelectors) : null` |
| 10 | cookie_policy | `merged.cookiePolicy ?? null` |
| 11 | adapter | `merged.adapter ?? null` |
| 12 | updated_at | Captured `now` |
| 13 | WHERE id = ? | Original function parameter `id`, never `merged.id` |

Never SET `id`, `is_builtin`, `created_at` or `deleted_at`. Keep native equality,
no additional builtin/tombstone predicate, lookup, RETURNING or no-op shortcut.

### Acquisition, Mapping, Spread And Preparation

The direct service sequence is:

1. Outer `getDb()` captures handle A, then `nowMillis()`.
2. `getSiteById(id)` independently calls `getDb()` and can receive handle B
   (`crud.ts:27`). It prepares/reads/maps before any inspection of `data`.
3. Missing returns false. Otherwise `{ ...existing, ...data }` completes.
4. Prepare the UPDATE on captured handle A, not whichever handle is current now.
5. Evaluate all thirteen run arguments left to right, then execute native run.
6. Ignore its result completely; `emitDataChanged(['sites'])`, then return true.

The ordinary provider returns the same connection, but merging the acquisitions
or reusing B changes controlled replacement/close/reinitialization behavior.
Missing still consumes the outer acquisition and clock and the inner detail
read; it does not evaluate patch getters or prepare a write. Lookup errors and
bad stored JSON propagate before merge, even when a supplied patch could repair
that JSON. `getSiteById` retains the accepted A6a stored-ID invariant/projection;
A6d must not undo it or introduce a nullable public ID.

`site/types.ts:46` maps JSON arrays with string filtering, required domains with
unconditional JSON parsing, optional JSON by stored truthiness, flags with
numeric `=== 1`, and cookie/adapter with nullish handling. An empty patch still
rewrites all twelve targets from that DTO: it may canonicalize JSON and stored
flags. Do not update only supplied keys or return early for `{}`.

Keep native object spread, not a whitelist, Object.assign, destructuring or
lazy merge. It copies all own enumerable string and symbol properties in JS
enumeration order, including ignored `id`/`isBuiltin`, extras and explicit
undefined. Integer-index keys, symbol keys, proxy ownKeys/descriptor/get traps,
getters that throw or mutate later properties, and enumerable `__proto__` are
observable. Inherited/nonenumerable keys are not copied. Nullish/primitive
patch diagnostics retain ordinary spread behavior without new validation.

Each source getter is evaluated once while spreading; the merged properties
are ordinary data properties. The optional expressions subsequently read
merged properties twice, not the original source getters twice. Arrays/objects
remain shared references, so `toJSON`, element getters and mutations of later
objects can still change later serialization or throw. Preparation must remain
after the complete spread but before this serialization. All run arguments
finish evaluating before native binding validation, so a late JSON failure can
precede an earlier invalid native argument's error. Do not normalize undefined
to null, sanitize, stringify early or change first-failure order.

`src/shared/types/ipc/sites.ts:39` contains a stale comment claiming update skips
undefined fields. The actual full-spread service is authoritative. This report
does not edit that source comment or repeat it as a behavioral contract.

### Result, Transactions And Reentrancy

The service never reads `changes`, `lastInsertRowid` or any result property.
Successful IGNORE0, a target removed after lookup and a same-value update still
emit sites and return true. Native/merge/JSON/prepare failures throw without a
later event; an earlier autocommit/trigger effect is not automatically undone.
No result gate, compensation, extra event or transaction is authorized.

`electron/shared/dataEvents.ts:8` buffers within caller-owned scopes;
`:17` guards listener failures and `:33` scopes the synchronous transaction
invocation including actual COMMIT. Preserve nested scopes/savepoints, failure
discard and synchronous listener reentrancy. Assertions inside guarded
listeners can be swallowed: capture observations and assert outside callbacks.
This is a preservation-only no-op-event exception, not a new general policy.

## Only Production Caller And Public Security Boundary

The only current production invocation is
`electron/db/repositories/site/importExport.ts:81`. The repository facade merely
re-exports update. `confirmImportSites` first reads `site.id` for
`overwriteIds.includes`, then independently calls `getSiteById(site.id)` as the
stored builtin guard, then calls `updateSite(site.id, site)`. The successful
overwrite path normally has three getDb calls and two detail reads, not one.
The enumerable incoming id is also read during the later spread. Preserve
dynamic getter/error ordering in diagnostics rather than caching these reads.

Preview is not authorization. The stored builtin check must remain in confirm;
the guard uses the existing mapper's exact numeric-1 policy. Do not trust the
incoming `isBuiltin`, convert the guard into a new SQL predicate, or widen its
semantics as an incidental refactor. Missing returns false and does not fall
back to create. A successful IGNORE0 increments `overwritten` despite no change.
Overwrite/includes/guard/update errors are outside the create-only catch;
they abort iteration, retaining earlier autocommit effects and events. Do not
move a catch around the loop or add batch atomicity.

`electron/ipc/registerSitesIpc.ts:47` documents why `sites:update` was removed:
it could redirect builtin credential-autofill domains/login patterns. Keep it
absent from registration, shared channels, preload and UI. The actual path is
`SiteManagementPanel.tsx:92` -> `settingsApi.ts:124` ->
`src/preload/index.ts:379` -> confirm IPC at `registerSitesIpc.ts:156`. UI/API
paths in that sentence are under `src/features/settings/` unless fully prefixed.

The handler validates the existing strict full-import schema, calls the
repository, refreshes the user-script runtime, sends the legacy problem notify,
then returns success. Its catch converts any of those failures to the same IO
envelope. A refresh failure after committed writes skips notify; a notify
failure can also follow committed writes. Do not promise rollback or call
either after a repository throw. Site bus delivery is independent of this
legacy callback; the panel subscribes to sites (`:29`) and manually reloads on
successful confirm (`:104`). Preserve both paths without a UI rewrite.

## Public-API Candidate, Still Uncompiled

Installed Drizzle0.45.4 `sqlite-core/dialect.js:65` builds SET in table schema
order. `src/main/db/schema.ts:364` orders cookie/adapter/updated_at before the
three login fields. Direct SET placeholders therefore yield positions7-12 as
cookie, adapter, now, login URL, username, password instead of the original
login URL, username, password, cookie, adapter, now. Reordering the SET object's
keys cannot fix that. `utils.js:83` also removes direct undefined SET values and
wraps plain values in column Params; timestamp_ms encoding is not raw binding.

The narrow candidate is a tentative `prepareSiteUpdate(db)` factory returning
an object with `run(values: UpdateSiteValues): Database.RunResult`. Prepare
eagerly at the old prepare expression, after spread. Evaluate a plain payload
object's fields in the exact thirteen-expression order at the old run boundary;
keep every placeholder key present, including diagnostic undefined. Required
JSON stringify outputs may be undefined; exact payload inference/signature must
be compiled, not hidden by assertions or new public type widening.

Use the supplied handle with createDrizzleClient and public
`$with('site_update_values').as(select(...).from(sql constant (select 1)))`.
The one-row carrier projects thirteen SQL-wrapped raw placeholders in the
original argument order, id last. Public with/update/set assigns exactly the
twelve old targets using scalar SELECTs from their carrier aliases; WHERE uses
native site ID equality with the carrier's id scalar. Only those thirteen
placeholders bind; scalar references add none. No extra driver SELECT occurs.
Return the exact native result; the service still ignores it. No global
connection, clocks, caches, validation, catch, events or transaction in helper.
Direct helper missing/NULL/undefined-ID diagnostics must execute native equality
and the write statement, unlike the service's existing missing-lookup return.

This resembles `electron/db/repositories/notes/content.ts:6`, whose accepted
four-bind scalar carrier is a reuse precedent, not proof for thirteen fields.
Installed public types expose with/update (`sqlite-core/db.d.ts:88`), SQL SET
values (`query-builders/update.d.ts:26`) and UPDATE-FROM (`:76`). UPDATE-FROM is
an alternative to evaluate only if separately authorized; a simpler-looking
query may spool the whole update payload or change affinity/plans. Do not use
private dialect mutation, fabricated/reordered tables, hidden raw UPDATE,
encoder bypass casts or a cross-domain generic helper.

`better-sqlite3/session.js:69` fills placeholders then calls stmt.run with
positional spread. `sql/sql.js:361` distinguishes absent keys from present
undefined. Source inspection suggests this carrier can preserve native vector
order, but does not establish SQLite behavior, strict types or cost.

## Evidence Required Before Any GO

An explicitly authorized isolated candidate needs all of the following before
parent acceptance and a governing executable spec:

| Gate | Required evidence |
| --- | --- |
| Exact compiler proof | Both complete production and tests strict programs, extended to include the exact candidate without narrowing existing coverage; full lint, no casts/any/non-null/skip weakening |
| Independent oracles | Freeze original UPDATE and complete current update service separately, plus original import caller; retain the accepted A6a detail/invariant behavior; review provenance outside runtime source-text assertions; do not edit A6a/b/c oracles |
| Real native driver | Actual installed Electron/better-sqlite3/SQLite identity and original-vs-candidate operations; mocks/alternate SQLite are supplementary only |
| Vector / raw values | Exactly one prepare/run and thirteen raw args/references; all keys, undefined/null, numeric/string/BLOB/bigint times and IDs, arrays/objects/containers, native first-invalid behavior |
| Stored state | Full sixteen site columns/storage classes, unrelated and credential/script data, schema/ledger, trigger audit, result/error class/code/stage, events and import counters |
| Lookup / lifecycle | Outer acquisition/clock/inner read errors; missing and malformed JSON before patch; A != B, close/reopen, closed A during inner read, removal/change after lookup; no hidden handles/cache |
| Spread / arguments | All own enumerable keys and symbols, ignored-field getters, explicit undefined, proxy traps, nullish/primitive diagnostics, nested toJSON/JSON errors and old prepare-before-run-args order |
| Trigger / constraints | All twelve UPDATE OF targets, none of four excluded columns; same-value, IGNORE0, BEFORE/AFTER, FAIL audit versus ABORT, combined constraints and first failure, query_only/readonly; throwing result getters/undefined-return sentinels prove ignored result |
| Transaction / caller | Real outer/nested transaction and savepoint, deferred-FK failure at actual COMMIT, scoped events, listener reentrancy/failure, partial import autocommit and builtin refusal |
| IPC | Unchanged strict input and absent update channel; import counts and repository/refresh/notify failure sequencing without fake rollback or credential scope widening |
| Plan / cost | Site-specific EXPLAIN/query-plan and measured prepare versus execution cost, repeat samples and both trigger states; disclose limitations, not borrowed A5d/A6c timings |

Distinguishable unsafe controls must reject schema-ordered native binding,
timestamp Date encoding, omitted undefined keys/SET targets, extra predicate or
binding, null/empty-patch shortcuts, changed-target-only UPDATE, collapsed DB
acquisition, early merge/serialization/prepare, skipped ignored getters/symbols,
new builtin filtering and changes-gated event/return. Use failures that actually
distinguish controls; identical generic TypeErrors alone do not prove native
first-invalid provenance.

The two real compiler gates are tsconfig.json and tsconfig.tests.json, not
separate renderer/main programs. The pre-A6a SELECT-star oracle remains useful
historical evidence but alone cannot represent the accepted detail projection's
removed-column failures or stored-ID invariant in a full A6d service baseline.

For query plans, establish indexed site-ID equality and disclose materialized
carrier/update-payload spools or repeated scalar work. Thirteen scalar uses may
cost differently from the notes precedent. Measure ordinary and maximum
schema-accepted full imports (up to50 sites/overwrite IDs), individual updates,
large direct synthetic inputs, with and without triggers. The actual schema at
`src/shared/types/ipc/sites.ts:24` bounds IDs/names200, homeURL4096, domains32x253,
patterns64x512, selectors32x512 and cookie/adapter64. Installed Zod
`v4/core/checks.js:272` counts string Unicode code points, not UTF-16 units or
UTF-8 bytes; include astral maximum/over-limit controls through the actual schema.
Direct oversized diagnostics are not public API support. No latency, future
SQLite plan or peak-memory guarantee follows from bounded measurements.

Frozen030 remains the physical-schema scope. The UPDATE still names only its
twelve targets, so A6c INSERT's omitted-default/explicit-NULL delta is not an
A6d SET change. The full service still has A6a's explicit projection prerequisites
even for columns the write helper omits. Qualify altered tables/views/defaults,
removed projection-only columns and native quoted-identifier error wording;
never repair schema or weaken startup/recovery checks to make a probe pass.

## Proposed Implementation Boundary, Not Authorization

If separately approved, expected product changes are one small site/update.ts
helper and only the import/prepare-run expression inside crud.ts:updateSite.
Keep acquisition, clock, existing lookup, spread, event and return text intact;
retain all other services, mapper/types and callers. Add new dedicated update
oracle, focused differential/native and IPC regressions, following existing
DB-runner/native-harness containment and parent-owned serial acceptance.

`tests/db/site-detail-callers.test.ts:78` already classifies SELECT as detail and
other statements as write. Its lifecycle assertion (`:118`), exact thirteen
arguments (`:149`) and separate import guard read (`:340`) should survive a WITH
UPDATE unchanged. The bounded source scan found no required update-classifier
exception. All old tests/assertions/oracles remain protected; do not import the
notes content's two observer exceptions. Any genuine blocker needs separate
scope approval, not weakened assertions or silent protected-hash rebaselining.
Existing A6c import tests inject current updateSite; they are not an independent
original-update oracle for A6d.

After feasibility and independent design GO, implementation still requires
both complete typechecks, full lint, focused old/new regressions, independent
review, permanent actual-native/IPC coverage, parent serial DB/native/app/full/
UI/build gates and normal-hook hosted CI. Preserve prior native/app cases,
original D: dirty files and every recovery artifact. No retained database should
be opened even readonly during static work. Until exact evidence and approval
exist, the next slice remains **NOT GO**.
