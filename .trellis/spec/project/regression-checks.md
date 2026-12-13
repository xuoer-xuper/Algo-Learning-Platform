# Refactor Regression Checks

Project-specific checks learned during the phase 2 IPC review on 2026-11-04.
These extend the template quality rules without changing production contracts.

## 1. Scope / Trigger

Apply when moving IPC code, replacing channel strings with constants, changing
shared/main import boundaries, or testing lazy renderer routes.

A green scanner is not evidence of coverage if its file roots or recognized syntax
no longer match production. A passing assertion is not a passing test run if work
continues after the test environment is destroyed.

## 2. Signatures

- `tests/architecture/guards.mjs`: `countUnschemadIpc(text)` and
  `countIpcChannelLiterals(text)` return violation counts.
- `findDuplicateExportedTypes(sources)` checks top-level exported type/interface
  definitions using the TypeScript AST; re-exports are not new definitions.
- `node tests/architecture/check-architecture.mjs`: exits nonzero on a violation
  and identifies the failed rule and source path.
- Renderer tests: `afterEach(cleanup)`, `await vi.dynamicImportSettled()`, and
  `findBy*` / `waitFor` for observable page readiness.
- Typed IPC stubs: `vi.fn<typeof window.api.stats.getOverview>()`; resolved fixture
  values must match the actual preload-derived return type.

All command and source paths here are relative to `algo-electron/`.

## 3. Contracts

- The channel-literal rule scans both `electron/` and `src/`, including
  `src/preload/index.ts`. Moving an entrypoint must not remove it from the scan.
- The missing-schema rule recognizes `IPC_CHANNELS.DOMAIN.METHOD` and channel
  identifiers as well as historical string literals. A handler accepting payload
  parameters needs an inline schema tuple or the established `*Input` tuple.
- `src/shared/` must not import the Electron package or relative modules beneath
  the main-process `electron/` tree. Check static imports, re-exports, side-effect
  imports, and dynamic imports when adjusting this rule.
- A1 scans both `electron/` and `src/main/` for bare SQL. Only the old DB boundary
  and `src/main/db/` are unrestricted DB infrastructure; existing outside budgets
  remain ratchets. Do not accidentally exempt all new main services.
- Database modules (`electron/db/`, `src/main/db/`), `better-sqlite3` and
  `drizzle-orm` remain main-only. Renderer, shared and preload paths cannot import
  them directly, even while the directory migration is incomplete.
- Shared entity types have one declaration source. Main-process consumers import
  the shared type instead of copying an interface, even when both shapes happen
  to match. `CoachLlmConfig` is inferred from the shared schema; the renderer-facing
  read still removes `encrypted_api_key` at runtime.
- Vitest does not enable globals in this repository. Do not assume Testing Library
  installed automatic cleanup; register `afterEach(cleanup)` explicitly unless a
  documented shared setup already does so.
- A lazy-route container can exist while its page is still suspended. Await both
  import settlement and the page's visible loaded state before teardown. Wire all
  IPC reads made by that route and its mounted children.
- Nested lazy content needs another settlement after the action/read that mounts it.
  For the note route, settle the route, await the note-selection action in `act`,
  then settle MilkdownEditor/Crepe imports before asserting the editable body. A
  larger DOM polling timeout alone does not synchronize either module boundary.

## 4. Validation & Error Matrix

| Condition | Required result |
| --- | --- |
| Constant channel, payload handler, no schema | Missing-schema count increases; architecture check fails |
| Constant channel with `*Input` tuple | No missing-schema violation |
| Handler has no payload parameters | No missing-schema violation |
| String channel added to relocated preload | Channel-literal architecture check fails |
| Shared module imports `../../../electron/...` | Process-neutrality architecture check fails |
| Shared module imports shared constants | No process-neutrality violation |
| Raw SQL added under `src/main/services/` | Bare-SQL architecture check fails with the new path |
| Metadata query under `src/main/db/` | Allowed DB-infrastructure boundary |
| Shared/renderer/preload imports a DB module or native ORM package | Main-only database boundary check fails |
| A second exported interface/type defines an existing name | Exported-type uniqueness check fails |
| A barrel re-exports an existing type | No duplicate-definition violation |
| Lazy route reaches its loaded state and is cleaned up | No missing-API or environment-teardown errors |
| All assertions pass but Vitest reports an unhandled error | Test run fails; do not report the gate green |

## 5. Good / Base / Bad Cases

- Good: change scanner syntax and roots with the refactor, and prove the real
  runner rejects an injected violation at each affected boundary.
- Base: production sources pass unchanged and existing no-payload registrations
  remain exempt.
- Bad: test only the pure scanner with old string channels, omit the relocated
  preload from traversal, or hide unfinished lazy imports behind a fixed sleep.

## 6. Tests Required

- Extend `tests/architecture/guards.test.ts` when changing scanner behavior.
  Include a real-runner mutation that removes `getDetailInput` from a constant
  registration, literalizes a preload channel, or injects a shared-to-main import.
  Assert nonzero exit plus the intended rule and path, not just any failure.
- Add an AST-guard regression and a real-runner mutation when closing a duplicate
  type. Preserve tests that encrypted keys remain in storage but not renderer DTOs.
