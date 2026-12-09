# A7g transactional legacy claim: independent source design review

2026-12-07, Asia/Shanghai. **GO_WITH_REQUIREMENTS for bounded isolated
feasibility. This is not exact-candidate, product implementation or acceptance
GO.** The draft accurately identifies the two ordinary UPDATEs and the existing
transaction boundary. No source-level impossibility is apparent in the installed
public Drizzle API. A compiled exact candidate and actual-native evidence remain
necessary before replacing either statement.

The parent supplied review HEAD34ed6e259e08573d28ad7426b414551bfaf9f068 and reports
that its full normal push retry passed. This reviewer did not run Git or inspect
remote CI. During report completion the parent confirmed A7f acceptance: PR59,
feature CI47754378886, squash b84538507edfb830eb51d9072419ca83f65aafa5,
tested tree aa89b130f7efa523f026aeea5d31d514e558d811 and exact PR8 CI47756294340.
Those remote facts are parent evidence, not independently rerun here. Reviewed draft:
`algo-electron/tmp/a7f-legacy-claim-feasibility/a7g-transactional-legacy-design-draft.md`,
SHA256 `540f3d00aa2bbeda6e259cb12b425ce860f214d74a2e15a817503db3a3c76d7f`.
Its opening references to unfinished A7e integration are historical; the formal
A7g design must use the parent's newly verified predecessor state.

All package paths below are relative to `algo-electron/` unless prefixed by
`.trellis/`. Review used the managed C worktree only. The sole written artifact
is this ignored report; no product, test, runner, task, spec, Git, database,
dependency, runtime, window or cursor action was performed.

## Findings and required design clarifications

1. **The four accepted-but-ignored fields must remain unread.**
   `electron/db/repositories/userScript/types.ts` exports a broad
   `UserScriptUpdateInput`, but `mutations.ts:208-277` selects only17 fields.
   It never reads `name`, `site_ids_json`, `enabled` or `auto_update_enabled`.
   A patch containing only those fields reaches the empty-content throw after
   the claim; it does not silently become an ordinary update. Include throwing
   getters on ignored fields both with and without a selected content field.
   Preserve the public input type; do not narrow it as an incidental cleanup.

2. **Distinguish top-level COMMIT from the installer's outer COMMIT.**
   `mutations.ts:297-301` catches actual transaction invocation and COMMIT failures
   and returns false. Inside `persistUserScriptInstall`, however, the same native
   transaction becomes a savepoint. It can return true after RELEASE, while the
   outer transaction later fails when writing resources/state or at actual COMMIT
   (`UserScriptInstaller.ts:45-79`). Both paths must have independent witnesses.
   A callback throw or a mocked transaction throwing before callback completion
   does not prove either deferred-COMMIT boundary.

3. **The original namespace predicate needs a distinguishing control.**
   The second UPDATE compares `namespace = ?`, using the original namespace
   argument (`mutations.ts:289,292`), not a reread, NULL predicate or absence of
   filtering. A diagnostic AFTER-claim trigger that changes the row's namespace
   makes the content UPDATE match zero; the original returns false and rolls
   everything back. A bad candidate that drops this predicate must diverge.
   Add analogous bounded active/ID mutation diagnostics only where needed to
   prove the preserved original predicates, not an exhaustive trigger matrix.

4. **There are three production caller routes.** Local and staged remote import
   are present in `registerScriptsIpc.ts:176-182,283-291`.
   `UserScriptUpdateService.ts:221-229` also passes `resolved.claimLegacy` to the
   real installer. The permanent plan should include a bounded legacy update
   service success/failure regression, or explicitly preserve and identify an
   existing test that exercises this exact branch. A stub verifying an option
   alone is not actual repository/installer acceptance.

These are required precision/coverage additions, not defects discovered in the
unchanged product. The parent owns amending the formal design. No blocking
design contradiction was found in the proposed CTE direction.

## Verified source contract

