# A7d candidate: user-script creation

2026-12-04. **Research only; not activated or accepted.** Parent reports A7b
PR55 CI47328367555 passed and squash2d04b236 matches testedtree9539db91;
exact PR8 integration47330133203 is running. A7c delete-only design is reviewed
but not yet implemented. No Git/CI query was performed here. A7d waits for
A7c's implementation, runtime and exact integration acceptance.

Only this new report was written, using the existing A7 inventory and narrow
source inspection. No compiler/product/database/native/UI/build/Git operation,
original D access or delegation occurred. Paths below are relative to
`algo-electron/` unless prefixed `.trellis/`.

## Recommendation and boundary

Consider only `createScript`'s native INSERT at
`electron/db/repositories/userScript/mutations.ts:7–64`. The candidate is an
eager explicit-handle factory with a public one-row CTE carrying the original
26 raw binding occurrences, followed by a typed INSERT SELECT in the 27-column
schema order. Keep the original service derivations, input expressions, event
and UUID return. Ordinary `.values()` does not preserve the original parameter
order, even if its object is written in that order.

Production scope would be new `userScript/create.ts` plus one import/prepare-run
expression replacement in `mutations.ts`. There is no result initializer to
move: create ignores the native result. Its UUID/clock/getter order differs
from site and note creation and must remain unchanged.

No lifecycle, input inspection, clock, UUID, validation, lookup, event, catch,
conflict clause, RETURNING, cache, filesystem or transaction ownership belongs
in the helper. Facade/types/schema/history/callers/UI/runtime, dynamic update,
toggle, legacy claiming and child mutations remain unchanged.

Precedents: `site/create.ts`, `notes/create.ts` and their
`project/drizzle-{site,notes}-create.md` specs. No new API blocker was found;
bounded strict/native behavior/cost proof with an independent old wrapper
oracle remains necessary before GO. Caller regressions stay in permanent tests.

## Original shape and precise evaluation contract

Original SQL is plain `INSERT INTO user_scripts`, naming the binding table's
26 targets in that order followed by deleted_at, with 26 `?` then literal NULL.
It names all27 columns; no omission, REPLACE/IGNORE, conflict clause or RETURNING.

The existing public signature remains
`createScript(data: UserScriptWriteInput): string`. Its prefix is:

```ts
const db = getDb()
const id = crypto.randomUUID()
const now = nowMillis()
const namespace = data.namespace === undefined ? `local:${id}` : data.namespace
const identityName = data.identity_name ?? data.name
const autoUpdateEnabled = data.auto_update_enabled ?? namespace?.startsWith('local:') !== true
```

Preserve this prefix verbatim. The order is acquisition, UUID once, clock once,
namespace derivation, identity derivation, auto-update derivation, then prepare.

- Acquisition failure prevents UUID/clock/input reads. UUID failure prevents
  the clock. The clock is `Date.now()` through `nowMillis`; no Date construction,
  time normalization, or second clock belongs in the query helper. Nullish
  `data` fails on namespace access only after acquisition, UUID and clock.
- `data.namespace` is read once when that value is undefined; that branch makes
  `local:${id}`. Every other first value, including null and empty string, causes
  a second read. The second value is captured, even if a typed accessor changes
  from a string/null to undefined. Do not cache the first read, replace this
  expression with `??`, trim, or normalize case. A diagnostic UUID object's
  template conversion can fail in the local branch before later input reads.
- `data.identity_name` is read once. Only null/undefined reads `data.name` now.
  Empty identity remains empty. The post-prepare name read still occurs later;
  its value can differ from the early fallback, so display name and identity
  need not be equal. Do not destructure, cache, or move the fallback past prepare.
- The last expression groups as `data.auto_update_enabled ??
  (namespace?.startsWith('local:') !== true)`. A non-nullish override bypasses
  the optional call entirely. Otherwise only null/undefined namespace skips
  `startsWith`; a malformed non-nullish namespace can throw before prepare.
  The comparison is specifically `!== true`, not negation/truthiness of the
  method result. Preserve receiver, method-get/call/error behavior and exact
  lowercase `local:` prefix. Final binding uses the derived value's truthiness.
- Defaults are false for omitted namespace/local copies; true for null, empty
  and ordinary canonical namespace unless explicitly overridden. A second
  namespace getter returning undefined does not re-enter the local branch; its
  auto-update default is true and the captured undefined reaches native binding.

Prepare precedes this complete left-to-right argument evaluation:

