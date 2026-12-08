# A7g Transactional Legacy Claim: Final Implementation Review

Date: 2026-12-07. Reviewer: `/root/a7g_design_check` (`trellis-check`).
Baseline: `b84538507edfb830eb51d9072419ca83f65aafa5`.
Workspace: the managed `release-2-0-1/Algo-Learning-Platform` checkout.

**Decision: FINAL_GO for the permanent A7g implementation.** No unresolved
implementation or test findings were identified. This independent whole-slice
review does not certify the parent's subsequent all/UI/build, push-hook,
feature CI, squash-tree or integration CI gates. Those remain required before
final acceptance of this slice.

## Findings (fixed)

None. The reviewer changed no production, test, runner or configuration source.
Reviewer outputs are this report and ignored audit/snapshot evidence.

The author had already corrected a negative-control expectation and added
`assert.ok(copy)` before dereferencing the local-copy lookup in the caller test.
Both corrections were included in this review and the passing checks below.
Their original diagnostics remain preserved; they are not reviewer fixes or
unresolved product defects.

## Findings (not fixed)

None. No additional design decision, public-interface change, module-boundary
change or out-of-scope repair is recommended from this review.

The accepted feasibility cost and supported-schema qualifications still apply.
The finite evidence does not establish universal performance parity or
arbitrary damaged-schema compatibility. Real registered callers with controlled
dialog, network and sender dependencies do not replace actual-window/security
acceptance.

## Review scope and findings

Reviewed the complete permanent helper, mutation wrapper, independent original
oracle, focused tests, native suite, real-caller suite, runner/config changes
and all four README additions against the activated
`.trellis/spec/project/drizzle-user-script-transactional-claim.md`, related
backend/shared/project specifications and the active task artifacts.

- The production change remains confined to the two ordinary UPDATE queries in
  `updateScriptWithLegacyClaim` plus its dedicated explicit-handle query module.
  The standalone `claimLegacyScriptIdentity` native UPDATE OR IGNORE and every
  other mutation body remain unchanged.
- The complete current wrapper matches the approved candidate text. The helper
  matches the approved proof helper with only the two required relative import
  depths changed. Helpers use the supplied native connection and public Drizzle
  APIs, preserve raw parameters and the native RunResult identity, and add no
  clock, event, transaction, lifecycle, validation or catch policy.
- Namespace short-circuit and getDb/transaction-construction errors retain
  their original boundaries. Claim preparation precedes clock 1; strict
  numeric changes gating precedes all content getters. The 17 explicit ordered
  double reads, ignored four settings, empty-patch rollback, separate clock 2,
  original namespace predicate and selected-only SET targets remain intact.
  Notifications are held through the real outer commit/savepoint boundary.
- The complete independent oracle function has the same normalized AST as the
  saved original wrapper, and both original SQL template byte strings match.
  It does not reuse the candidate field selector or predicates. The saved
  baseline source SHA-256 also matches its recorded provenance.
- Focused differential tests cover selected/sparse/full fields, raw row and
  child preservation, getter and native binding order, strict one-read changes,
  error boundaries, native constraints and meaningful trigger behavior.
  Eight causal controls distinguish empty-success, early getter, merged clock,
  loose claim/content changes, missing namespace, all-column SET and reordered
  raw bindings. The last control demonstrates different stored values even
  when both statements report success.
- The permanent native suite was inspected in full. It exercises all selected
  fields, all 27 parent columns and four populated child families, real deferred
  COMMIT failure after callback completion, nested rollback/commit behavior,
  notification isolation, query_only/readonly and connection replacement/reopen.
  Existing saved results were inspected; no native process was rerun and no
  retained fixture database was reopened during this review.
- Actual production installer, file persistence, registered local/remote import
  and UserScriptUpdateService paths were inspected. The caller suite exercises
  those routes with actual repository persistence. It distinguishes parent,
  resource, state and outer COMMIT rollback; new versus reused destination
  handling; selected-source/same-path/shared-reference/unmanaged protection;
  remote stage/registry retry and refresh ordering. The service's independent
  checking/available/error writes remain observable outside the installer
  transaction and are not incorrectly asserted to roll back with it.
- The native suite is added to the existing serialized DB/all runner and is
  excluded by exact filename from Vitest. The focused suite is added to the DB
  list and both focused/caller files remain covered by ordinary all/core test
  discovery. No old assertion, discovery rule or test exception was weakened.
  The four README entries and activated project spec accurately describe the
  implementation; no further specification change is needed for this slice.

## Verification

All commands below ran with the existing pinned Node 22.23.2 installation, from
the package through the parent's evidence runner. No install, rebuild or ABI
change was performed. The evidence prefix is
`algo-electron/tmp/a7g-transactional-legacy-2026-12-07/`.

| Check | Result | Evidence |
| --- | --- | --- |
| Production TypeCheck: `tsc --noEmit` | PASS, exit 0, 9.346 s | `review-types-production-first.json/.log` |
| Complete tests TypeCheck: `tsc -p tsconfig.tests.json --noEmit` | PASS, exit 0, 15.916 s | `review-types-tests-first.json/.log` |
| Full ESLint: `eslint . --report-unused-disable-directives --max-warnings 0` | PASS, exit 0, 29.711 s | `review-lint-first.json/.log` |
| Related Vitest combination | PASS, 14 files / 255 tests, exit 0, 9.026 s | `review-related-vitest-first.json/.log` |
| Independent source/provenance audit | PASS | `review-source-audit.mjs/.json` |
| Exact runner/config/README additions | PASS | `review-registration-audit.json` |
| Saved parent actual Electron native execution | PASS, 9 tests / 77 tracked handles closed | `permanent-native-absolute-first.json/.log` |

The related combination includes the new 76 focused and 39 caller cases plus
existing identity migrations/repository, runtime migrations/repository,
notifications/dataEvents, registered IPC, create/update caller, import, remote
installer and UpdateService suites. The new caller run reports all 39 tracked
handles closed. Exact command arguments are retained in the result JSON.

The saved native run used Electron 43.4.0, embedded Node 24.18.1, ABI 148 and
SQLite 3.53.4. The child exited 0 in 1.904 s. The initial relative executable
launch failed with WinError2 before any child execution; the original launch
diagnostic is retained, and the first actual absolute-path child passed.

Independent baseline hashing checked all 1,242 original non-Trellis files:
1,235 remain byte-identical, exactly the seven approved existing files changed,
and none are missing. Reversing the exact additions to the six runner/config/
README files recovers their baseline SHA-256 values. The complete original
mutation source is recovered by reversing only the approved wrapper and import
changes. No Git command was used for this audit.

The earlier 418-input freeze applies to its already accepted feasibility run.
It was not reapplied to authorized permanent product/test changes or rewritten
to hide those changes.

## Frozen review inputs and handoff

`review-source-snapshot.json` contains exactly **12** repository-relative file
keys and SHA-256 values in the shape `{"files":{"algo-electron/...":"sha256"}}`:
the seven changed existing files and five new helper/oracle/test files. Its
SHA-256 is
`36e6399221c60ee3c92d677a15dedf8acae4571ed4910a65bf763b20c6e83ca0`.

The native key is
`algo-electron/tests/db/user-script-legacy-claim-native.test.ts`.
The final caller narrowing correction is included in the snapshot.

The parent may freeze these inputs and proceed to its serialized all/UI/build
and exact local/remote acceptance sequence. Changes to these inputs require a
bounded assessment of affected evidence rather than silently reusing this
review. This reviewer performed no Git mutation, native/UI execution, original
workspace access or profile/retained-database operation.
