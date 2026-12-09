# A7d independent design review: user-script creation

2026-12-04. **FEASIBILITY GO only. Production implementation/acceptance remains
pending.** No source-level blocker was found in the proposed eager public CTE
and typed INSERT SELECT design. This decision permits the bounded proof below;
it does not establish strict compilation, native equivalence or acceptable cost.

Reviewed the final `a7d-user-script-create-design.md` (24,973 bytes; author freeze
SHA256 `74fd4816dece394ba11b7e78623ab5d135eecd76c7782b10dc4f8663fcf8ab06`).
The final version retains the contracts assessed in this report. Parent reports
A7b exact integration run 47330133203 passed and A7c is now activated. Those are
parent-supplied facts, not independently queried CI evidence. A7d production
activation still waits for A7c's exact integration and candidate/evidence review.

Only this review document was written. No product, test, spec, schema, dependency,
runner or Git mutation; no compiler, database, native, UI or build run occurred.
Paths below are relative to `algo-electron/` unless prefixed `.trellis/`.

## Sources and scope

Read the current task PRD/design/implementation context and check references;
`electron/db/repositories/userScript/{mutations,types}.ts`; accepted
`site/create.ts` and `notes/create.ts`; their project specs and adoption/event
contracts; `src/main/db/{schema,client}.ts`; baseline user_scripts SQL; the actual
create/persist/file flow in `UserScriptInstaller.ts`; remote installer and
registered-call-path references; resource/update-state writes; `dataEvents.ts`;
and shared clock implementation. Examined the installed Drizzle insert builder,
dialect, better-sqlite3 session and placeholder filling implementations. Existing
site-create and notification tests supplied test patterns, not A7d proof.

The production proposal is correctly confined to a new internal create helper
and the original prepare/run expression. Keep the service prefix and tail,
public signature, transaction ownership, installer behavior, other mutations,
schema/history and all previous migration boundaries intact.

## Verified design contracts

### 26 raw occurrences and 27 explicit targets

The original INSERT binds, in this order:

```text
id, name, namespace, identityName, description, version, matchUrlsJson,
includeRulesJson, excludeRulesJson, excludeMatchRulesJson, grantJson,
connectJson, noframes, runAt, updateUrl, downloadUrl, lastInstallUrl,
antifeatureJson, iconUrl, code, filePath, siteIdsJson, enabled,
autoUpdateEnabled, now, now
```

It then supplies literal NULL for deleted_at. All 27 current columns are named.
The proposal preserves these 26 raw occurrences in a single-row CTE and projects
them into the table's exact 27-key order:

```text
id, name, description, version, match_urls_json, code, enabled,
created_at, updated_at, file_path, site_ids_json, deleted_at,
namespace, identity_name, auto_update_enabled, include_rules_json,
exclude_rules_json, exclude_match_rules_json, grant_json, connect_json,
noframes, run_at, update_url, download_url, last_install_url,
antifeature_json, icon_url
```

Distinct CTE createdAt/updatedAt fields use the same bare now placeholder. Their
two native occurrences must retain the captured value/reference. The outer
aliased deleted_at literal introduces no extra binding. No schema Date encoder,
default substitution or application container flattening is appropriate.

Installed builder code checks SELECT keys/order against the table, emits WITH
before INSERT SELECT and bypasses the values/column-encoder path. Bare
placeholder filling returns the present raw value; explicit undefined is not a
missing key. Session prepare/run delegates to the supplied native handle and
returns its run result. Existing site/notes helpers establish a credible public
API pattern. They do not compile this exact 27-column candidate or prove its
constraint order, plans, timings or container behavior.

The internal namespace type must admit undefined: the public optional property
can have a getter that returns a defined first value and undefined second value.
This is a real typing consequence of the retained expression, not authorization
to widen the public input or support arbitrary malformed values.

### Evaluation stages and observable behavior

The original order is getDb, UUID once, nowMillis once, namespace derivation,
identity derivation, auto-update derivation, prepare, remaining field expressions
left-to-right, run, unconditional scripts event, captured JavaScript UUID return.
The proposed `prepareCreateUserScriptInsert(db).run({ ... })` preserves the
prepare boundary. An insert function receiving an already evaluated payload
would not. The factory must not receive/read data or perform these derivations.

The following observations must remain distinguishable in the proof:

