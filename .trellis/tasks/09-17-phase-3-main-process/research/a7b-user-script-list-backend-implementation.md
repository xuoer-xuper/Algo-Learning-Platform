# A7b User-Script Lists: Backend Implementation

- Date: 2026-12-04 (Asia/Shanghai).
- Active task: `.trellis/tasks/09-17-phase-3-main-process`.
- Workspace: `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`.
- Activated baseline supplied by parent: `82d44df9d1bb318c8f3556a0318f5b11b76ec861`,
  branch `codex/drizzle-user-script-lists`; A7a exact integration CI47302591057
  passed before implementation started.
- Governing contract: `project/drizzle-user-script-lists.md`, its source design,
  context matrix and independent design review.

## Result and change boundary

Both parent lists now use public Drizzle queries on the existing native handle
and return `UserScriptRead[]`. Every active row remains present, including NULL
IDs. The new helper selects all27 frozen030 columns in schema order, overrides
the three timestamp projections with raw SQL scalars, preserves the zero native
bindings and literal enabled1, and orders by created_at then id. Complete native
materialization precedes the unchanged strict flag mapper. A7a point helpers,
mapper body, schema and all mutation/child repository functions are unchanged.

The shared list ID and update-result ID outputs are nullable; operation inputs,
point results, successful install/code outputs and runtime execution IDs remain
string-only. The IPC summary reuses the shared record type and retains its exact
safe keys/order, without source, resource bodies or absolute paths.

Service processing changes only its read types. It continues rule/binding
parsing, site loading, file fallback and metadata work, retaining null
definitions when otherwise admitted. Runtime hydration skips exactly-null IDs
before child access or map insertion and emits one scoped warning per admitted
row. Snapshot construction skips exactly null before resource/revision work.
Catalog metadata and navigation noframes ordering, generation/finally listeners
and all existing non-null validators remain unchanged.

Canonical/legacy first-match identity selection is unchanged. Local null updates
use a separate parent-owned copy/cancel dialog, default/cancel1, response0 copy
and all other responses cancel before resources or persistence. Normal dialogs
retain their response mapping. Remote confirmation reselects and executes all
existing stale checks first, then blocks an exact-null update before validators
or persistence, preserving preparation/registry state for copy/cancel and the
existing finally release. The direct installer defensively rejects null inside
its existing update branch after content construction; outer staging,
transaction and new-versus-reused-file cleanup remain observable.

All reference checks continue reading the complete active list, so null rows
protect shared files. Bulk update checking skips null at the start of each
iteration, preserving actual name/version and one skipped result per row without
eligibility/URL evaluation, detail/state access, network, clock or write effects.
All non-null row scheduling and count formulas remain unchanged.

Frontend implementation, specs/task manifests, runner registrations and Git were
owned by other agents. This worker did not alter those files or any existing test
body/assertion. No native/UI/full/build runner or Git command was executed by
this worker.

## Files changed by this worker

Product paths are relative to `algo-electron/`:

- `electron/db/repositories/userScript/lists.ts` (new): two explicit-handle raw
  list queries using A7a's inferred raw row type.
- `electron/db/repositories/userScript/queries.ts`: two list wrappers and honest
  read returns; point functions unchanged.
- `electron/db/repositories/userScript/README.md`: list/read and consumer contract.
- `src/shared/types/scripts.ts`: exactly the two nullable output ID fields.
- `electron/scripts/UserScriptService.ts`: read-only type propagation.
- `electron/scripts/UserScriptRuntime.ts`: null hydration/snapshot guards and a
  local non-null narrowing predicate.
- `electron/scripts/userScriptImport.ts`: nullable existing-identity ID type.
- `electron/scripts/UserScriptInstaller.ts`: selected null update defense.
- `electron/scripts/UserScriptUpdateService.ts`: early skipped-null result and
  local narrowing, nullable read input to the result mapper.
- `electron/ipc/registerScriptsIpc.ts`: shared summary type, null-only local
  copy/cancel confirmation and authoritative remote guard after stale checks.

All test paths below are new standalone files:

- `tests/db/user-script-list-oracle.ts`: frozen original two SELECTs and mapper,
  baseline provenance in its header, no production query/schema/mapper imports.
- `tests/db/user-script-list-fixture.ts`: deterministic field/seed/state and
  differential observation support shared by focused and actual native suites.
- `tests/db/user-script-list-reads.test.ts`:35 focused differential/type/lifecycle/
  error/negative-control cases.
- `tests/db/user-script-list-native.test.ts`:9 actual Electron RUN_AS_NODE groups.
- `tests/scripts/user-script-list-fixture.ts`: typed caller fixtures only.
- `tests/scripts/user-script-list-runtime.test.ts`:9 service/hydration/snapshot/
  compiler-boundary and localhost fixture checks.
- `tests/scripts/user-script-list-update.test.ts`:5 null/mixed/due-state cases.
- `tests/scripts/user-script-list-import.test.ts`:9 matching/copy/installer/
  cleanup/reference cases.
- `tests/ipc/user-script-list-consumers.test.ts`:21 safe-output/local/remote/
  stale/reference/strict-input cases.