| Native position | Target / original expression | Payload key |
| --- | --- | --- |
| 1 | `id` | `id` |
| 2 | `data.name` | `name` |
| 3 | captured `namespace` | `namespace` |
| 4 | captured `identityName` | `identityName` |
| 5 | `data.description` | `description` |
| 6 | `data.version` | `version` |
| 7 | `data.match_urls_json` | `matchUrlsJson` |
| 8 | `data.include_rules_json ?? '[]'` | `includeRulesJson` |
| 9 | `data.exclude_rules_json ?? '[]'` | `excludeRulesJson` |
| 10 | `data.exclude_match_rules_json ?? '[]'` | `excludeMatchRulesJson` |
| 11 | `data.grant_json ?? '[]'` | `grantJson` |
| 12 | `data.connect_json ?? '[]'` | `connectJson` |
| 13 | `data.noframes ? 1 : 0` | `noframes` |
| 14 | `data.run_at ?? 'document-idle'` | `runAt` |
| 15 | `data.update_url ?? null` | `updateUrl` |
| 16 | `data.download_url ?? null` | `downloadUrl` |
| 17 | `data.last_install_url ?? null` | `lastInstallUrl` |
| 18 | `data.antifeature_json ?? '[]'` | `antifeatureJson` |
| 19 | `data.icon_url ?? null` | `iconUrl` |
| 20 | `data.code` | `code` |
| 21 | `data.file_path || null` | `filePath` |
| 22 | `data.site_ids_json || null` | `siteIdsJson` |
| 23 | `data.enabled ? 1 : 0` | `enabled` |
| 24 | `autoUpdateEnabled ? 1 : 0` | `autoUpdateEnabled` |
| 25 | captured `now` | `now` |
| 26 | the same captured `now` | `now` again |

Literal deleted_at NULL is not a 27th argument. Post-prepare data fields each
have one read. All argument expressions complete before native binding begins:
a late getter throw wins over the driver's error for an earlier invalid raw
value. Prepare failure prevents all those reads, although the earlier identity
fallback may already have read name. Distinguish these two name stages in tests.

Input JSON stays serialized and unparsed. `??` preserves empty strings and
non-nullish diagnostic values for SQLite/native checks. Match URLs, description,
version and code have no fallback. Only file path/site IDs use `|| null`,
collapsing every falsey value. Flags use truthiness, with no object conversion
hooks. Do not substitute parsing, strict booleans or schema defaults.

After a nonthrowing native run, the wrapper unconditionally calls
`emitDataChanged(['scripts'])` and returns the captured UUID. It does not read
`changes`, `lastInsertRowid`, row fields or any result getter; even a controlled
undefined/poisoned result is ignored. A native IGNORE with zero changes still
emits/returns ID. Do not select a stored ID, precheck existence or convert this
into success-dependent behavior. No input access follows the event, so a
listener's mutation of input cannot alter the captured return value. Diagnostic
native affinity/Unicode changes to stored ID do not change that JS return value.

## Exact public candidate

The internal `CreateUserScriptValues` type has the table's 25 distinct payload
keys: namespace is `string | null | undefined`; description/version/updateUrl/
downloadUrl/lastInstallUrl/iconUrl/filePath/siteIdsJson are `string | null`;
noframes/enabled/autoUpdateEnabled/now are `number`; all other keys are `string`.
Namespace undefined is truthful for an optional getter whose second read changes.
Other malformed values stay test-only unsafe invocations, not public type changes.

Use the same imports as site/create.ts, with `userScripts` instead of
`siteConfigs`. Exact signature:

```ts
prepareCreateUserScriptInsert(db: Database.Database): {
  run(values: CreateUserScriptValues): Database.RunResult
}
```

Construction is fully specified by the binding table and following order list:

1. `const orm = createDrizzleClient(db)`.
2. ``const values = orm.$with('user_script_create_values').as(
   orm.select(orderedFields).from(sql`(select 1)`))``. Write `orderedFields`
   explicitly in positions1–26 above. Each entry is a SQL-wrapped bare
   placeholder with its target alias, e.g.
   ``identityName: sql`${sql.placeholder('identityName')}`.as('identity_name')``.
   Positions25/26 are distinct `createdAt`/`updatedAt` selections, each using
   `sql.placeholder('now')` and aliases created_at/updated_at. No loop-generated
   schema, getter payload or bound deleted_at appears in this selection.
3. `const prepared = orm.with(values).insert(userScripts).select(
   orm.select(projection).from(values)).prepare()`.
4. `return { run: (payload) => prepared.run(payload) }`.

The outer `projection` must be explicit in exactly this schema order (right
side is the matching CTE field from the table; it introduces no new binding):

