# A6c Site Creation Static Precheck

2026-12-01. **NOT GO: next-candidate research only.** This report proposes only
the `createSite` INSERT after A6b acceptance. A6b's 859-file source snapshot is
frozen while the parent owns serial acceptance gates. This report does not
implement, compile, execute or approve A6c, nor re-verify or accept A6b.

Only this research file is written. Inspection is source text in the managed C:
worktree, including installed Drizzle sources. No compiler, tests, SQLite/native
probe, dependency operation, Git operation, original D: worktree, user database,
retained recovery fixture or cleanup is involved. File references are relative
to `algo-electron/` unless prefixed `.trellis/`.

## Recommendation And Boundary

Consider the one native INSERT in
`electron/db/repositories/site/crud.ts:createSite` as the next bounded slice.
Unlike the remaining site lists it requires no public nullable-ID policy. Unlike
update/seeding it need not change a pre-read, merged object or batch iteration.
Its nontrivial part is exact preparation/getter/serialization/binding order,
not implementing new site-creation behavior.

The likely public-API direction is an eager explicit-handle prepare factory and
a one-row CTE carrying the original fourteen raw native arguments. This is only
a candidate: an exact implementation must pass both complete strict programs,
actual installed Electron/better-sqlite3 differential feasibility and independent
design review before the parent can record an executable spec and grant GO.

Do not combine the remaining two list reads, update, two seed prepares, import
conversion, site/credential security policies, IPC/UI changes, schema/history,
connection/recovery work or layout refactoring. Reuse the inventory in
`research/a6a-site-reads.md`; no outside-DB site BARE_SQL_BUDGET exception or
scanner relaxation is needed. Completion of this proposed slice would leave
five site prepares native: two lists, one update and two seed statements.

## Original SQL And Fourteen Bindings

The original INSERT names fifteen columns and omits `deleted_at`:

```sql
INSERT INTO site_configs (
  id, name, domains_json, home_url, enabled,
  problem_url_patterns_json, submit_url_patterns_json,
  login_url_patterns_json, login_username_selectors_json,
  login_password_selectors_json, cookie_policy, adapter, is_builtin,
  created_at, updated_at
)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
```

| Native position | Original argument expression |
| --- | --- |
| 1 | Captured `id` from `data.id || crypto.randomUUID()` |
| 2 | `data.name` |
| 3 | `JSON.stringify(data.domains)` |
| 4 | `data.homeUrl` |
| 5 | `data.enabled ? 1 : 0` |
| 6 | `data.problemUrlPatterns ? JSON.stringify(data.problemUrlPatterns) : null` |
| 7 | `data.submitUrlPatterns ? JSON.stringify(data.submitUrlPatterns) : null` |
| 8 | `data.loginUrlPatterns ? JSON.stringify(data.loginUrlPatterns) : null` |
| 9 | `data.loginUsernameSelectors ? JSON.stringify(data.loginUsernameSelectors) : null` |
| 10 | `data.loginPasswordSelectors ? JSON.stringify(data.loginPasswordSelectors) : null` |
| 11 | `data.cookiePolicy ?? null` |
| 12 | `data.adapter ?? null` |
| 13 | Captured `now` |
| 14 | The same captured `now`, including reference identity in diagnostics |

`is_builtin` is a SQL literal zero, not a fifteenth argument. The service never
reads `data.isBuiltin`. No prelookup, upsert, conflict clause, RETURNING, result
mapping, transaction or post-insert SELECT currently exists.

## Exact Service Evaluation And Failure Contract

Current order is getDb -> nowMillis once -> data.id once -> conditional UUID ->
native prepare -> left-to-right argument getters/JSON -> native run -> sites
event -> return captured id. The public signature remains
`createSite(data: Omit<SiteConfigData, 'isBuiltin'>): string`.

- Keep `||`, not `??`. Falsey direct-call diagnostic IDs invoke UUID; truthy
  values do not. A null/undefined input fails at `data.id` after acquisition and
  the clock, before UUID/preparation. UUID failure also precedes preparation.
  There is no additional fallback or normalization of the UUID result.
- Native preparation happens before every argument getter except `data.id`.
  Do not serialize/destructure the payload before preparing, or pass expressions
  to an argument-taking insert helper that prepares only after evaluating them.
  A prepare failure must prevent name/domains/homeUrl/enabled/optional reads.
- Domains is fetched once for JSON.stringify. Each of the five optional array
  properties is first read for truthiness and read again only if truthy. The
  second value can differ, be undefined or throw. Empty arrays are truthy and
  serialize to `[]`; a falsey first value produces SQL NULL without a second
  access. Caching those getters changes behavior.
