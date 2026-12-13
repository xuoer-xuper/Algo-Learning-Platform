# Drizzle User-Script Resource Delete

- Query: Define an executable contract for migrating only deleteUserScriptResources' DELETE.
- Scope: internal source-derived specification draft.
- Date: 2026-12-08 (Asia/Shanghai)
- Active task: .trellis/tasks/09-17-phase-3-main-process
- Status: ACTIVATED after independent DESIGN_GO/DRAFT_SPEC_GO, A7k PR64 / exact integration CI48248189558 and source reconciliation.

## Findings

### 1. Scope / Trigger

Independent DESIGN_GO and DRAFT_SPEC_GO, exact A7k integrated acceptance and source reconciliation passed on 2026-12-09. Migrate only the single DELETE in deleteUserScriptResources through dedicated explicit-handle userScript/resource-delete.ts. The wrapper receives one import and one result-initializer replacement.

Resource listing/upsert/replacement, installer/import/update-state/runtime/bridge product, schema/history, dependencies and lifecycle are outside scope. Companion design/audit provide the pre-A7k source; reconcile and record exact accepted provenance before implementation.

### 2. Signatures

Internal helper:

~~~ts
deleteUserScriptResourceRows(
  db: Database.Database,
  scriptId: string,
): Database.RunResult
~~~

Existing public signatures:

~~~ts
deleteUserScriptResources(scriptId: string): number

replaceUserScriptResources(
  scriptId: string,
  resources: readonly Omit<UserScriptResourceWriteInput, 'scriptId'>[],
): void

persistUserScriptInstall(options: PersistUserScriptInstallOptions): Promise<string>
~~~

No new public type/input/action/environment contract. Resource deletion returns the native numeric changes value, not the boolean value-deletion contract.

### 3. Contracts

- Use createDrizzleClient(db).delete(userScriptResources).where(eq(userScriptResources.script_id, sql.placeholder('scriptId'))).prepare().run({ scriptId }). Exactly one bare placeholder and public prepare/run.
- Use the current supplied native handle. Prepare eagerly, then run with one raw scriptId. No validation, trimming, coercion, preliminary query or parent lookup.
- Predicate is script_id only, covering both kinds, NULL/empty child IDs and tombstoned parents. Missing rows still execute DELETE. No child-ID/active/kind predicate, LIMIT or RETURNING.
- Return exact native RunResult from the helper; no clone, early property reads, coercion, changes cache or safe-integer normalization.
- Preserve the wrapper's final two lines verbatim:

~~~ts
if (result.changes > 0) emitDataChanged(['scripts'])
return result.changes
~~~

- Two independent changes reads surround the conditional event. Preserve native/getter/emitter failure stages and injected error identity. Diagnostic changing getters do not widen supported public types.
- No clock, UUID, cached/new connection, migration, close, retry, compensation or extra transaction. SQLite constraints/triggers/counters and existing caller transaction/savepoint/event scopes retain their effects.
- replaceUserScriptResources first validates scriptId with requireNonEmpty, which returns the original string; then unconditionally deletes; then iterates/spreads/upserts resources in order. Empty replacement still deletes. No materialization, sorting, prevalidation, conditional deletion or event batching.
- Direct replacement remains nontransactional without an existing outer transaction. Later iterator/getter/validation/SQL failure may leave deletion and earlier inserts/events committed. A direct synchronous event may observe the empty table before insertion.
- Preserve { scriptId: normalizedScriptId, ...resource } and entire upsertUserScriptResource. A labelled diagnostic enumerable resource.scriptId override protects spread order without supporting that input shape.
- Actual installer is persistUserScriptInstall. Its existing runUserScriptTransaction wraps parent/resources/conditional update-state writes. Callback/COMMIT failure rolls back and discards scoped topics; nested savepoints retain behavior. Do not add an inner transaction.
- File staging precedes persistence. Preserve temporary/new-destination cleanup, reused-file preservation, cleanup-error precedence, and existing old-file protections after successful persistence. DB rollback does not itself roll back files.
- Actual subscribers are guarded; collect observations and assert outside listeners.

### 4. Validation / Error Matrix

| Trigger | Required outcome |
| --- | --- |
| Multiple require/resource matches | Delete all rows for raw script_id; return exact native count and original positive event. |
| NULL/empty child ID or tombstoned parent | Same predicate; no extra lookup/filter. |
| Sibling resources, parent, values/hosts/update state | Unchanged apart from existing native trigger effects. |
| Missing/repeated/empty/raw string ID | Attempt DELETE; preserve native result/error and zero-change event suppression. |
| Diagnostic nonstring binding | Preserve one raw argument/native timing without widening public types or adding validation. |
| getDb/prepare/run throws | Original failure; no later wrapper action. |
| First changes getter throws | No event or second read. |
| First read > 0, second read differs | One event; return second value in labelled diagnostic. |
| Injected emitter throws | No second read. |
| Second changes getter throws | Propagate after any first-read notification. |
| readonly/query_only, including absent row | Same attempted-write outcome; no SELECT/no-op shortcut. |
| IGNORE/ABORT trigger | Same result/effects/error/event boundary as frozen SQL. |
| Existing outer callback/COMMIT failure | Rollback and discard failed-scope topics. |
| Nested failure with successful outer work | Preserve outer work/topics and discard failed nested deletion. |
| Invalid replacement ID | Existing validation before deletion/iteration. |
| Empty replacement | DELETE executes; no upserts. |
| Later direct iterator/getter/validation/insert failure | Preserve previous committed deletion/inserts and delivered events. |
| Installer DELETE/downstream/COMMIT failure | Existing DB rollback/event discard and fresh/reused file cleanup policy. |
| Successful installer | Existing parent/resources/state order, post-commit event and file protections. |

