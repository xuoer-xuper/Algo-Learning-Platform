# CI and native input recovery (2026-12-03)

## Authorization and scope

The maintainer explicitly requests fixing the three failures discussed after
PR51: native dependency installation connect timeout, daily Tooltip empty-label
failure, and tab drag interruption. This is a bounded prerequisite within the
active phase-3 task, not authorization to merge/release/archive. Work uses branch
codex/ci-native-input-recovery from b4bb730; PR51 documentation stays separate.
Original D worktree and prior ignored evidence remain untouched.

## Known evidence and open questions

- CI47096322479 initial renderer-smoke failed in postinstall Electron rebuild /
  node-gyp with UND_ERR_CONNECT_TIMEOUT before test execution. Installed node-gyp
  uses Undici RetryAgent(maxRetries:3); verify exactly which error codes it retries
  before choosing an installation repair. Same-SHA failed-job retry passed.
- Local prepush daily wide/narrow failed empty-label assertions; unchanged targeted
  run reproduced. Later instrumented run and normal full gate passed. Those
  successes do not establish a cause. New diagnostic must capture delivered input
  and simultaneous tooltip state; no generic sleeps/hover retries/animation toggle.
- Original tab trace contains interleaved native/CDP input, lost capture, no
  finishDrag call, pointerup outside the source button, and stuck dragging state.
  TabStrip handles pointercancel but has no lostpointercapture cleanup. Test the
  actual loss behavior and independent normal ordering/auto-scroll contracts.

## Intended boundaries and ownership

- CI worker: exact installation retry boundary and meaningful controlled-failure
  tests, .github/workflows/ci.yml plus one focused scripts helper/test if needed.
  Preserve frozen lockfile, install/build scripts, integrity checks, final failure,
  and all CI tests. Retry only proven transient network errors with a finite budget;
  no generic test retry or silently succeeding install. No dependency changes.
- UI worker: TabStrip pointer lifecycle and tabStrip component regressions only,
  after reviewing original evidence. Parent owns real Electron validation.
- Parent: daily causal diagnostics, test harness input boundary if proven, task/
  spec/docs, serial native/full gates and final independent review coordination.
  Cap3 total, no recursive delegation. Implementation files have disjoint owners.

## Acceptance

1. Controlled baseline-negative and fixed-positive evidence for each chosen repair.
2. Existing actions/assertions, timeouts, retries and all fixtures preserved.
3. Full production/test types, lint, meaningful focused tests, test:all/UI and
   build:check with independent review. No skipped failures or hook bypass.
4. Explicitly distinguish causal repair, defensive resilience and unresolved
   historical provenance. Preserve all original failure and new diagnostic files.
5. Commit plan only after concrete changes/checks; normal commit/push and hosted
   CI follow the maintainer's approval and project Git rule. No merging/releasing.

## Maintainer clarification and final repair boundary

The maintainer subsequently confirmed moving the real mouse/window during the
failing tests and requested centered startup, promising no further movement.
No test process remained running at that point. Ordinary screenshot fixtures
have no stored position; only transparent pet fixtures choose a cursor-clear corner.
An earlier ignored diagnostic also moved windows deliberately and is now retired.
The permanent change calls center() before showing each ordinary fixture. No
user profile reset, pointer movement, native-ignore mode, Tooltip formatter,
animation, original assertion or timeout/retry change is shipped.

Controlled targeted WM_MOUSEMOVE into the synthetic window reproduced correct
Tooltip -> leave event -> hidden/empty label. A no-displacement routed input probe
also showed this process; its physical cursor samples changed externally, so it
is not evidence of an immobile cursor or the exact old failure provenance.
Centering plus quiet desktop passed the original daily wide/narrow and drag3/3.
The corrected interpretation is input interference supported by the user's direct
report and controlled mechanism, not a discovered chart-data mapping defect.

TabStrip unit regression before product change:3failed/19passed; fixed22/22.
Loss/cancel clears drag/RAF without submitting; new gesture resets stale click
suppression. Actual native capture-loss/next-gesture regression passes1/1.
CI transport proof: installed Undici RetryAgent calls once and fails on connect
 timeout; ECONNRESET control calls twice and succeeds. Synthetic pnpm child proves
old single attempt fails and bounded wrapper recovers; non-network errors and
exhausted retries remain failures. Independent/full checks are recorded below.

## Final local acceptance

- Independent cross-review: CI worker reviewed UI; UI worker reviewed CI and
  specifications. No unresolved blockers. Corrected diagnostic tail units to
  UTF-16 code units and moved the new native test firstWindow call inside try/
  finally so startup failures close the application.
- First test:all stopped at test typecheck because the new native case used
  findLast outside ES2022. Replaced it with filter().at(-1); no config widening.
- Full final test:all passed:247 Vitest files/4058 tests, coverage enabled, all
  actual Electron/DB/coach suites, docs/packaging/performance and UI19/19.
- The later startup-cleanup-only test change passed full test typecheck, scoped
  ESLint and the native capture-loss regression1/1 again. Production code stayed
  identical during this final correction. build:check passed with native binding
  externalization. Trellis manifests126/118 pass with3pre-existing size warnings.
- Normal fixture placement is explicitly reset before each show. Original failing
  wide/narrow daily and normal drag passed3/3; no original assertion was weakened.
- Evidence is retained under ignored algo-electron/tmp/ci-native-input-recovery-
  2026-12-03/, including first failures, controlled probes, review notes and logs.
- At the local-acceptance checkpoint the work was uncommitted. Subsequent
  normal work637c17b/hooks/push and PR52CI47129128148 passed. User authorized
  merging on2026-12-04; squash5c8b548 preserves testedtree852fb9c8, and
  PR8CI47277672200 passes247files/4058tests and UI19/19. No release or phase
  completion follows. Integration evidence is retained in the same ignored folder.
