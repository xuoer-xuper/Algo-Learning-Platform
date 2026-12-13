# A6e Remaining Site Queries: Static Precheck

Status: **NOT GO**. This is source-only next-slice research, not an executable
candidate, diagnostic-contract exception, design approval or implementation
authority. No compiler, tests, native runtime, SQLite connection or Git operation
was run for this report. Only this report is owned by its author.

The parent reports A6d accepted at integrated
`b64134ef1b9f1f0fdca249a3729c61dbfc4129d7`, including PR48 CI46655560818 and
integration PR8 CI46657156617. That acceptance does not cover A6e. The existing
869 product/config/test files, original D worktree and retained probe/recovery
artifacts remain outside this assignment. Source paths below are relative to
`algo-electron/`; historical `research/a6a-site-reads.md` is inventory evidence,
not authorization for the remaining operations.

## Recommendation And Remaining Inventory

Recommend a **seed UPDATE-only binding-representability decision** next. Do not
yet authorize an executable feasibility probe. The two seed constructors share
an orchestration contract, but need not be converted together: retain the native
INSERT exactly and replace only the second eager preparation if a reviewed
public-API representation or explicitly bounded compatibility decision exists.

| Remaining constructor | Current source | Reason not immediately implementable |
| --- | --- | --- |
| getAllSites | `electron/db/repositories/site/crud.ts:12` | Nullable stored IDs reach credential and renderer consumers; read/output policy is unresolved |
| getEnabledSites | `electron/db/repositories/site/crud.ts:20` | Nullable IDs reach ordered parser selection and script binding; detail's non-null proof does not apply |
| Seed INSERT OR IGNORE | `electron/db/repositories/site/builtins.ts:140` | Installed public INSERT conflict API does not directly represent OR IGNORE's full constraint behavior |
| Seed COALESCE UPDATE | `electron/db/repositories/site/builtins.ts:145` | Native one-object named binding differs from Drizzle positional placeholder filling |

UPDATE-only avoids a public nullable-ID policy and leaves INSERT conflict/default
semantics unchanged. It would remove one constructor and leave three, not finish
the site domain. There is no site entry to decrease in BARE_SQL_BUDGET: the guard
excludes `electron/db/` and `src/main/db/`. No architecture-budget or old-test
observer exception follows from this recommendation.

## Exact Seed Orchestration

`builtins.ts:137` is the reference, with these observable stages:

1. Acquire the current handle once, then capture nowMillis once.
2. Prepare INSERT, then prepare UPDATE, before entering the seed iterator or
   reading a seed field. A failed second prepare must not leave a first INSERT.
3. Iterate the seven private seeds in their existing order: codeforces, acwing,
   nowcoder, vjudge, pta, luogu, leetcode-cn. Keep every name/domain/pattern/
   selector/cookie/adapter literal and array order unchanged.
4. Evaluate the thirteen INSERT arguments left to right and run INSERT.
5. Only after INSERT returns, construct the eight-property UPDATE object in its
   existing order and run UPDATE. Ignored INSERT does not skip UPDATE. Do not
   precompute or share the two rounds of JSON serialization.
6. Only after both runs, evaluate `inserted.changes > 0 || updated.changes > 0`.
   Read inserted.changes once; read updated.changes once only if the first
   comparison is false. Emit `['sites']` for that iteration if either is positive.

Do not clone, destructure, normalize or inspect the native results in a helper.
An inserted.changes getter failure occurs after both writes; an unreadable
updated result need not be accessed when inserted.changes is positive. Neither
lastInsertRowid nor any other result field is read. The public function remains
synchronous and returns void.

There is no local transaction, catch, batch aggregation or final event. A later
failure stops iteration; prior autocommit effects/events survive. A successful
current INSERT followed by failed UPDATE can remain committed without that
iteration's event. Existing `withDataChangeTransaction` callers can collect or
discard topics; do not introduce a scope or change their actual COMMIT handling.
Subscriber isolation remains owned by `electron/shared/dataEvents.ts:17`.

### INSERT Kept Exact

INSERT targets fifteen columns, omits deleted_at, and uses literal enabled=1 and
is_builtin=1. Its thirteen native positional arguments are:

```text
id, name, JSON(domains), homeUrl, JSON(problemUrlPatterns),
JSON(submitUrlPatterns), JSON(loginUrlPatterns), JSON(usernameSelectors),
JSON(passwordSelectors), cookiePolicy, adapter ?? null, now, now
```

