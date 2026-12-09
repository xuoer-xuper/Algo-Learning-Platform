# Research: A7l resource DELETE design

- Query: Migrate only deleteUserScriptResources' single DELETE through the established explicit-handle Drizzle pattern, preserving actual replacement and installer callers.
- Scope: internal source research, including installed dependency source; no execution.
- Date: 2026-12-08 (Asia/Shanghai)
- Active task: .trellis/tasks/09-17-phase-3-main-process
- Status: DRAFT / UNAPPROVED / UNACTIVATED. Exact A7k acceptance and source reconciliation precede implementation.

## Findings

### Decision and provenance

Introduce userScript/resource-delete.ts. The public wrapper receives one import and one result-initializer replacement; keep its notification and numeric return untouched. Resource reads, upsert/replacement, installer/import/update-state/runtime, schema, dependencies and lifecycle remain outside scope.

Read root: C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform. Only the three approved research/tmp outputs are written. Parent originally supplied work f4405a6a4093a27019836c8da9c01c6c889b72df, branch codex/drizzle-user-script-value-set and prior baseline 233f57c1b32abb854af707fd92e73245d942643a. Parent later reported PR63 merged as e74aa625451345813c64fda34088daf48279ab29, tested tree 27dd4572bf3baaa73d7b05701b8901b1732f9153 and exact PR8 CI48048458121 passed. A7k is now activated on codex/drizzle-user-script-resource-reads from that baseline. These associations are parent-provided, not independently Git-verified.

The companion audit captures 42 source fingerprints and full relevant function excerpts before A7k edits. Runtime repository raw/LF SHA256: 9dbcba962aa194e6003fda6e05fa3270adbfdce1bde9420823f5ff2d53a40cbd. Computed LF blob SHA1: e6e66fac2dfe1ba9ad5dc641e11d273f52bb251d. DELETE-wrapper LF SHA256: 927a47849a947e58f4b06745bbd75329f127ac6f5e4b23e5c0dc4f6b75108901. The blob hash is calculated from bytes without Git; it is not proof of index/tree/commit identity.

Before activation, reconcile the exact accepted A7k DELETE, replacement, upsert, validation, installer, transaction and event source. Expected A7k list/type work may change whole-file hashes. Preserve this prechange audit; record new accepted commit/tree/source provenance and refresh the oracle header. Semantic drift requires renewed design/spec review. This draft does not authorize overlapping implementation.

### Files and code patterns

Paths are relative to the approved worktree.

| Location | Evidence |
| --- | --- |
| algo-electron/electron/db/repositories/userScriptRuntimeRepository.ts:214 | Single DELETE, one raw binding, two changes reads, number return. |
| Same repository:222 | Replacement validates ID, deletes, iterates/spreads/upserts in order. |
| Same repository:130 | Whole resource upsert stays unchanged: validation, identity SELECT, clock, Buffer conversion, UPDATE or UUID/INSERT, per-write events. |
| Same repository:387 | requireNonEmpty checks trimmed emptiness but returns original string. |
| algo-electron/electron/scripts/UserScriptInstaller.ts:37 | Real caller persistUserScriptInstall; parent/resources/update state use its existing transaction. |
| algo-electron/electron/db/repositories/userScript/mutations.ts:292 | runUserScriptTransaction wraps full native transaction invocation in withDataChangeTransaction. |
| algo-electron/electron/scripts/userScriptImport.ts:323 | Stage files before persistence; remove new destination on failure, preserve reused identical file. |
| algo-electron/electron/shared/dataEvents.ts:8, :17, :33 | Direct synchronous dispatch, guarded listeners, nested buffered transaction scopes. |
| algo-electron/src/main/db/client.ts:10 | Wrap supplied native handle; no opening/migration/closing. |
| algo-electron/src/main/db/schema.ts:652 | Thirteen resource columns, script_id FK, nullable table-level child-ID primary key. |
| algo-electron/drizzle/0000_baseline.sql:364 | Independent baseline SQL/constraint evidence. |
| algo-electron/electron/db/repositories/userScript/value-delete.ts:6 | Equivalent public prepared DELETE pattern, not resource behavior oracle. |
| algo-electron/tests/db/user-script-value-delete-oracle.ts:7 | Independent frozen full-wrapper/SQL oracle structure. |
| algo-electron/tests/db/user-script-value-delete-native.test.ts:302 | Native comparison/result/error/transaction/lifecycle pattern. |
| algo-electron/tests/db/userScriptRuntimeRepository.test.ts | Existing resource roundtrip/order/content/constraint checks. |
| algo-electron/tests/ipc/user-script-update-callers.test.ts:455, :577 | Real installer success and empty-resource replacement. |
| Same ordinary caller test:244 | Resource failure helper is BEFORE INSERT, not BEFORE DELETE. |
| algo-electron/tests/ipc/user-script-legacy-claim-callers.test.ts:284 | Real installer claim/content/resource-delete/resource-insert/state order. |
| algo-electron/tests/scripts/user-script-list-import.test.ts | Nullable parent and shared-file boundaries. |
| algo-electron/tests/verify.mjs:81, :308 | Focused DB and serial Electron-native registration. |
| algo-electron/vitest.config.ts:42 | Exact native exclusion pattern. |