- `tests/electron/user-script-list-runtime-smoke.test.ts`: actual database to
  service/runtime/catalog/bridge execution and persisted GM-value proof.

This report is the only task artifact written for the implementation assignment.

## Verification completed

Worker-run checks:

- Full application TypeScript: **PASS** (`node node_modules/typescript/bin/tsc --noEmit`).
- Full repository ESLint: **PASS**, zero warnings.
- Focused differential/runtime/update/import/IPC new suites: **79 tests PASS**.
- Combined new and existing A7a/script/IPC/data-event regressions: **20 files,
  236 tests PASS**. This includes both A7a detail suites, identity repository and
  migration, child repository, script service/runtime/bridge/compiler/bootstrap,
  import/remote/update service, normal IPC and committed data-change tests.
- New native/oracle/fixture/smoke files formatted and scoped-linted before parent
  execution; no product change followed their source freeze.
- Full test TypeScript first pass found three diagnostics outside new backend
  tests. Two new frontend `getByRole` calls used unsupported `exact`; their owner
  replaced these with anchored-name regexes. The existing IPC metadata-only
  helper still accepted `UserScript` after a list lookup now returns
  `UserScriptRead`; parent owns its minimal type-only annotation amendment,
  preserving the helper body and every assertion. Parent subsequently confirmed
  that amendment landed and the frontend worker's complete test-TypeScript run
  **PASS**. Independent review will verify the final combined tree again.

Parent-run actual evidence, inspected by this worker:

- Native list suite **9/9 PASS** on the first actual run. Evidence:
  `algo-electron/tmp/a7b-user-script-lists-2026-12-04/native-first.log` and
  `native-first-result.json`; fresh database fixture retained at
  `algo-electron/tmp/user-script-list-native/case-ZjcUAx`.
- Corrected actual split Electron smoke **PASS**. Evidence:
  `algo-electron/tmp/a7b-user-script-lists-2026-12-04/runtime-corrected.log` and
  `runtime-corrected-result.json`; retained isolated root
  `algo-electron/tmp/user-script-list-runtime-smoke/case-79NpyV`.
- Parent independent oracle provenance **PASS**, recorded in
  `algo-electron/tmp/a7b-user-script-lists-2026-12-04/oracle-provenance.json`:
  Git-frozen source bytes, both exact SQL strings including whitespace, original/
  oracle/candidate mapper AST bodies and unchanged production mapper file.
- Parent also reports corrected actual frontend UI2/2 PASS and inspection of all
  four wide/narrow screenshots; detailed UI evidence belongs to that owner.

The real smoke creates two active null-ID rows and one valid row in the actual
repository. It asserts all three remain service-cached, only the valid ID reaches
catalog/navigation snapshots, null cannot mutate runtime values, and direct old
compiler null input still fails. It then runs the real bridge and preloads in a
hidden Electron window: the valid script reads seed7 and persists proof42 through
GM, while null script bodies never execute. This is execution/authority evidence,
not a claim that the existing sandbox configuration or every invalid string-ID
failure was changed.

The smoke must be bundled with ESM splitting. Static imports are limited to
Node/Electron; fresh contained userData/session/log paths are set before dynamic
application imports, preventing indirect electron-log/native imports from using
the default profile. It uses the existing two preload environment variables;
the parent registered its split bundle accordingly. Fixtures remain for review.

## First failures and their resolution

1. The initial focused list command used `--root algo-electron` from the checkout
   root. Vitest did not change `process.cwd()`, so the baseline SQL lookup failed
   with ENOENT before tests loaded. Re-running from `algo-electron/` passed35/35.
   No oracle or product behavior changed to accommodate the invocation error.
2. The first actual Electron smoke reached the navigation assertion with an empty
   match list. Its fixture incorrectly used the ephemeral `origin:port` inside a
   strict `@match` host token. The unchanged matcher rejects explicit host-token
   ports and accepts URL ports when the pattern uses the host alone. Replaced
   only fixture `match_urls_json` with `["http://127.0.0.1/*"]`, and added a focused
   service assertion for `http://127.0.0.1:43123/`. Runtime9/9 and the parent's
   corrected actual execution passed. Original failure log/result/bundle and
   fixture `case-lcOQdh` remain preserved. No production matcher was relaxed.
3. The first full test-type diagnostics are recorded above; no runtime assertion
   or existing test body was removed or weakened. The parent and frontend owner
   own those minimal corrections; the frontend owner's complete test-TypeScript
   rerun now passes, with the final independent check still required.

## Remaining acceptance and limits

Independent complete review, final application/test types and lint on the combined
tree, actual renderer wide/narrow UI, required serial full/build gates, source
preservation accounting, normal hooks, feature CI, tested squash-tree equality
and exact integration CI remain parent-owned acceptance steps. This implementation
report does not claim them complete or advance the next migration slice.

Compatibility covers frozen030 raw27 shape/order; extra/missing/reordered DDL
differences from SELECT-star are explicitly demonstrated, not hidden by stripping
the oracle. Non-null invalid runtime IDs still reach their original validators.
The shared update-result schema field permits null for any status, while current
production emits null only in the skipped-list branch, protected by caller tests.
Anonymous frontend render identity remains positional under the accepted design.