- Preserve JSON.stringify itself, including array element reads, toJSON hooks,
  ordering, undefined output, cycles and bigint errors. Do not use a JSON column
  encoder, normalize/filter arrays, catch errors or replace undefined with NULL.
  All argument expressions finish before native binding starts: a late JSON
  error can precede the driver's error for an earlier malformed raw argument.
- Name/homeUrl/enabled/cookiePolicy/adapter are each fetched once at their
  original positions. Enabled uses truthiness, not boolean validation. Nullish
  cookiePolicy/adapter become NULL; empty strings and other non-nullish direct
  diagnostic values are not replaced. Public IPC validation stays strict.
- Keep both raw timestamp arguments. Do not encode Date, round, validate,
  substitute defaults, read the clock twice or convert values through strings.
  In diagnostic tests even a shared object used as now must be forwarded twice.
- Ignore the entire native RunResult. Do not read changes/lastInsertRowid,
  destructure it or condition success on it. A successful IGNORE0 still emits
  `['sites']` and returns the captured id even when no site row was inserted.
  A controlled undefined/throwing-getter result must not be observed by service.
- Returning the captured id is not returning the stored ID. Native TEXT affinity
  or Unicode encoding can alter stored representation without changing the
  original returned JS value. No input getter is evaluated after the event;
  listener mutation of data.id must not change the captured return value.
- Native prepare/run errors propagate at their original stage without a success
  event. FAIL can retain earlier trigger effects; ABORT can undo the statement.
  Do not compensate, translate errors, retry, add validation or claim atomicity
  across multiple direct/import calls. Earlier autocommit rows/events survive
  a later caught failure.
- Keep only the existing sites notification. Guarded subscriber failures are
  isolated, and synchronous reentrant listeners observe the original write/event
  point. Caller-owned transaction/savepoint and withDataChangeTransaction scope
  must still surround actual COMMIT, including deferred-FK failures. No new
  transaction, event queue or after-commit scheduler belongs in this helper.

Malformed direct-call/native probes are diagnostic compatibility cases, not a
proposal to widen string IDs, booleans, arrays or numeric millisecond APIs.

## Installed Public API Evidence And Candidate

Read-only package/source evidence: Drizzle0.45.4, better-sqlite313.0.3 and
Electron43.4.0 are the declared installed project versions. Runtime ABI, SQLite
version and the exact candidate still require evidence from a later authorized
actual execution; package text is not such evidence.

Relevant sources inspected:

- `node_modules/drizzle-orm/sqlite-core/query-builders/insert.d.ts` exposes public
  insert values/select/prepare APIs, including typed INSERT SELECT.
- `sqlite-core/query-builders/insert.js:select` requires the same selected keys
  in the same order as the complete table definition. `dialect.js:buildInsertQuery`
  emits every enabled target column in schema order, independent of supplied
  object order; ordinary values also apply missing-value/default handling.
- `better-sqlite3/session.js:run` fills placeholders and returns
  `stmt.run(...params)` unchanged. `sql/sql.js:fillPlaceholders` distinguishes
  missing keys from explicitly present undefined, and a column-encoded Param
  from a bare placeholder. SQL-wrapped placeholders are the existing way to
  preserve raw binding instead of timestamp_ms Date encoding.
- `electron/db/repositories/notes/create.ts` and
  `.trellis/spec/project/drizzle-notes-create.md` provide the accepted nine-bind
  eager CTE precedent. That approval is not proof for this site's fourteen-bind
  query, optional JSON effects, different schema or callers.

Current `siteConfigs` definition order is:

```text
id, name, domains_json, home_url, enabled,
problem_url_patterns_json, submit_url_patterns_json,
cookie_policy, adapter, is_builtin, created_at, updated_at, deleted_at,
login_url_patterns_json, login_username_selectors_json,
login_password_selectors_json
```

Plain insert values, even with object keys written in legacy order, would move
the three login bindings after cookie/adapter/times and would name the omitted
deleted_at column. Raw arrays/objects can act as native binding containers;
reordered arguments may change storage, first-invalid errors or binding counts.
Do not dismiss this as an SQL-format-only difference or reorder the schema.

The uncompiled proposal is:

1. An internal `prepareCreateSiteInsert(db)` eagerly prepares once on the supplied
   connection and returns a narrow typed `run(values): Database.RunResult`
   facade. It has no lifecycle/cache/getter/clock/JSON/event ownership.
2. A public `site_create_values` CTE selects fourteen SQL-wrapped named
   placeholders in the exact legacy argument order from constant `(select 1)`.
   The last two fields use the same now placeholder. Every payload key is
   present, including diagnostic explicit undefined; no ordinary column Param.