The same captured time serves every seed and both timestamp positions. Keeping
this SQL and call site exact is the proposed split boundary, not permission to
move the INSERT after UPDATE or prepare either statement lazily inside the loop.

Installed `sqlite-core/query-builders/insert.js:79` implements
onConflictDoNothing as `ON CONFLICT DO NOTHING`; `sqlite-core/dialect.js:336`
emits `INSERT INTO` in schema column order. That is not general equivalence to
`INSERT OR IGNORE`: NOT NULL/CHECK conflict handling differs, including NOT NULL
columns already present in frozen030. Trigger behavior and failed/ignored-write
results also need independent proof. Normal seven-seed success is insufficient.
A future INSERT candidate would separately need raw13 order, no time encoder,
fifteen-versus-sixteen-column/default qualification, literal flags, constraints,
triggers and original eager lifecycle. Neither INSERT conversion nor a qualified
replacement is approved here.

### UPDATE State And Object Contracts

UPDATE SET contains exactly seven COALESCE assignments, in legacy SQL order:

```text
problem_url_patterns_json, submit_url_patterns_json,
login_url_patterns_json, login_username_selectors_json,
login_password_selectors_json, cookie_policy, adapter
```

Keep `WHERE id = @id AND is_builtin = 1` with literal 1 and no deleted predicate.
COALESCE fills only SQL NULL; empty strings, malformed/empty JSON and other
non-null storage remain untouched. Do not change name, domains_json, home_url,
enabled, is_builtin, id, created_at, updated_at or deleted_at. In particular,
reseed must not enable a disabled site or update a custom collision row.

The matched row is still updated when all seven columns are already non-null.
Do not add a changed-only WHERE, pre-read or JSON validation. Such an UPDATE can
report changes and fire triggers/events despite unchanged cell values; exact
normal reseed counts must be established with the actual driver.

Native `.run` receives **one plain object**, not eight positional arguments.
The object construction order is id, problemUrlPatterns, submitUrlPatterns,
loginUrlPatterns, usernameSelectors, passwordSelectors, cookiePolicy, adapter.
The SQL named-bind encounter order is the same sequence with id moved last.
All eight own properties exist; adapter uses nullish fallback. The private
literal seeds currently produce eight string values under ordinary JSON
serialization. This is not a public API accepting arbitrary binding objects.

## Named Binding Is The Immediate Unresolved Gate

Installed source evidence, not a native experiment:

- `better-sqlite3/src/objects/statement.cpp:34` builds the named map in SQL
  parameter-index order. `src/util/binder.cpp:120` checks each named property's
  ownership, gets it, then binds that value before visiting the next property.
  Extra object keys are ignored, including unused getters. Inherited-only names
  do not satisfy the own-property requirement. A present undefined binds NULL.
- `binder.cpp:163` distinguishes a plain object from arrays, buffers and other
  values; a single object is the named container. An array stored as a named
  property's value is a scalar binding error, not a top-level positional array
  to flatten. Object-prototype/proxy and missing-property failures are distinct.
- `drizzle-orm/sql/sql.js:361` resolves all placeholders with `name in values`
  and reads their values into an array before native binding. That accepts
  inherited properties and changes missing-key errors and getter/first-invalid
  interleaving. `better-sqlite3/session.js:69` then calls `stmt.run(...params)`.
  Passing a named object to Drizzle's public run is not preserving a named object
  at the native boundary.
- `sqlite-core/dialect.js:65` builds SET in schema order. A direct seven-field
  SET visits problem, submit, cookie, adapter, login, username, password, then
  WHERE id; it does not retain the original named-bind order. Prior scalar-CTE
  techniques can address parameter order, not the named-object semantics above.

Thus a same-row happy-path comparison cannot prove the original binding
contract. For example, legacy binding can fail at an early invalid scalar before
a later throwing getter; Drizzle fills later placeholders before the driver can
reject that scalar. Spreading the object also wrongly reads unused getters.
Extra keys, inherited keys, arrays and plain-object-valued properties need
separate witnesses, not a generic assertion that both versions throw.

Before any candidate authoring, the parent and independent reviewer must choose:

1. Require exact named-object diagnostics and demonstrate a supported public
   builder/execution path preserving them. No such path is established here.
2. Explicitly consider a narrow contract qualification for the actual internal
   eight-own-data-property payload, with observable differences documented and
   unreachable/controlled seams identified honestly. This requires a separate
   reviewed decision, not an assertion that literal seeds make differences safe.
3. Retain the native UPDATE until representation is resolved, and separately
   research another bounded slice. Do not force a conversion to reduce a count.