- Namespace is read once if the first read is undefined, otherwise twice. A
  changed second value is captured; no reapplication of the local default occurs.
  Omitted namespace uses the captured UUID's template conversion at this stage.
- Identity fallback may read name before prepare; the bound display name is a
  separate read after prepare. Caching either property changes behavior.
- Auto-update is `override ?? (namespace?.startsWith('local:') !== true)`.
  Non-nullish override bypasses the call; only nullish namespace skips it. Method
  lookup/call, receiver, thrown identity and non-boolean return are observable.
- Optional JSON/runAt/URL fields use nullish defaults; only filePath/siteIdsJson
  use falsey-to-null defaults. Flags use truthiness without coercion hooks.
  JSON remains raw serialized input. All field evaluation finishes before native
  binding, so a late getter error wins over an earlier invalid raw binding.
- Native result is ignored by createScript, including zero-change IGNORE and a
  controlled undefined/poisoned result. The helper returns the exact native
  result without inspecting it. The service still emits and returns its captured
  JS UUID after every nonthrowing run; no reselect or result-gated event belongs
  here. No input read follows event delivery.

Tests should separately label unsafe diagnostic getter/result seams and actual
driver observations. They must not infer native result shapes from a mock.

### Schema, native errors and diagnostics

The original and proposed INSERT both explicitly write deleted_at NULL. The
accepted site/notes omission-versus-explicit-NULL qualification does not apply
automatically. Changing only this column's default should preserve A7d parity.

Supported claims are for the current frozen schema. It has a nullable text
table-level PK; NOT NULL constraints; six optional JSON-array checks; noframes
and auto-update 0/1 checks; and separate partial active canonical/legacy identity
unique indexes. Match URLs/site IDs do not acquire JSON checks, and enabled does
not acquire a 0/1 check. Ordinary collision must retain the existing parent and
all four child kinds. There is no new conflict policy or prelookup.

Plan/projection changes can affect diagnostics and need native evidence. Compare
combined constraints and representative/all NEW fields under BEFORE/AFTER
triggers. IGNORE, FAIL and ABORT must preserve their distinct audit/row/error/event
outcomes. An AFTER trigger changing/removing the inserted row does not justify
reselection. Trigger-owned replacement is a diagnostic, separate from adding
statement-level REPLACE. Altered columns/views are a bounded damaged-schema
group with observed error wording recorded honestly; no arbitrary-DDL parity
claim follows from this design review.

### Actual transaction, installer and file boundaries

The only production direct createScript call is the installer's create branch.
Its canonical missing namespace is explicitly empty, while a copy's rewritten
local namespace and disabled auto-update come from its existing decision. The
copy namespace UUID and repository row UUID are distinct. Keep caller metadata
evaluation and update routing intact.

The file helper prepares/reuses/renames before database persistence. Inside the
existing transaction/event scope, create precedes resource replacement and
optional truthy-source-URL state write. Child failure or actual COMMIT failure
rolls back the parent and queued topic. Cleanup removes only a newly created
destination, preserves reused identical files and original source, and keeps its
existing possible cleanup-error replacement behavior. Local refresh and remote
stage/registry consumption/refresh/finally sequencing remain caller-owned.

Resource replacement still validates the ID and deletes old resources even for
an empty resource list. With an IGNOREd parent, empty resources and no source URL
can therefore finish with the existing phantom ID/event behavior. A child insert
or remote state write can instead fail the FK and roll back/clean up. Preserve
both native outcomes; adding an existence check would be unrelated behavior work.

`withDataChangeTransaction(() => getDb().transaction(operation)())` encompasses
actual COMMIT. For caught inner savepoint failure, avoid a successful outer
scripts event that masks leaked inner scripts events through topic deduplication:
use no successful outer scripts write, or a distinct outer topic. Record observer
data inside guarded subscribers and assert outside them. A deferred-FK fixture
must show the callback completed before COMMIT failed. A thrown callback alone
does not establish that coverage. Raw native transactions do not implicitly gain
the explicit event-scope behavior.

## Conditions for the bounded feasibility pass

1. Freeze the exact public candidate and an independent original SQL/full-wrapper
   oracle with parent-recorded source provenance. The oracle must retain its
   own raw SQL, prefix, argument evaluation and tail rather than reuse candidate
   mapping logic. Include both in the complete application/test strict programs;
   no reduced roots, relaxed options, casts, private APIs, fabricated tables,
   raw-INSERT escape, schema reorder or dependency/ABI change.