`electron/db/repositories/userScript/mutations.ts:186-303` is one indivisible
wrapper. Retain its parameter signature, synchronous return, guards, explicit
field checks, errors, native transaction and existing outer catch.

| Stage | Required observation |
| --- | --- |
| `191` | Original namespace receiver calls `startsWith('local:')` before DB access; true returns false. A throwing method/property or invalid receiver error escapes. |
| `193-194` | `getDb()` and native `db.transaction(callback)` construction are outside the catch. Constructor/getDb errors escape. No data getter or clock has run. |
| `195-205` | Inside callback, prepare the claim before clock1; then native bindings are namespace, raw clock1, original ID, exactly3 occurrences. |
| `206` | Read `claim.changes` exactly once, strict `!== 1`; false/0/2/string1/bigint1 all fail. No content getter precedes a successful numeric1 result. |
| `210-277` | Seventeen explicit checks retain their order and selected second reads. The one flag, noframes, uses second-read truthiness. Known inherited/nonenumerable properties are read; unrelated keys are not enumerated. |
| `279` | Empty/unknown-only/ignored-only/all-undefined content throws the original no-content error, rolling back claim. No clock2, content prepare or event. |
| `280-292` | Append updated_at, evaluate raw clock2, append original ID, then prepare content. Run selected values, clock2, ID, original namespace: N+3 occurrences,4..20. |
| `293-295` | Read content result changes once, strict `!== 1`; throw on anything other than numeric1. Emit scripts only after both checks, inside native callback. No rowid read or existence query. |
| `297-302` | `withDataChangeTransaction(() => transaction())` wraps invocation through COMMIT/RELEASE. On success return true; invocation/callback/COMMIT failure returns false. |

Seventeen fields, in exact original order:
description, version, match_urls_json, include_rules_json, exclude_rules_json,
exclude_match_rules_json, grant_json, connect_json, noframes, run_at, update_url,
download_url, last_install_url, antifeature_json, icon_url, code, file_path.

Claim selects bound-ID equality, namespace IS NULL and deleted_at IS NULL; it
sets only namespace/updated_at. Content sets only selected fields and updated_at;
WHERE has original ID equality, active condition and original namespace equality.
No data copy/spread, cached getter, validation, coercion, extra read, SQL budget
change, Date conversion, shared patch selector, catch, transaction or event is
part of this migration. A selected second read returning undefined remains a
present raw binding; a nullable field and a NOTNULL field need separate outcomes.

`src/main/db/schema.ts:538-622` has the real active canonical unique index on
namespace/identity_name and the separate active legacy index on identity_name.
Unlike A7e, claim can directly conflict on the frozen schema: an active canonical
row and an active legacy row with the same identity name can coexist beforehand.
Keep ordinary UPDATE/ABORT semantics; A7f's standalone OR IGNORE exception does
not apply. In the transactional path, either a thrown UNIQUE or a changes0 gate
rolls back the full callback; test the stage and trigger effects, not only false.

`electron/shared/dataEvents.ts:33-45` pushes a topic scope around the actual
operation, discards it on failure, and merges/emits it only after success.
Guarded subscribers swallow listener exceptions (`17-28`); collect observations
there and assert outside. A successful outer sites-only operation after caught
inner rollback is the useful notification witness: an outer scripts write could
hide a leaked inner scripts topic through deduplication.

Installed better-sqlite3 `lib/methods/transaction.js:30-75` creates/caches its
controller during transaction construction and chooses BEGIN/COMMIT versus
SAVEPOINT/RELEASE during invocation. Keep this native transaction, not a Drizzle
transaction that would introduce a different wrapper/savepoint implementation.

## Public candidate and exact scope

Installed Drizzle0.45.4 source supports the proposed public construction:
`sqlite-core/dialect.js:65-105` emits the CTE before schema-ordered SET and WHERE;
`query-builders/update.js:144-158` public prepare eagerly prepares native SQL;
`better-sqlite3/session.js:22-24,77-81` prepares on the supplied handle and returns
the original `stmt.run(...params)` result after placeholder filling.
Existing `userScript/update.ts:30-61` proves an accepted ordinary dynamic pattern,
and `create.ts` demonstrates an eager factory. Neither proves A7g equivalence.