No option is accepted by this report. Do not export or parameterize the private
seed array, add runtime validation, emulate the binder, patch the dependency,
use private statement/session members, fabricate/reorder the shared schema, or
hide a raw UPDATE/native bridge behind an ORM wrapper. Any diagnostic seam must
be labeled controlled, not misreported as an ordinary public seed input.

## Why Lists Need A Separate Policy Decision

Both lists call getDb -> prepare -> all with zero arguments, then map the whole
materialized result left to right. All-sites order is is_builtin DESC/name ASC;
enabled order is name ASC with SQL literal enabled=1. There is no tombstone
filter, limit, tie-breaker, JS sort or row suppression. First-match consumers
make ordering security- and behavior-relevant.

`src/main/db/schema.ts:364` accurately permits repeated NULL TEXT primary keys.
`site/types.ts:18` and SiteConfigData currently conceal that nullability. Unlike
A6a detail's equality predicate, neither list proves id non-null. A correct
future selection must preserve raw16 cells, including three raw timestamp
projections rather than Date decoders, and the unchanged thirteen-key mapper:
strict numeric flags, own undefined optional keys, exact JSON coercion/filtering
and uncaught parse-error order. One malformed row aborts the whole call. The
enabled SQL predicate can select numeric1 while a safe-integer result1n maps
enabled=false; do not conflate selection and mapping.

An approved list design must separately decide the following exact boundaries;
none is authorized by this recommendation:

| Consumer/type | Required decision, not an approved change |
| --- | --- |
| `site/types.ts:2`, `:34`, `:46` | Separate truthful nullable read/list/export types and mapper typing from string-only create/update/import inputs and A6a detail result |
| `src/shared/types/sites.ts:13` | Avoid widening the shared string-ID schema used by create alias, incoming/existing conflicts and previews; determine a read-only shape instead |
| `src/preload/index.ts:367`, `features/settings/settingsApi.ts:80`, `ipc/registerSitesIpc.ts:64` | Advertise truthful list outputs without adding validation/filtering to the existing direct pass-through; keep detail and all input schemas bounded/string-only |
| `site/importExport.ts:8` | Preserve version2/numeric exportedAt-before-list and existing v1/v2 string-ID import parsing; decide any nullable-export compatibility explicitly |
| `parsers/enabledSites.ts:25`, `parsers/registry.ts:45` | Define nullable identity handling before first domain match, adapter fallback and parseConfigUrl's platform argument; skipping a row can expose a later matching site |
| `scripts/UserScriptService.ts:61`, `:193` | Preserve enabled filtering, string script bindings and caches; do not fabricate an ID for nullable entries |
| `credentials/autofill/autofillPolicy.ts:24`, `autofillServiceCore.ts:155` | Decide eligibility of a nullable first matching site without silently selecting the next one or weakening URL/selector policies |
| `CredentialCaptureService.ts:92`, `:106`, `:124`; `CredentialAutofillService.ts:53` | Keep list identity scoped through vault lookup, capture/selection prompts, pending state and credential revalidation; nullable read typing must not widen credential actions |
| `features/settings/SiteManagementPanel.tsx:202` | Specify keys for repeated NULL IDs and toggle/delete availability/accessible feedback; no alternate unique site tuple is currently declared |
| `features/settings/CredentialsPage.tsx:74`, `:178` | Specify cookie-summary calls, Map identity, credential association and keys for nullable rows, without suppressing rows or requesting broader credential scope |

`credentialVaultCore.ts:127` and `credential/queries.ts:34` make undefined a
request for the unfiltered credential list. **Never turn null into undefined to
satisfy a type error.** Keeping current exception handling is not approval of
a new null-ID policy. Rowid exposure, new non-null constraints/data repair,
filtering nullable rows, replacing IDs with defaults, broad nullable credential
types and automatically disabling behavior all need separate decisions.

## Future Proof Gates, Not Work Performed

After the binding decision, freeze an exact public candidate and independent
original SQL/service/seed oracle. Parent-owned Git provenance must tie the oracle
to the accepted baseline; expectations must not import production queries/data
or be generated by the candidate. Existing A6a-d helpers and every old test stay
unchanged. Both complete TypeScript programs must compile: production
`tsconfig.json` (src, electron and existing references) and tests
`tsconfig.tests.json` (tests, environment declarations and preload coverage).
Retain all inherited strict settings, includes and references in both programs;
do not narrow options or coverage. Full lint must also pass before future
actual-native feasibility. A transpile-only check or assertions hiding raw
values is not sufficient.