3. Public with/insert/select projects all sixteen schema columns in schema
   order from the carrier, adds SQL literal zero for is_builtin and SQL literal
   NULL for deleted_at. Use explicit aliases for constant fields, following the
   strict INSERT SELECT precedent; do not assume unaliased SQL typechecks.
4. Replace only the original prepare/run expression with
   `prepareCreateSiteInsert(db).run({ ... })`, retaining every original argument
   expression in its original left-to-right position in the plain payload.
   Acquisition/clock/id and event/return remain in crud.ts unchanged.

The eventual payload type must describe serialized inputs, including legitimate
JSON.stringify undefined results where applicable, without any/non-null/double
casts or public input widening. Exact types and emitted SQL are pending. Do not
use a private dialect, fabricated table, schema metadata mutation, raw INSERT,
arbitrary raw SELECT to bypass table-key checks or full untyped statement.

## Frozen030 Qualification And Cost Gate

`drizzle/0000_baseline.sql` and `src/main/db/schema.ts` define sixteen site fields;
deleted_at is nullable with no default. Original SQL omits it, whereas the
proposed public INSERT SELECT would name it with literal NULL. On frozen030
these represent the same intended cell, but this is NOT a general omitted-
column equivalence claim. It needs explicit parent acceptance after proof.

At minimum retain a changed-default diagnostic showing old omission versus new
NULL, missing/deformed-column diagnostics, and view/INSTEAD OF trigger cases if
discussed. Such altered DDL must not be silently called equivalent. Preserve
original errors as evidence and qualify any difference in native class/code/
stage/message; identifier quoting may differ on damaged schemas. Unchanged
startup/recovery schema checks are not per-write guards on a live handle or a
test override. Any future site schema change must reassess this assumption.

On frozen030 compare BEFORE/AFTER INSERT NEW values, all storage types and
combined constraint priority, not just the final mapped DTO. The carrier keeps
binding order but changes statement shape to INSERT SELECT; trigger plans may
materialize a wider row even when EQP lacks a MATERIALIZE label. Inspect actual
EXPLAIN and EQP with/without diagnostic triggers. Measure construction and run
cost separately for small, maximum bounded IPC and larger synthetic direct-call
JSON payloads. Notes' earlier accepted cost figures are not site measurements.
No cache, alternate driver or weaker coverage is an approved cost workaround.

## Existing Callers And Security Boundary

`src/features/settings/SiteManagementPanel.tsx` trims/lowercases a user-entered
ID, checks required fields/domain presence and the `[a-z0-9_-]+` rule, then
performs a detail precheck before `createSiteFromDraft`. The settings adapter
splits/trims/filters domains and problem patterns, trims homeUrl, and sends
id/name/domains/homeUrl/enabled=true/problemUrlPatterns. That UI precheck does
not replace native UNIQUE collision handling, including racing or imported
IDs. Do not move UI normalization into the repository or introduce a new ID
generation policy; preserve the existing repository's falsey-ID UUID fallback.

`src/shared/types/ipc/sites.ts` keeps strict create records with bounded nonempty
string id/name/homeUrl, enabled boolean, domains1..32, optional patterns up to64
and selectors up to32, bounded nonempty strings, and no isBuiltin field. Extra
fields, nullable IDs, non-booleans and empty domains remain rejected. Full import
records include boolean isBuiltin, with max50 sites and max50 overwrite IDs.
Do not widen these schemas for the database's nullable IDs or diagnostic probes.

`registerSitesIpc` invokes create synchronously, then refreshes the user-script
runtime unconditionally on successful return, then returns the exact result.
Consequently successful IGNORE0 still refreshes; a service error skips refresh;
a refresh exception can reject after committed creation. No output parser,
wrapper, new callback or sites:update route is introduced.

`confirmImportSites` first evaluates `overwriteIds.includes(site.id)` outside
either branch and outside the create catch. Preserve that failure boundary;
the per-item loop is not catch-all. It then has two distinct branches:

- Non-overwrite: call createSite without a stored-site prelookup; increment
  imported if it returns; catch every creation failure and continue. IGNORE0
  therefore counts as imported even without a new row. Native duplicate ID
  rejection, including a built-in collision, must not become replace/upsert.
  Incoming isBuiltin is ignored by create and remains SQL0 for new rows.
- Overwrite: stored `getSiteById(site.id)?.isBuiltin` guard before update remains
  unchanged. Do not trust preview, payload isBuiltin or UI state instead, and
  do not alter guard-read/update failure behavior as part of the create slice.

The confirm IPC wrapper refreshes and notifies after the loop and preserves its
success/error envelope. Partial earlier commits/events are not rolled back by a
later caught create failure. Existing preview/parser, mapper, domain matching,
credential/cookie/user-script permissions and authorization remain untouched.