### Exact target and proposed helper

Frozen source:

~~~ts
export function deleteUserScriptResources(scriptId: string): number {
  const result = getDb()
    .prepare('DELETE FROM user_script_resources WHERE script_id = ?')
    .run(scriptId)
  if (result.changes > 0) emitDataChanged(['scripts'])
  return result.changes
}
~~~

The DELETE binds one raw scriptId, prepares eagerly, and executes even for missing rows. There is no validation, trimming, lookup, active/child-ID/kind filter, clock, UUID, transaction, cache or fallback. Delete both require/resource kinds, NULL/empty child IDs, and children of tombstoned parents. Preserve unrelated parents/resources/values/hosts/update state apart from existing native trigger effects.

Return the exact RunResult object from the helper, without copying, inspecting, coercing or caching properties. The first changes read gates notification; the second raw value is returned. Normal return type is number, not boolean. Diagnostic getters can differ or throw to prove order. First-read failure prevents event/second read; second-read failure occurs after any event. Injected emitter failure prevents second read. Actual subscriber errors remain guarded.

Proposed future helper:

~~~ts
import type Database from 'better-sqlite3'
import { eq, sql } from 'drizzle-orm'
import { createDrizzleClient } from '../../../../src/main/db/client'
import { userScriptResources } from '../../../../src/main/db/schema'

export function deleteUserScriptResourceRows(
  db: Database.Database,
  scriptId: string,
): Database.RunResult {
  return createDrizzleClient(db)
    .delete(userScriptResources)
    .where(eq(userScriptResources.script_id, sql.placeholder('scriptId')))
    .prepare()
    .run({ scriptId })
}
~~~

Wrapper replacement: const result = deleteUserScriptResourceRows(getDb(), scriptId). Keep both following lines verbatim. No public type change.

### Actual caller boundaries

replaceUserScriptResources validates scriptId first, returning its original untrimmed value; deletes unconditionally; then iterates, spreads and validates each resource inside the existing upsert. Empty resources still clear old rows. Preserve { scriptId: normalizedScriptId, ...resource } ordering. A labelled out-of-contract enumerable resource.scriptId can override the first property; do not turn that diagnostic into a supported input shape.

Direct replacement adds no transaction. Iterator/spread-getter/later validation/native failures can leave deletion and earlier inserts committed with their events. A direct synchronous listener can observe the empty table before insertion. Do not prevalidate/materialize/sort resources, batch events, add an inner transaction or compensate. Existing outer scopes retain their behavior.

Actual installer symbol is persistUserScriptInstall, not installResolved. Its existing synchronous transaction writes parent, replaces resources, then conditionally writes update state. Callback/native COMMIT failures roll back and discard topics; nested savepoints remain unchanged. Do not edit installer/import/update-state/runtime product.

File staging precedes persistence. Database rollback alone does not restore filesystem state. writeUserScriptImport removes temp/new destination on failure but preserves reused identical destination; cleanup errors retain existing precedence. Old managed-file removal happens only after successful persistence with current source/shared/path protections. Keep it unchanged.

### Installed dependency references

Installed drizzle-orm is 0.45.4. Local package source is the primary reference; no web or runtime validation was performed.

| Source under algo-electron/node_modules/drizzle-orm | Finding |
| --- | --- |
| sql/expressions/conditions.js:14 | Bare Placeholder bypasses column-encoder wrapping; eq constructs equality. |
| sql/sql.js:361 | fillPlaceholders returns the raw supplied value for a bare Placeholder. |
| sqlite-core/query-builders/delete.js:85 | Public prepare delegates preparation; no returning means run mode. |
| sqlite-core/dialect.js:50 | DELETE uses only supplied table/where/optional clauses. |
| better-sqlite3/session.js:22 | Native prepare uses the provided handle. |
| better-sqlite3/session.js:69 | Fill params, default no-op logging, return stmt.run(...params) directly. |