```text
id, name, description, version, match_urls_json, code, enabled,
created_at, updated_at, file_path, site_ids_json, deleted_at,
namespace, identity_name, auto_update_enabled, include_rules_json,
exclude_rules_json, exclude_match_rules_json, grant_json, connect_json,
noframes, run_at, update_url, download_url, last_install_url,
antifeature_json, icon_url
```

In this projection created_at is `values.createdAt`, updated_at is
`values.updatedAt`, and deleted_at is specifically
``sql`null`.as('deleted_at')``. The other snake_case keys map to their camelCase
payload/CTE field. Literal NULL is aliased for the installed INSERT SELECT types.
These declarations specify the candidate without copying the 26 mechanically
repeated placeholder lines; they are not a compiled implementation.

The existing statement receiver becomes
`prepareCreateUserScriptInsert(db).run({ ... })`; the object entries are exactly
the table's original expressions, in that order, ending with one `now` entry.
The CTE references it twice to retain both captured raw timestamp occurrences.
This evaluates prepare before the post-prefix getters. A helper called as
`insert(db, { name: data.name, ... })` would prepare too late. Do not pass `data`
itself to the factory, spread it, or move any existing expression into a helper.

The thin facade returns the original native RunResult without observing it.
Every placeholder key must be present even when its value is undefined. All
26 native argument occurrences, order and object/reference identity must match
the original; arrays/objects are not flattened by application code. The native
driver retains its own container handling and first-invalid priority. A shared
diagnostic clock object is forwarded twice unchanged. There is no Date encoder
despite timestamp_ms schema columns, and no extra bound NULL.

## Installed-source evidence and proof limits

Installed inventory: Drizzle0.45.4, better-sqlite3 13.0.3, Electron43.4.0.
Relevant source under `node_modules/drizzle-orm/`:

- `sqlite-core/query-builders/insert.js:17–40,145–171` and `insert.d.ts:24–47`:
  values wraps column Params; public typed SELECT requires complete ordered
  keys; prepare eagerly selects run without RETURNING.
- `sqlite-core/dialect.js:38,336–392`, `db.js:82`, `utils.js:54–82`: WITH precedes
  schema-ordered INSERT; SELECT field insertion order is retained; ordinary
  values supplies missing/undefined defaults, while SELECT avoids that path.
- `better-sqlite3/session.js:22–24,69–72` and `sql/sql.js:137–155,361–375`: one
  prepare, bare placeholder filling, direct native run/result; explicit undefined
  is present and raw rather than missing or column-encoded.

`src/main/db/client.ts` wraps only the supplied handle. Exact candidate strict
proof is still absent; no casts/private API/fabricated table/raw INSERT/SELECT
escape/schema reorder/compiler relaxation is justified by these precedents.

Previous create CTEs added coroutine/projection work and a temporary spool with
diagnostic triggers. For these27 columns/large code, inspect actual EXPLAIN and
EQP with no/BEFORE/AFTER/combined triggers; absence of a MATERIALIZE label does
not prove absence of a spool. Separately measure construction/run on small,
4MiB and one bounded larger local Unicode source, with byte sizes, pragmas and
sampling method. Do not borrow timings or promise peak-memory/throughput.

Remote source fetch defaults to 4 MiB (`UserScriptRemoteInstaller.ts:21,72,118`)
but allows a configured limit; local import uses `fs.readFile` without this cap.
The code-view 4 MiB limit is not a universal creation-size limit. Do not tighten
it to make performance evidence easier. No cache or alternate scalar-subquery
query is justified before evidence for this exact candidate.

## Schema, conflict, trigger, and result contracts

`src/main/db/schema.ts:538–623` and `drizzle/0000_baseline.sql:418` define the
same 27 parent columns. The original names every one, including deleted_at
literal NULL. **Unlike notes/site creation, A7d does not newly replace an omitted
column with NULL.** A changed deleted_at default alone therefore does not imply
their old-omission/new-NULL divergence: both A7d statements explicitly set NULL.
Do not inherit that exception without an actual difference.

Keep frozen post-030 schema as the supported boundary. Added/missing/renamed
columns and views are a small separate diagnostic group; explicit-column lists
may behave alike in some altered cases, but no universal arbitrary-DDL claim
follows. Qualified/quoted identifier error wording and changed query plan must
be recorded honestly. Startup/recovery validation stays unchanged; no per-write
schema check is introduced.

- The parent ID is a nullable table-level text PK. Production UUID is a string;
  diagnostics must preserve raw bound null/undefined and native storage rather
  than adding a guard. New rows explicitly start active with deleted_at NULL.