### 5. Good / Base / Bad Cases

Good: all resource kinds, including NULL/empty child IDs beneath a tombstoned parent, are removed by script_id and exact count is returned. Installer failure restores parent/resources/state and emits no scoped topic.

Base: repeated deletion executes DELETE and returns zero without an event. Empty direct replacement clears old rows. Later direct insertion failure retains prior committed effects.

Bad: active-parent/kind filters leave rows; boolean result destroys multirow count; cached changes alters getter/event order; prevalidation/extra transaction changes direct partial effects; removing a reused destination changes cleanup.

### 6. Required Tests / Ownership

Freeze full old wrapper and literal SQL from the accepted pre-A7l source with commit/tree/file provenance. Oracle must not import the new helper/schema/query builder. Current audit hashes remain pre-A7k research provenance until reconciliation.

- Focused actual Drizzle/recording-native tests: one raw binding, eager preparation/run, exact RunResult identity/descriptors, two changes reads, sentinel failures and no extra query/clock/UUID/lifecycle/transaction. Mark nonstring/getter cases diagnostic.
- Actual Electron old/new paired isolated fixtures retain original constraints: multirow/both kinds, NULL/empty child IDs, tombstones/siblings/unrelated tables, zero/raw matches; readonly/query_only including absence; finite IGNORE/ABORT effects; normal/safe-integer results; closed/reopened handles; outer/nested scopes. Compare schema/state/counters/errors/events and close all handles. Existing evidence keeps changes number while lastInsertRowid can be bigint.
- Actual replaceUserScriptResources: direct success/empty/no-prior-row and failures after deletion or one insert. Protect ID validation, iteration/spread order and observable partial commits/events. Assert outside guarded listeners.
- Actual persistUserScriptInstall: add targeted BEFORE DELETE failure for fresh/reused destination. Reuse unchanged broad ordinary/legacy suites for success/empty replacement, downstream INSERT and deferred COMMIT failure, source sharing and cleanup-error precedence. Do not invent installResolved or a runtime resource-delete API.
- Finite causal alternatives reject wrong ID/parent/kind predicates, trimming, copied result, boolean/cached changes and conditional/prevalidated/transactional replacement. No broad feasibility/performance/mutation project.
- Five new files: helper, frozen oracle, focused test, native test, scripts caller test. Seven existing modifications: runtime wrapper, tests/verify.mjs, vitest.config.ts, userScript/tests/tests-db/tests-scripts READMEs. Companion design lists exact paths. Activated spec/task records are parent-owned separately.
- Core owner: helper/wrapper/oracle/focused tests. Native/caller owner: two native/caller tests. Parent: runner/exclusion/docs/spec/task/Git and serialized gates. Disjoint ownership; preserve other edits; max three agents and no recursive delegation.
- Register exact focused DB test, serial Electron native entry and exact native Vitest exclusion. Keep old tests and first failure evidence. Require independent whole-slice review, both complete type programs/full lint/related tests, parent-serialized native/all/UI/build, normal hooks/push, exact feature CI, tested squash tree and exact PR8 integration CI before acceptance/next activation.

### 7. Wrong / Correct

Wrong: trim input; select active parent/first child; delete by child ID; cache changes; return boolean; wrap direct replacement in a new transaction; prevalidate entries; skip deletion for empty input; remove reused files on persistence failure.

Correct:

~~~ts
const result = deleteUserScriptResourceRows(getDb(), scriptId)
if (result.changes > 0) emitDataChanged(['scripts'])
return result.changes
~~~

The helper performs one public prepared DELETE with the bare scriptId placeholder and returns the exact native result. Existing callers/event/file sequencing remains authoritative.

## Caveats / Not Found

This seven-section contract was activated from the independently approved research draft. Related specs: .trellis/spec/project/drizzle-user-script-value-delete.md; .trellis/spec/project/data-refresh.md; .trellis/spec/backend/database.md; .trellis/spec/backend/type-safety.md; .trellis/spec/shared/code-quality.md.

Source files, line references and installed dependency references are detailed in the companion design/audit. Local primary dependency source is drizzle-orm 0.45.4 (conditions.js, sql.js, DELETE builder/dialect and better-sqlite3 session). No online/runtime validation was performed.

No Git operation, test, native DB process, build, dependency or product edit was executed. The task ledger records passed A7k accepted-source reconciliation and independent DESIGN_GO/DRAFT_SPEC_GO. Permanent implementation and delivery gates remain required.

## Implementation and Acceptance (2026-12-13)

Resumed after an interrupted session. The helper, frozen oracle, minimal wrapper replacement and the parent-owned runner, Vitest exclusion and four README registrations already existed, while the three registered test files did not. They were completed against this contract; the helper, oracle and wrapper were left as written.

Focused36/native8 with62closed/caller16 pass. One focused case pins the exact Drizzle-built statement handed to the native driver by both the wrapper and the helper, so routing back to the former raw SQL cannot stay green. Eight finite counterexamples run the frozen oracle, the production implementation and one hand-written wrong implementation on identical data and require production to equal the oracle while the wrong variant differs. An independent read-only whole-slice review returned GO; its one MEDIUM (the missing routing case) and one LOW (counterexamples that bypassed production) were fixed before delivery. Both complete TypeScript programs, full lint, architecture22, security and docs guards pass. First full all281files5015tests, 29 Electron native runs, UI23 and build:check pass. The first failures were new-test preparation errors only; the A7l ledger records each one together with the per-layer mutation results.

Final acceptance: work bc612a7 (+journal 6a8b662), PR #65, feature CI 49079259778, squash a91bf58 equal to the tested tree 2de2f581 and exact PR8 CI 49080217088 all pass. A7l is integrated; Phase 3 remains open.