This supports one prepared placeholder, but does not claim generated SQL/native checks passed. No broad feasibility or performance study is required.

### Finite verification

Freeze the complete accepted old wrapper and SQL with provenance independently of new production helper/schema/query construction. Native fixtures retain original constraints and compare old/new effects, schema and relevant counters; quoting need not byte-match legacy SQL.

| Layer | Required evidence |
| --- | --- |
| Focused actual Drizzle + recording native boundary | One DELETE/raw argument, eager prepare/run, exact RunResult identity/prototype/descriptors, two changes reads, stage/error/event order; no extra query/clock/UUID/transaction/lifecycle. |
| Labelled diagnostics | Whitespace/quotes/Unicode and finite nonstring binding sentinels preserve raw identity; injected getDb/prepare/run/property/emitter failures stop at original stage. |
| Actual Electron native | Both kinds/multirow, NULL/empty child IDs, tombstone/siblings/unrelated tables, missing/repeated/raw IDs; readonly/query_only for present and absent matches; finite IGNORE/ABORT trigger effects. |
| Result/lifecycle/scopes | Normal/safe-integer RunResult, closed/reopened/replaced handles; outer success/rollback and failed nested savepoint with distinct outer topic. Existing evidence expects changes number; lastInsertRowid can be bigint. |
| Actual direct replacement | Success, empty/no-old-row, invalid ID before delete; iterator/getter/later validation/native failure after delete or a successful insert. Collect real subscriber snapshots and assert outside guarded listener. |
| Actual installer | Add targeted BEFORE DELETE failure for fresh/reused destination. Reuse existing success/empty, later INSERT, deferred COMMIT, cleanup precedence and sharing tests rather than repeat broad grid. |
| Small causal alternatives | Wrong ID/parent/kind filter, trimming, copied result/cached or boolean changes, conditional/prevalidated/transactional replacement. No open-ended mutation framework. |

Retain synthetic worktree-local evidence and first failures, close every native handle, and serialize native execution through parent gates. Rerun unchanged runtime repository, ordinary/legacy caller, list-import, import/remote-installer/resource-cache/service/update-service tests. Do not invent a runtime resource-delete API.

### File boundary and ownership proposal

Five new files: electron/db/repositories/userScript/resource-delete.ts; tests/db/user-script-resource-delete-oracle.ts; tests/db/user-script-resource-delete.test.ts; tests/db/user-script-resource-delete-native.test.ts; tests/scripts/user-script-resource-delete-callers.test.ts. All are under algo-electron.

Seven modifications under algo-electron: runtime repository (one import/initializer), tests/verify.mjs, vitest.config.ts, electron/db/repositories/userScript/README.md, tests/README.md, tests/db/README.md and tests/scripts/README.md. Specs/task records remain separately parent-owned.

Future split: core owns helper/wrapper/oracle/focused tests; native/caller owner owns the two native/caller tests; parent owns runner/exclusion/docs/spec/task/Git/gates. Disjoint ownership, max three agents, no recursive delegation or protected checkout access. This is a proposal, not current delegation.

After independent DESIGN_GO/DRAFT_SPEC_GO and exact A7k reconciliation: activate spec, implement, independently review whole slice, pass both complete type programs/full lint/related tests, parent-serialized native/all/UI/build, normal hooks/push, exact feature CI, tested squash tree and exact PR8 integration CI before next activation.

### Related specs

Read .trellis/workflow.md; .trellis/spec/project/drizzle-user-script-value-delete.md; .trellis/spec/project/data-refresh.md; .trellis/spec/backend/database.md; .trellis/spec/backend/type-safety.md; .trellis/spec/shared/code-quality.md. The value-delete spec supplies the mature helper/proof pattern; its boolean/runtime behavior must not be copied. Data-refresh governs commit/event/partial-write boundaries. The existing client and narrow slice contract govern connection ownership.

## Caveats / Not Found

- No Git commands, tests, native DB processes, builds, dependency or product changes. Only approved research files are written.
- Snapshot predates A7k implementation; whole-file hashes can legitimately change. Final accepted-source reconciliation is required.
- installResolved and tests/scripts/userScriptInstaller.test.ts were not found in inspected source. Use persistUserScriptInstall and actual suites above.
- Existing ordinary resource failure covers INSERT; deletion-phase caller failure and direct partial effects need focused proof.
- No behavioral/CI/merge acceptance is independently certified by source-only research.