- Active `(namespace, identity_name)` uniqueness applies to non-null namespace;
  a separate active identity_name index applies to NULL namespace. Preserve
  null versus empty namespace, exact case, local copies, tombstoned-identity
  coexistence, duplicate generated-ID collision, and combined constraint error
  priority. No prelookup or ON CONFLICT clause is added.
- Enabled is NOT NULL/default1 without a 0/1 CHECK; auto-update/noframes have
  0/1 CHECKs. The service normalizes its flags to 0/1 by truthiness. Six optional
  JSON arrays have validity/array CHECKs; match URLs and site IDs do not. Preserve
  native NOT NULL/CHECK/UNIQUE priority and storage classes, without new parsing.
- Search of the relevant historical identity/runtime migrations and baseline
  found no application INSERT trigger or REPLACE policy. Test triggers are
  diagnostics only. BEFORE/AFTER audits should compare representative/all NEW
  fields, including code and literal deleted_at, while avoiding full huge-value
  duplication in proof logs.
- Original statement is ordinary INSERT. A duplicate does not replace/update
  an existing row or delete its resources/values/permissions/state. Include a
  wrong INSERT OR REPLACE/upsert control that the tests detect through retained
  parent/child state. If diagnostic triggers themselves perform REPLACE, retain
  native recursive_triggers/FK behavior and audit it separately; do not add a
  statement-level policy or pretend this is an application schema feature.
- BEFORE IGNORE may retain its prior audit while no parent row appears; service
  still emits/returns ID. FAIL can retain prior trigger work while throwing;
  ABORT rolls back its statement. No success event follows a thrown run. An
  AFTER trigger that changes/removes the row does not authorize a returned-row
  lookup or compensation. These require native differential observation.
- Helper returns the exact native result, including identity, own descriptors,
  safe-integer results and last rowid, without reading it. Service ignores that
  result entirely. Controlled result fault seams must be labeled separately
  from actual driver semantics.

## Transaction and caller compatibility

`runUserScriptTransaction` remains
`withDataChangeTransaction(() => getDb().transaction(operation)())`.
`dataEvents.ts` queues only the existing scripts topic inside scopes and flushes
after actual outer commit; rollback/failed COMMIT discards the failed scope.
Preserve successful nesting, caught inner savepoint failure, autocommit partial
success, listener isolation and synchronous reentrancy. Observe inside guarded
subscribers but assert outside them so listener error handling cannot hide a
test failure. An actual deferred-FK COMMIT failure must be tested, rather than
mocking a callback failure and calling it COMMIT coverage.

Production search found one direct caller: the create branch of
`UserScriptInstaller.ts:persistScriptRecord` (137). Scripts SAVE is update-only;
there is no direct create IPC to invent. New local/remote imports and copy
choices reach this installer through `registerScriptsIpc.ts`.

The current actual flow must remain:

1. `persistUserScriptInstall` reads the previous file path, then delegates to
   `writeUserScriptImport`. That helper prepares a managed temporary file,
   verifies/reuses identical existing content or renames to a new destination.
   A collision or file error precedes any createScript call.
2. After file preparation, its persistence callback enters the existing native
   transaction/event scope. `persistScriptRecord` builds metadata/content first
   (even in the eventual create branch), then constructs the explicit create
   input. These caller JSON/string/default expressions keep their current order.
3. The create branch passes explicit identity namespace/name, complete metadata,
   code/path, site IDs `'[]'`, enabled true and decision.autoUpdateEnabled. It
   creates a fresh repository UUID; a copy namespace UUID generated by the
   import decision is a separate identity and must not be replaced by this ID.
4. After create returns, the same transaction replaces resources and optionally
   updates remote source state/validators, then commits. A later resource/state
   or actual COMMIT failure rolls back the parent and topics. These child APIs
   keep their native implementation; A7d does not migrate them.
5. On persistence failure, the file helper removes the temporary path and only
   a destination it created this time; identical reused destinations survive.
   Original source files survive. Cleanup can itself fail and follow its
   existing error replacement behavior; do not add broad compensation/catches.
6. Successful persistence finishes existing replaced-file cleanup, retaining
   A7b full-list/null-ID reference protection. Local IPC refresh follows the
   install return. Remote success consumes its installer/registry stage before
   refresh; its existing finally clears in-flight state. Failure skips success
   steps, while a refresh failure can follow committed DB/files/stage effects.

Keep canonical/legacy first-match rules, copy confirmation/collision behavior,
A7b null-ID update defense, remote stale checks and all existing input/privacy
boundaries. Creation passes explicit `''` for a missing canonical namespace;
local copies carry the rewritten local namespace and disable auto-update. A
simple repository default test is insufficient proof of these caller choices.