2. Execute the proposed finite differential matrix using the established actual
   native runtime and fresh isolated fixtures. Cover full/minimal/default rows
   with all 27 values/storage classes, namespace/identity/override cases, two
   timestamps, stage/getter failures, the 26-entry raw vector and reference
   identity, representative scalar/Buffer/int64/container values, first-invalid
   priority, exact helper result and ignored service result. Do not multiply
   every malformed value by every field and trigger configuration.
3. Cover supported constraints/duplicates/tombstones, retained child state,
   BEFORE/AFTER audits and IGNORE/FAIL/ABORT, a trigger-owned replacement case,
   closed/current/reopened and readonly/query_only handles, actual transaction
   success/rollback/COMMIT, unmasked inner-scope failure, partial autocommit,
   throwing listener isolation and synchronous reentrancy. Keep source-file and
   real registered installer/IPC behavior in permanent integration coverage;
   a synthetic copied importer is not equivalent coverage.
4. Demonstrate negative controls fail for the intended behavioral difference:
   schema-order bindings, an extra bound NULL, lazy prepare/preevaluated inputs,
   cached getters, changed nullish/falsey/startsWith behavior, Date conversion,
   changes-gated event, selected-ID return and replacement. Prefer a concrete
   both-success/different-storage container witness for order/extra-binding
   controls. That witness is currently unresolved. A generic binding-count error
   alone does not prove the targeted subtle order property.
5. Collect EXPLAIN and EQP for no/BEFORE/AFTER/combined triggers. Inspect actual
   coroutine, OpenEphemeral/spool and FK instructions; absence of a MATERIALIZE
   label is insufficient. Measure construction, prepared run and complete call
   separately on small, 4 MiB and one finite larger local Unicode source (for
   example about 8 MiB). Report UTF-8 bytes/UTF-16 units, pragmas, fixture/reset
   method, warmup/sample policy and handle/prepare reuse. Measure the no-trigger
   case and worst observed trigger plan. Use hashes/byte lengths for large-value
   audits instead of duplicating huge source into logs.
6. Keep the 4 MiB remote default separate from configurable remote limits and
   uncapped local file reads. No new application size cap, speculative cache,
   alternate query or peak-memory/equal-throughput claim is justified. Parent
   must accept the measured construction/run/spool cost and any specific
   damaged-schema qualification before production GO. Preserve first failing
   evidence alongside any corrected candidate results.

The proposed matrix is sufficient and proportionate for a feasibility gate with
these clarifications. No new user product decision is needed. Any observed
supported-schema native difference must return for review, not be silently
converted into an exception or hidden by a fallback query.

## Permanent coverage, spec sync and acceptance

On a later accepted implementation, transfer the independently accepted proof
into the proposed create oracle/unit/native suites and bounded actual
installer/registered-IPC regressions. Retain existing CRUD, identity/runtime,
notification, file cleanup, remote and A7a/b/c tests without loosening assertions.
The actual caller tests need canonical/copy metadata/resources/state, unchanged
update routing, pre-create collision, new/reused-file cleanup after parent/child/
COMMIT failure, both IGNORE paths, stage consumption and refresh ordering.

Add the create-specific spec only after evidence acceptance. The general event
spec also needs the narrow existing create-IGNORE exception: nonthrowing create
can emit/return an ID with no inserted parent. This documents current code; it
does not authorize changing events or validation. No spec mutation was made in
this design-only assignment.

Parent retains runner registration, serialized runtime/global/app/UI/build
checks, exact tested-tree provenance, hooks, push and feature/integration CI.
A7c exact integration plus independent review of the exact A7d candidate and
collected evidence are required before A7d production activation/acceptance.

## Findings and verification

- Fixed findings: none; no production/test/spec code was edited.
- Unfixed blocking design findings: none. The uncompiled candidate, native
  behavior, negative-control witness and source-size/trigger cost remain explicit
  proof obligations, not established passes.
- Lint: not run; design-only review, no lintable source changed.
- TypeCheck: not run; exact candidate has not been compiled in this review.
- Tests/native/plan/cost/UI/build: not run; parent-authorized feasibility and
  subsequent acceptance stages own these checks.
- Result: **GO to bounded feasibility; no production GO.**