Required native and controlled evidence for a subsequently authorized UPDATE
candidate includes:

- Exact two-prepare order and reuse, current handle/reinitialize/closed handle,
  clock/iterator/field/JSON stages, first and late failures, native result
  identity and delayed short-circuit changes reads. Iterator/getter/proxy seams
  remain explicitly controlled because seeds are private.
- Fresh seven-site insertion, complete reseed, every nullable metadata column,
  non-null empty/malformed/affinity values, disabled and tombstoned builtins,
  custom ID collisions, unrelated credentials/scripts and all sixteen stored
  cells/types. Preserve the seven seed literals and no timestamp changes on
  the UPDATE path.
- Native named-binding witnesses for own/missing/inherited/unused properties,
  undefined/null/scalars/buffers/arrays/objects/oversized bigint and distinct
  first-failure getter sentinels. If an exception is later approved, retain
  divergent controls and report its exact limit instead of calling them parity.
- All seven UPDATE OF targets and nine excluded targets; BEFORE/AFTER trigger
  OLD/NEW snapshots, IGNORE/ABORT/FAIL, readonly/query_only, partial autocommit,
  nested savepoint/caller transaction rollback and actual deferred COMMIT
  failure. Check per-iteration events, short-circuit reads and listener failure
  without adding a transaction or collapsing notifications.
- Frozen030 and explicitly diagnostic DDL cases: missing table/write columns,
  altered defaults/constraints/views and prepare-stage precedence. An UPDATE
  helper success is not full seed success if the retained eager INSERT fails
  first. Do not repair startup/history/schema policy to make a probe pass.
- Query plan/VM evidence and separately labeled cost measurements: original
  versus candidate construction, prepared UPDATE reuse, and full seven-site
  seed on fresh/partial/already-complete databases. Include relevant trigger
  states and a stated journal/setup scope. Public CTE materialization/coroutine
  work and startup overhead must be disclosed and explicitly accepted; A6c/d
  timings do not prove this seed path's performance or peak memory.

Actual-native execution must use the installed Electron/better-sqlite3 ABI and
fresh contained synthetic fixtures, with unsafe alternatives that distinguish
the intended error/state witness. Alternate SQLite, mocks, source inspection
and controlled result getters are not native acceptance. Keep assertion errors
outside operation captures and assert operation traces before observed-handle
readback. Retain failed attempts, hashes and closed fixtures; do not open any
retained database, rebuild the ABI, clean recovery artifacts or modify D.

Caller coverage must preserve `tests/db/repositories.test.ts:1288` (seven seeds,
disabled state, protected builtin import), `tests/db/siteLoginAutofillMigration.test.ts:65`
(runtime login configuration, with historical migration028 frozen), data-change
and prior A6a-d native/IPC suites. Add startup-order coverage for
`electron/app/mainServices.ts:21`: await initDb, seed, then install parser fetcher
and construct/refresh services; seed failure must not proceed to those steps.
`electron/main.ts:981` awaits this sequence. Parser/siteRules, tracking DB,
user-script, credential capture/autofill/vault, credential-page and strict IPC
regressions remain required; mocked settings output is not real login proof.

List implementation, if separately approved later, additionally needs native
zero-bind/raw16/mapper13/null-ID/ordering/JSON/lifecycle differentials and explicit
UI/credential/parser/script tests for the chosen policy. Do not generalize an
old WITH observer exception without finding the exact affected assertion.

Permanent implementation would still require approved ownership/spec, new
suite registration through the parent, both complete type programs, full lint,
independent final review, serial DB/native/full/UI/build gates, normal hooks and
feature/integration CI. This report runs or claims none of those gates for A6e.

## Fixed Exclusions And Handoff

Keep sites:update absent and confirm-import's stored builtin recheck intact.
Keep trusted-sender/strict input limits, HTTPS/no-userinfo/domain/same-origin
login checks, selector controls, no automatic submit, main-only secrets and OJ
isolation unchanged. No schema/history/default/index edit, data repair, seed-data
edit, public API widening, mapper repair, recovery cleanup, directory move,
release/version/tag or whole-phase completion belongs to this static task.

Parent action: obtain independent review of this report, then record the exact
binding-contract decision before authorizing any isolated candidate. Until that
decision and subsequent proof, **UPDATE-only, INSERT and both lists remain NOT
GO**. The completed report is frozen for review; it is not an implementation
handoff granting product changes.