IGNORE reveals an existing edge, not a repair request: direct create returns a
UUID and emits even without a parent row. Installer with no resources and no
truthy source URL can finish without a subsequent FK-producing write; with a
resource or remote state insert it can instead fail the FK and roll back/clean
up. Prove these respective original outcomes; do not insert an existence check
or reinterpret ID return as proof that a durable parent exists.

## Bounded verification and ownership proposal

Before GO, freeze the exact candidate and independent old SQL/full-create oracle
in a parent-authorized contained proof area. Add it to both complete strict
programs without changing roots/options. Parent owns accepted-tree provenance,
actual Electron/native run and source/bundle/evidence hashes. Retain initial
failures separately from corrected results.

The proof matrix is finite; it does not need every malformed value at every
field multiplied by every trigger/caller:

| Group | Required distinguishing coverage |
| --- | --- |
| Normal/full/minimal rows | All27 fields and storage classes; omitted/null/empty/local/canonical namespaces; identity fallback/empty; auto-update override/default; all defaults, raw JSON and flags; two identical timestamps; return ID/event. |
| Stage/getter seams | getDb→UUID→clock; first/second namespace and early/late name; bypassed/invoked startsWith including non-boolean return; prepare before postfields; late getter versus earlier malformed binding; original thrown identity; no post-event input read. |
| Raw native boundary | Captured vector26, literalNULL/no extra bind; explicit undefined; scalar/Buffer/bigint/fraction/raw time and shared reference; representative array/container and multiple-invalid priority; no Date encoder; exact result returned by helper/ignored by service. |
| Native writes/errors | PK/canonical/legacy duplicates and tombstone coexistence; NOT NULL/JSON CHECK/combined errors; BEFORE/AFTER NEW audit; IGNORE/FAIL/ABORT, one trigger-owned replacement diagnostic, retained children on normal collision; readonly/query_only, closed/current/reopened handles. |
| Transactions/events | Success/nesting/caught inner rollback/actual deferred COMMIT failure; autocommit earlier success retained; guarded throwing and reentrant listeners; no extra topic/transaction/lifecycle. |
| Plan/cost and qualified DDL | EXPLAIN+EQP trigger variants; separate construction/run timings at small/4MiB/bounded larger local Unicode source; changed default/deleted_at, missing/extra column and full-field view diagnostics clearly labeled. |

Negative controls should fail for the intended reason: ordinary schema-order
values, extra bound NULL, lazy prepare/preevaluated input, cached namespace/name,
`||` versus `??` changes, altered startsWith comparison, Date conversion,
changes-gated notification, selected-ID return and replace/upsert policy.
For schema-order/extra-bind controls, prefer an actual container witness that
lets both writes succeed with different stored cells, as A6c did; a generic
missing-binding failure alone is weak evidence. This witness is unresolved
until the proposed native proof is authored, not a claim made by this report.

Reuse the accepted proof in permanent `tests/db/user-script-create-oracle.ts`,
`user-script-create.test.ts`, `user-script-create-native.test.ts` and a bounded
actual installer/registered-IPC suite. Cover canonical/copy metadata+resources/
state, unchanged update routing, collision before create, new/reused cleanup
after create/child/COMMIT failure, IGNORE, stage consumption and refresh order.
Contained synthetic files/mock IPC do not prove real sender/dialog/network.

Retain old CRUD, identity/runtime repository, notification, import/file cleanup,
remote installer, registered IPC and A7a/b/c regressions without assertion
changes. No new renderer implementation/custom UI fixture belongs here.

After source freeze: independent review, complete types2, full lint/related
tests; parent owns runner registration, serialized native/global/app/UI/build,
hooks/push/feature/tested-tree/integration CI. Feasibility is not acceptance.
Runner infrastructure/ABI/dependencies/schema/history/recovery/D stay unchanged.

## Explicit review decisions still pending

1. Accept this eager CTE/typed INSERT SELECT candidate, internal namespace
   undefined, unchanged prefix/tail. No known API blocker; strict proof remains.
2. Approve bounded native/plan/cost feasibility: raw containers, combined
   constraints, triggers and large-source cost remain unproven. No borrowed
   timings, equal-performance claim or inherited omitted-column exception.
3. Preserve IGNORE/event/installer/file outcomes. Behavior repair and new
   input/size restrictions are separate work.
4. Wait for A7c exact integration and independent candidate/evidence review.
   Report any observed difference; do not expand exceptions or use private APIs.

No new user product decision is needed; standing authorization covers these
ordered engineering gates. This report grants no implementation GO.