Proposed dedicated module:
`electron/db/repositories/userScript/legacy-claim.ts` with two private-boundary
exports (names can be fixed by the implementer without widening responsibilities):

```ts
prepareLegacyUserScriptClaim(db: Database.Database): {
  run(namespace: string, now: number, id: string): Database.RunResult
}
updateClaimedUserScriptContent(
  db: Database.Database,
  columns: readonly LegacyUserScriptContentColumn[],
  rawValues: readonly (string | number | null)[],
  namespace: string,
): Database.RunResult
```

The first helper constructs one fixed single-row CTE with bare SQL-wrapped
placeholders namespace/updated_at/id in that order and eagerly prepares before
returning. The wrapper remains `prepareLegacyUserScriptClaim(db).run(namespace,
nowMillis(), id)`. Its run wrapper only supplies captured raw values; it owns no
clock or transaction. It must not defer prepare into run.

The second helper owns one selected-only CTE, ordered selected fields then
updated_at then id then namespace. The finite column type contains only the17
content keys plus updated_at. Assign each selected target to a scalar CTE read;
use original ID and original namespace scalar reads in WHERE. The caller passes
the existing values array and original namespace after clock2 has been captured.
Do not broaden A7e update.ts with a mode switch or change its contract in this
slice. Reusing fixtures is appropriate; sharing candidate/oracle selection logic
or deriving the frozen oracle from the candidate is not.

The private signature may honestly include undefined if required by its exact
construction, while public types remain unchanged. Do not cast incompatible
values into Date columns or use private config/query APIs. Each selected key
must receive a defined SQL expression even when its raw value is undefined.
No fabricated table, raw UPDATE escape, on-conflict alternative, RETURNING,
reordered schema, query caching, extra connection or hidden lifecycle work.

After isolated exact-candidate/native review, the permitted permanent files are:

- New `electron/db/repositories/userScript/legacy-claim.ts`.
- `electron/db/repositories/userScript/mutations.ts`: one import; claim initializer
  replacement; content sets type/key literals; final content initializer only.
  The other functions, guard/try/transaction body structure,17 checks/value
  expressions and final notification remain structurally identical.
- New `tests/db/user-script-legacy-claim-oracle.ts`,
  `tests/db/user-script-legacy-claim.test.ts`,
  `tests/db/user-script-legacy-claim-native.test.ts`, and
  `tests/ipc/user-script-legacy-claim-callers.test.ts`.
- Parent-owned `tests/verify.mjs` exact focused/native registration and
  `vitest.config.ts` exact native exclusion; repository README and task/spec
  records describing the accepted two-query boundary.

No installer, IPC, update-service, child-repository, shared-type, A7e helper,
schema/history/recovery, dependency/runtime/ABI or UI product edits are justified
by this design. Existing identity, notification, import, runtime and A7a-f tests
must retain all assertions. If evidence reveals a real issue outside this
boundary, report it before broadening the slice.

## Smallest useful proof and permanent acceptance

Keep one independent complete old wrapper plus its exact original SQL template
bytes from a recorded source blob. A dependency-injected seam is acceptable when
the function body and SQL remain auditable; preserve raw/native traces separately
from mocked sequencing. Freeze exact candidate/oracle/harness/bundle/runtime and
dependency inputs before execution. Compile both complete production and test
strict programs with new temporary TS actually included; typed lint must include
tmp explicitly. No passing predecessor program counts as compiling this candidate.

This is a finite grouped matrix, not a cross product or a copy of A7e's full
performance plan:

| Group | Minimum distinguishing observations |
| --- | --- |
| Selected content | Each17 field independently, a sparse order-sensitive pair and full17; complete27-column parent and populated four-child snapshots. Preserve unselected settings/identity; both clock values and exact3/4..20 native positions. |
| Input/sequence seams | Local early return and throwing startsWith; getDb and transaction constructor outside catch; claim prepare/clock/run/changes failure; content getters and empty rollback; clock2 before content prepare; content run/changes and event failure. Strict numeric1 at both gates, one read each, ignored fields unread, changed/inherited/nonenumerable getters, second-read undefined. |
| Native target/conflict | Active success including empty namespace; missing/claimed/tombstone/NULL-ID equality no-match with all other predicates eligible; real canonical UNIQUE and reachable selected NOTNULL/JSON CHECK. Assert exact constraint code and unchanged full state on failure. |
| Trigger/WHERE | Selected UPDATE OF for claim and content; diagnostic content IGNORE0 and failure rollback; AFTER-claim namespace change discriminating original content WHERE; one AFTER-content modify/delete case proving no final existence check. Label triggers as diagnostics. |
| Native transaction | Top-level successful commit; top-level callback-complete but deferred-FK COMMIT-failure returning false; nested success; caught inner rollback plus outer sites-only success; inner success then outer callback failure and real outer COMMIT failure. Record inTransaction and pre-COMMIT successful row observations. |
| Raw/native boundaries | Raw clocks0/fraction and different clock1/clock2; a bounded native binding/error-order set sufficient to reject encoding/coercion/flattening; readonly hit/miss and closed supplied handle where applicable. Separate helper-native thrown errors from wrapper-caught false. |
| Causal negative controls | Empty content accepted; content getter before successful claim; clock merged; loose changes predicate at each stage; dropped namespace WHERE; all-column SET; parameter-order mutation where both queries execute successfully but store different values. Not every control needs its own large fixture. |

No arbitrary2^17 subset enumeration, Cartesian bad-binding/trigger matrix, broad
changed-DDL promise or imported A7e measurements is required. Inspect exact emitted
claim and single/full-content plans under no triggers and the meaningful selected
trigger fixture. Measure a few construction/execution samples with a small and
one representative large content value; at least one end-to-end sample must use
the real WAL installer transaction. This identifies a material CTE regression
without claiming throughput, peak memory or a universal SLA. Only expand payload
sizes, triggers or repetitions if those results expose a concrete concern.

All fresh native databases must be isolated, uniquely named and closed; retain
first failures and recorded pragmas. Parent runs actual-native/global gates
serially. Review only saved evidence afterward, not retained DBs reopened to turn
a failure into a pass. Record every command/argv, exit status and actual include
scope; reconstructed commands must be labelled reconstruction.

## Caller discriminators

The real installer writes parent, resources, then state inside the existing
outer transaction (`UserScriptInstaller.ts:45-79`). Every legacy action is an
update, so absent/null/empty sourceUrl still writes update state through `65-75`.
`sourceUrl !== undefined` selects last_install_url (`123`), whereas truthiness
selects supplied validators (`53`). These separate conditions remain unchanged.
The fixed imported content preserves display name, identity_name, enabled,
auto_update_enabled and site bindings; only namespace is claimed separately.

Use real persistUserScriptInstall and actual repository functions. Cover success,
inner false from actual canonical collision or content failure, resource/state
error after inner success, and callback-success/outer-COMMIT failure. Verify
namespace/content/resources/state and values/permissions, notifications and file
effects. Distinguish new destination cleanup from reused identical destination
preservation. `userScriptImport.ts:338-357` removes a newly created destination on
persist failure; it retains an already matching destination. On successful
replacement, `UserScriptInstaller.ts:164-193` protects selected source, same new
path, externally located/unmanaged files, and paths referenced by surviving rows.
Keep the existing nullable-survivor protection.

Registered local import: actual legacy matching/confirmation/update, cancel and
copy bypass, source-file protection and refresh only after successful persistence.
Registered remote confirmation: actual prepared legacy stage, stale revalidation,
failed persistence leaving stage/registry reusable, finally releasing the lock,
successful retry consuming both and refreshing after persistence. Existing
`tests/ipc/registerScriptsIpc.test.ts:213,509,533` already covers remote replay,
local cancel and basic selected-source protection; retain it rather than weaken
or replace it. New tests target A7g-specific failure/transaction discriminators.

