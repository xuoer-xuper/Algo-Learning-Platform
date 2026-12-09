# A7b user-script nullable-list frontend implementation

Date: 2026-12-04. Base: `82d44df9d1bb318c8f3556a0318f5b11b76ec861`.
Branch: `codex/drizzle-user-script-lists`, existing isolated C worktree.
Governing contract: `.trellis/spec/project/drizzle-user-script-lists.md`.

## Implemented boundary

- `algo-electron/src/shared/user-script-id.ts`: a pure IPC-action predicate,
  preserving the unchanged five input schemas' non-whitespace requirement and
  200 Unicode code-point bound. A 400-UTF16-unit rejection bounds allocation;
  accepted surrounding whitespace, controls and lone surrogates remain exact.
  Tagged JSON keys distinguish actual string IDs from anonymous ordinal keys.
  The shared reason function keeps null-only runtime/update wording separate
  from other invalid operation IDs. This helper is not used by main/runtime or
  script-site binding validation.
- `UserScriptList.tsx`: retains supplied rows/order and stored enabled state;
  uses the tagged keys and `useId`/ordinal DOM description IDs. Null and invalid
  rows have persistent wrapping explanations with `aria-describedby` on all
  three disabled controls. Every row callback also rechecks its current ID.
- `UserScriptManager.tsx`: checks edit IDs before editor/code/request state,
  captures and rechecks save/system-editor targets, guards toggle/delete request
  and delete confirmation, and adds skipped count to manual update feedback.
  Existing normal edit, import, binding and stale-code behavior remains.
- `UserScriptInstallPage.tsx`: only an update preview with an exact null existing
  ID is blocked. A persistent linked reason accompanies disabled install, and
  its callback returns before busy/API effects. Copy/cancel remain explicit
  choices. Create/null and string update paths retain normal install behavior.
- `src/styles/scripts.css`: only local wrapping reason and disabled-checkbox
  cursor rules were added.

Shared nullable output schemas belong to the backend worker. Documentation,
runner registration and the existing UI fixture's type-only annotation change
belong to the parent. No original D-workspace files, existing assertions, IPC
input schemas, runtime validators, site binding policy or native harness were
changed by this worker.

## New regression files

- `tests/shared/user-script-id.test.ts` (3 tests): all five actual schema parity,
  code-point/UTF16 boundaries, whitespace/control/surrogate cases and large input,
  tuple-key collision controls, nullable read and string-only action types.
- `tests/components/user-script-list-reads.test.tsx` (16 tests): ordered null and
  invalid rows, stored checkbox state, descriptions, all five exact valid-ID
  actions, mutated-row callback guards, direct parent callback guards, editing
  target revalidation, no-pending confirmation, stale-code ordering, stable
  string row DOM identity after reorder, global actions/skipped summary, blocked
  remote callback before busy/API effects, explicit copy/cancel, create/null and
  string update. Test wrappers render the actual controls and expose only public
  callback props; they do not change production boundaries or React internals.
- `tests/ui/user-script-read-actions.pw.spec.ts` (2 cases, parent execution):
  existing centered ordinary Electron harness at 1280x800 and 800x600. Checks
  native disabled pointer interaction, linked descriptions and reason wrapping,
  retained rows/enabled state, keyboard navigation and exact accepted IDs,
  reordered refresh, code/editor/save/delete, skipped summary, remote blocked
  preview/copy/cancel/create. Screenshots go to
  `algo-electron/tmp/user-script-read-actions-ui/`. API fixture behavior is
  explicitly renderer/input evidence, not a replacement for repository/IPC
  validation or real script execution evidence.

## Worker verification

Pinned Node 22.23.2 and repository pnpm were used.

1. `pnpm exec vitest run tests/shared/user-script-id.test.ts
   tests/components/user-script-list-reads.test.tsx
   tests/components/dataRefreshSurfaces.test.tsx
   tests/components/site-list-reads.test.tsx`: **4 files, 39 tests passed**.
   This includes existing stale-preview and site-binding regressions.
2. Scoped ESLint over the helper, three components and three new test files:
   **passed**, zero warnings. Prettier applied to owned files; product formatting
   was unchanged.
3. Backend complete test-type checking caught two new Testing Library queries
   using unsupported `exact` options. Those cancel queries now use anchored
   names. The callback lookup also uses ES2022-compatible reverse/find rather
   than ES2023 `findLast`. The final new helper/component run passed **2 files,
   19 tests**; complete `tsc -p tsconfig.tests.json --noEmit` passed. Final scoped
   ESLint and all eight owned source/test/CSS Prettier checks passed.

## Parent UI diagnostic handoff

The parent first actual UI run reached the final create-install action in both
viewports, then reported selector ambiguity: the partial button name also matched
the browser tab's close control. The test now uses the exact `安装脚本` name;
assertions and product behavior did not change. Parent preserved first evidence
at `tmp/a7b-user-script-lists-2026-12-04/ui-first-artifacts` and `ui-first.log`.
The corrected UI source was frozen and handed back for serialized execution.
Parent then reported **2/2 actual UI tests passed (8.5s)** in `ui-corrected.log`.
Parent inspected all four PNGs (wide/narrow list and blocked remote): reason text
wraps readably within bounds, stored enabled state remains, and copy/cancel are
visible. This is parent-executed evidence, not a worker native run.

No actual Electron UI/native/full/build suite or Git operation was executed by
this worker. Product and UI test source were reported stable to the parent for
serialized actual execution. Independent review and parent all/build/CI/tested-
tree gates remain required.

## Remaining verification boundary

The actual UI and screenshot review above close the renderer layout/input gate.
No implementation defect is currently known. Parent/independent review owns
final combined type/lint/full/native/build and integration acceptance before
advancement; the focused frontend and actual UI gates alone do not complete A7b.