## Required Evidence And Negative Controls

Before implementation GO, freeze a tiny original fifteen-column SQL oracle and
the complete original create service, independently copied rather than generated
from candidate metadata. Verify their provenance in review, not source-text
tests. Use the exact candidate in both complete strict programs and then actual
installed Electron/better-sqlite3 on fresh contained synthetic fixtures. Retain
candidate/source/bundle/runtime hashes, commands, exits and exact outcomes.

| Area | Required differential/controlled evidence |
| --- | --- |
| Basic state | Minimal/full optional input; enabled true/false; same/repeated IDs; built-in collisions; all sixteen columns and typeof; no unrelated table/schema/ledger changes |
| ID/UUID | Truthy raw string, whitespace/quotes/wildcards/NUL/surrogates; falsey fallback; changing/throwing ID getter; conditional UUID count/failure; returned local versus stored identity |
| Getter/JSON order | Every field stage; five optional first/second reads; changing truthiness/second value; arrays/toJSON/element hooks/cycles/bigint/undefined; prepare before getters; late serialization failure before native validation |
| Native vector | Exact fourteen args and reference order, both now entries, zero not bound; NULL/undefined/TEXT/BLOB/bigint/fraction/extreme time; arrays/objects and multiple invalid args using actual native outcomes |
| Result/event | Native result returned unchanged by helper and wholly ignored by service; IGNORE0 event/id; injected undefined/throwing-result getters; guarded listener isolation/reentrancy; no post-event input access |
| Constraints/triggers | UNIQUE/NOT NULL and combined priority; BEFORE/AFTER NEW values; IGNORE/FAIL/ABORT audit and partial effects; supported frozen030 omission and explicitly qualified changed-default/DDL cases |
| Lifecycle | Exactly one prepare/run per service call, alternate/read-only/query_only/closed/replaced handle, no implicit connection or cached lifecycle; native errors retain identity at captured boundary |
| Transactions | Autocommit sequence, nested savepoint/rollback and real deferred-FK COMMIT failure; caller notification scope, no compensation or extra transaction |
| Callers | Strict create rejection/forwarding, exact return/refresh ordering, service and refresh errors; import collision/IGNORE/partial failure counts, built-in protection, untouched overwrite branch |
| Plans/cost | Actual EXPLAIN/EQP without and with triggers; bounded small/max-input/large synthetic measurements, no unmeasured performance-equivalence assertion |

Controlled getDb/clock/UUID/prepare/run/event/result seams must be labeled as
controlled rather than native. Observe listener data and assert outside guarded
callbacks so callback exception isolation cannot swallow a failed assertion.
Do not let fixture defaults replace a deliberately supplied undefined.

Negative controls must actually be rejected: Date encoding; direct-values schema
bind ordering; adding a bound builtin0; missing undefined payload key/default
substitution; early payload evaluation; caching optional getters; replacing
`id || UUID` with nullish behavior; changes-gated events; returning selected
stored ID; introduced conflict-ignore/upsert. Retain changed-default divergence
as qualification evidence rather than disguising it as a passing parity case.

Feasibility only supports independent design review. Accepted implementation
still requires permanent independent focused/service/native/IPC regressions,
both full typechecks/full project lint, independent full-diff review and parent-owned
serial DB/native/full/UI/build gates on a frozen source snapshot, followed by
normal hooks and feature/integration CI. Existing A6a/A6b/old native statements,
assertions and protected evidence must stay exact. No release or real-OJ manual
acceptance follows from synthetic site tests.

## Anticipated Ownership If Later Approved

- Core: new `electron/db/repositories/site/create.ts`, exactly one expression
  substitution/import in crud.ts, new independent `tests/db/site-create-oracle.ts`
  and focused `tests/db/site-create-writes.test.ts` with caller coverage.
- Separate test ownership if dispatched: new `tests/db/site-create-native.test.ts`
  and `tests/ipc/sites-create-ipc.test.ts`; preserve all existing suites intact.
- Parent: accepted spec/task/docs, narrowly register new DB/native suites in
  `tests/verify.mjs` and the exact native exclusion in `vitest.config.ts`, own
  source/evidence protection, serial native/global gates and Git. No generic
  runner rewrite, SQL-budget exception, dependency install or ABI rebuild.

These are proposed paths/responsibilities, not authorization to create them.
Concurrency stays at most three total. No additional agent, test process or
native run is started by this static follow-up.

**Final status: NOT GO.** Next decision is whether to authorize an exact isolated
typed/native feasibility candidate with the explicit frozen030/default and cost
qualifications, then independent review. A6c and the remaining phase-3 work are
not complete or approved by this document.