The update-service route passes claimLegacy, resources, source URL, validators and
its clock to the installer (`UserScriptUpdateService.ts:221-229`); success calls
onUpdated, failure calls markError and returns error (`231-244`). Its status writes
before/after installation are separate existing operations, so do not assert that
every update-service state effect rolls back with the installer. No new network
or real-window/security acceptance is inferred from mocked fetch/sender/dialog.

## Verification and remaining gates

- Source review: complete current wrapper, public helpers/types, schema/client,
  event/native transactions, installer/import/IPC/update-service and relevant
  existing tests inspected; applicable shared/backend/domain/adoption/event and
  A7e/A7f contracts read. The173-entry check manifest was traversed and files
  opened; this report is a bounded A7g review, not a re-review of all historical
  slices. Initial broad output was truncated; current relevant source and
  contracts were reread in focused ranges.
- Lint: **not run**. TypeCheck: **not run**. Tests/native/UI/build: **not run**.
  This assignment was explicitly source-only; no candidate exists to validate.
- Findings fixed: none; no product defects were established. The four design
  clarifications are parent-owned required amendments, not silently fixed here.
- Findings not fixed: exact public candidate type/raw-binding/native/cost proof
  is absent. This is the expected next gate, not evidence of a passing candidate.

The parent has now confirmed A7f exact integration. Adopt the clarifications and
prepare the bounded isolated candidate. Independent exact source/static review precedes
actual-native execution; independent evidence review precedes product activation.
Permanent acceptance then requires source/protected-path checks, meaningful
focused/native/real-caller regressions, full types/lint, serial all/UI/build,
normal hooks/immediate push, exact feature CI/tested squash tree/integration CI.
No release, stage3 closure or main PR8 merge follows from this design review.

Selected SHA256 anchors at review (full file bytes):

| File | SHA256 |
| --- | --- |
| `electron/db/repositories/userScript/mutations.ts` | `2c235a65233982d43c9486f3eb27f12ddbd7d7a1367e170a35307b608eb86246` |
| `electron/db/repositories/userScript/update.ts` | `f4c259c29f2271e06f8bee7c74efdbda5e9cf29052ff767cf7b177c24f822410` |
| `electron/scripts/UserScriptInstaller.ts` | `a78a16eb670f8aa43622d70e1f5ee44111081b397818dfac6b32613897eaf947` |
| `electron/scripts/userScriptImport.ts` | `559ef1a9496323cfdd05ae27b39afa35f29689865327c28a5573c27d36e7c9f7` |
| `electron/ipc/registerScriptsIpc.ts` | `f58f19fe4d9aa6789f0baaf7c2bc3b5ccd813c196045b6134acc452102785167` |
| `electron/scripts/UserScriptUpdateService.ts` | `8b94d54eaf731d5c5df1e890f8b3dd888bfc5866da86c68d7ed01d2834c5c1ca` |
| `electron/shared/dataEvents.ts` | `140d7f79504bda9f9800d7e18407c4359e51cf388d198f2d56196944139728c4` |
| `src/main/db/schema.ts` | `b7d8bd0cff2ed9409f29685ee25ccd18c8e5808a867f8465c056caef7849165e` |
| `node_modules/drizzle-orm/sqlite-core/query-builders/update.js` | `70c7c363cf7da6c9a78753013c2ecbc8205adc4d695c2a8fc63c7c235af56a39` |
| `node_modules/drizzle-orm/sqlite-core/dialect.js` | `bdfdc50408b0b175b413692fcc49c13f9ebcffc41805b7159a9022328aee281f` |
| `node_modules/drizzle-orm/better-sqlite3/session.js` | `d532d42a67662f457dabbe9e3b04c95ce11a5c94bbf47abdf4787b14672925e2` |
| `node_modules/better-sqlite3/lib/methods/transaction.js` | `40b71d6113f328f96cec8f6f888ffddd98b5926d38fb1e2746939c7daba93e2e` |