- Apply mutations to reads in an isolated subprocess, not to tracked source files;
  this keeps concurrent review and tests independent.
- For a new source root, inject a virtual file/directory through subprocess FS
  reads and prove the actual runner rejects forbidden SQL there; also include the
  allowed `src/main/db/` control and main-only import violations.
- For lazy route tests, assert loaded page content and no leaked mounted route
  before finishing. Use typed fixtures so return-shape changes fail typechecking.
- Run `pnpm typecheck`, `pnpm typecheck:tests`, `pnpm lint`,
  `pnpm exec vitest run tests/architecture/guards.test.ts tests/components/transitions.test.tsx`,
  and `pnpm test:all`. Coverage-enabled parallel execution is necessary to catch
  teardown races that a focused run can miss.

## 7. Wrong vs Correct

```ts
// Wrong: only the route shell is ready; lazy children may still run later.
await waitFor(() => expect(container.querySelector('.shell-route-settings')).toBeTruthy())
await new Promise((resolve) => setTimeout(resolve, 500))

// Correct: wait for the page and its initial read, then clean up every test.
afterEach(cleanup)
await vi.dynamicImportSettled()
expect(await screen.findByRole('heading', { name: settingsHeading })).toBeTruthy()
await waitFor(() => expect(themeSelector.hasAttribute('disabled')).toBe(false))
```

## Native Electron Interaction Tests

- Electron's `did-finish-load` is not acknowledgement that a MessagePort event sent by
  its handler has run in the renderer. Userscript document-idle smoke assertions must
  wait for the actual idle script sentinel before checking the exact execution order.
  Keep duplicate/stale-generation/order assertions; a page-load event or fixed sleep
  alone cannot establish completion of the asynchronous runtime phase.
- Chromium DOM focus is not native BrowserWindow activation. Wait for the window
  to be visible/focused and `document.hasFocus()` before keyboard assertions;
  focus the fixture window explicitly when the test requires keyboard input.
- Playwright CDP pointer input does not move the desktop cursor. A transparent
  fixture using native mouse forwarding must start fully on-screen away from the
  physical cursor, rather than mixing two pointer sources or moving the user's
  cursor. Keep `forward: true` and original hit-test assertions enabled.
- Observe capture state synchronously beside `setIgnoreMouseEvents` in the main
  process. A Node-side mirror updated after an async binding acknowledgement can
  regress to an older value when acknowledgements finish out of order.
- Pin that observation bug with a controlled delayed-acknowledgement regression,
  not a fixed sleep. Attach native state plus recent pointer/focus events on failure.
- These test-harness controls do not establish the exact cause of an old trace
  without event data, and do not replace cross-application/manual native-pointer
  testing. Do not solve intermittent failures by weakening assertions or retries.
- `tests/ui/native-input-diagnostics.ts` observes input only within synthetic test fixtures.
  Keep the renderer event buffer bounded and passive; hot-path listeners must not
  read layout/styles or introduce awaited IPC. Collect detailed geometry and native
  visible/focused/minimized/loading/cursor state only after the original failure.
- Preserve `finishDrag`'s receiver, arguments, exact returned promise, synchronous
  throw and rejection value. The observer attaches a rejection handler; it is not
  a general promise wrapper preserving unhandled-rejection reporting. The actual
  drag caller already handles rejection. Never invoke the original twice or retry
  drag completion from an observer.
- `rethrowWithNativeInputDiagnostics(error, sources)` captures renderer/native
  independently, attaches JSON before closing the fixture and rethrows the same
  original error even if collection, serialization or attachment fails. Bound hung
  diagnostic collection without changing test/assertion timeouts or retry policy.
- Behavioral tests cover buffer capacity, cleanup/reinstall, observer failure,
  promise/receiver identity and failed/hung attachment. Exercise serialized
  functions as Playwright evaluates them; passing direct-call unit tests alone
  does not prove a serialized function has no closed-over dependencies.

## Interrupted Tab Gestures and Fixture Placement

- A matching `lostpointercapture` is cancellation. Clear dragRef/UI/drop marker and
  stop edge-scroll RAF before releasing any remaining capture. A normal pointerup
  may synchronously report capture loss; it must still submit exactly once.
- Cancelled drags never call finishDrag. Suppress the release click after the drag
  threshold; clear stale suppression on the next primary pointerdown so a lost
  release click cannot disable the next deliberate activation. Other pointer IDs
  cannot cancel/commit the active gesture. Below-threshold clicks stay normal.
- Component tests cover loss/cancel, RAF stop, click recovery, other pointers,
  reentrant capture loss and unmount. Native UI regression releases actual browser
  capture, checks unchanged order/no finish call, then verifies the next drag.
- Ordinary screenshot fixtures call `center()` after loading and before showing
  each new window. They do not persist a position. Transparent pet fixtures retain
  their intentional on-screen cursor-clear placement and native forwarding test.
- On2026-12-03 the maintainer confirmed manually moving test windows during the
  earlier run. Mixed native/CDP input can clear a chart hover and interrupt drag.
  Keep the physical mouse/window undisturbed during native checks; restarting in
  the center is a fixture setup change, not a Tooltip formatter repair. Preserve
  the original NULL/date/value assertions and do not disable native input.
