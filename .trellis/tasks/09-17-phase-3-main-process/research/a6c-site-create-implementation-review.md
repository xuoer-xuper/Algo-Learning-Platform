# A6c Site Creation Independent Implementation Review

2026-12-01. Active task09-17-phase-3-main-process, managed C worktree, branch
codex/drizzle-site-create, base1d9b09308709f840ccda51f2a3b4cdfac67cc0ab.
Reviewer owns only this report. No source/test/spec/config edit, Git operation,
dedicated Electron/native/global execution, install/rebuild, cleanup, original
D-drive access or recursive delegation was performed by this reviewer.

## Status: No Blocking Implementation Finding

The frozen implementation matches the accepted seven-section
.trellis/spec/project/drizzle-site-create.md and exact feasibility candidate.
Independent full production/test typechecks, full project ESLint and UTC focused
regressions pass. The first parent-executed permanent actual-native suite and
subsequent actual DB gate also pass. Parent may proceed with full/UI/build and
hosted acceptance; this review does not claim those later gates, release or
phase3 complete.

## Findings (Fixed)

- No implementation defect required a reviewer source edit. This report is the
  only reviewer-authored tracked file.
- The core worker's first test typecheck found two errors from a throw-only
  getter inferred as void. Its explicit get name(): string annotation fixes the
  test typing without changing product behavior or weakening an assertion.
  The failed log/exit2 remains retained; final complete programs pass.
- The parent's first permanent provenance comparator reported a CRLF/LF
  difference. Normalizing source newlines in that read-only comparator preserves
  token comparison; no oracle/product rewrite was used to make it pass.
- The reviewer's first provenance runner invocation accidentally supplied an
  extra node argument to a wrapper which already launches Node. That produced
  MODULE_NOT_FOUND/exit1 before the verifier ran. A uniquely named corrected
  invocation passes; both logs/exits remain. It was not a product/test failure.
- Parent addressed two nonblocking documentation findings: the native owner
  report now explicitly limits initDbAtPath evidence to the legacy-only test
  initializer, and DB/IPC test READMEs enumerate111 focused/15 native/112 IPC
  coverage without implying default safe startup or real sender/transport proof.
  Reviewer read and confirmed those documentation corrections.

## Findings (Not Fixed)

- No unresolved product/test blocker. Frozen030/default/view limits and the
  accepted construction/trigger/internal-FK-plan costs remain explicit design
  qualifications, not problems silently repaired by widening this slice.
- Parent full/UI/build, ordinary hooks and feature/integration CI are
  still acceptance obligations at this review checkpoint. No release, phase
  archive, main/dev integration or approval of later site queries follows.
- Actual-registration IPC uses the existing sender double with the real payload
  parser and mocked repository. Local object/error identity is not native IPC
  serialization or sender authentication; no vault/login/real-OJ acceptance is
  implied. Native fixtures use initDbAtPath, the unchanged legacy-only test
  initializer, not production asynchronous migration/recovery initialization.

## Actual Scope And Provenance

The two production declarations CreateSiteValues/prepareCreateSiteInsert match
the frozen candidate after imports/comments/formatting. The helper eagerly
prepares on the supplied native handle, carries exactly fourteen SQL-wrapped
placeholder occurrences in original order and projects sixteen schema-order
targets. Aliased builtin0/deleted_atNULL remain SQL literals. There is no Date
encoder, schema mutation, private API, raw INSERT escape, default/conflict
policy, SELECT-after-write, cache, transaction or lifecycle ownership.

crud.ts changes only its helper import and createSite prepare/run expression.
Acquisition, one clock, id || UUID, eager preparation before payload getters,
five optional conditional second reads, original JSON.stringify expressions,
ignored RunResult, unconditional sites event and captured return all remain.
No isBuiltin read or post-event input read is introduced. Both now occurrences
retain the original captured value/reference. Both lists, update/two seeds,
A6a/A6b, mapper/types/import/security/IPC/preload/UI/schema/history/recovery and
version remain outside this conversion.

Permanent site-create-oracle.ts independently retains the old SQL and complete
original create/import functions. Type-only source imports do not generate
expected values. The reviewer independently repeated the permanent declaration
verifier: both production declarations and all four original oracle declarations
match the provenance-backed frozen originals. Git-base provenance itself was
verified by the parent during feasibility, not by a source-text unit assertion.

Independent C-only protected accounting confirms:

- Four core hashes match tmp/drizzle-a6c-core-source-freeze.json.
- Of859 original product/config/test files,856 remain byte-identical. Reversing
  only the approved exact edits in crud.ts, tests/verify.mjs and vitest.config.ts
  reproduces the original hashes under their original newline convention.
- Prior70 protected entries reconstruct exactly:65 unchanged and5 with only
  previously approved overlays. A6c adds only its native exclusion to that
  protected overlay; no old assertion/observer/scanner allowance is introduced.
- All864 entries in tmp/drizzle-a6c-final-gate-source.json match after independent
  checks; both native/IPC frozen hashes and five first-native artifact hashes
  also match. The reviewer did not use Git or inspect the original D worktree.
- All397 entries of the retained first permanent native inventory match their
  sizes/hashes/mtimes using byte reads only, not a SQLite connection. Parent
  separately owns prior recovery/feasibility/D62 protection and reports it exact.

Registrations are narrowly scoped: add the focused suite once to DB Vitest,
add the dedicated native suite once to runElectronNodeTest, and exclude exactly
that native path from ordinary Vitest. The generic runner/old tests remain
unchanged. The new IPC suite is included by the existing Vitest glob. Parent
docs and architecture22 checks pass; main-only DB boundaries and source-text
test restrictions remain enforced.

Selected frozen SHA256 anchors:

```text
site/create.ts
72c5cf06faad3e74c99b58d87e1a697322fb0cba4bcbc2cecdc609e77cbc93d6
site/crud.ts
405d10cefabb1b15f719a5aa04d7e06f34c731856dd0f9dfcadd65555c734bcc
site-create-oracle.ts
793aa4932ad4908aee4d2cb921a1c439c4f2483ae3d330739147e55701a604a5
site-create-writes.test.ts
406c9a5fdcc1714f4eafa561ac8265852efc491c65406ef838dff0328be5e8c7
site-create-native.test.ts
e304418b8da6b1a9bc521f5dbaf07342f2d729fe99fd0cae8a4c4029186df3da
sites-create-ipc.test.ts
767472b4143350e1683f727e097b7d500ff39601303b9794b5a4352aaf5efbe3
parent first native bundle
609fd27b4e538bbc28e0d9d7c8fd238f30668454c284b064c5034cf880eb2129
```

## Permanent Behavioral Review

The111 focused tests execute the production helper/create service and actual
confirmImportSites against the independently frozen originals. Full snapshots
compare rows/schema/storage/counters, returned values/errors, traces and topics.
The operation capture rethrows assertion failures; guarded subscribers collect
observations which are asserted outside callbacks. Raw diagnostic values use
Reflect.apply/descriptors, not production casts or widened public inputs.

Coverage includes exact preparation/binding/result reference identity, every
original fault/getter stage, conditional UUID, truthy enabled, five optional
double reads, omitted/empty/nullish fields, JSON undefined/toJSON/cycles/bigint,
late serialization errors preceding native binding, prepare mutation and
captured return after listener mutation. Successful native writes with controlled
undefined/throwing-result getters preserve event/return without result access.

Actual import coverage verifies duplicates/IGNORE/partial errors, ignored
incoming builtin flag, stored builtin overwrite refusal, successful custom
overwrite and corrupted stored-JSON guard failure. The outer id/includes
evaluation still throws outside the create catch; an inner create-id failure is
caught and later input proceeds. No broad catch-all or policy rewrite occurs.

Native and focused suites preserve BEFORE/AFTER fields, IGNORE0 success/event,
FAIL retained audit versus ABORT rollback, native readonly/query_only, repeated
and closed handles, alternate/current replacement and reopen. Transactions wrap
actual completion. The native deferred-FK case explicitly records callback return
while still inTransaction, then asserts native COMMIT failure, rolled-back rows
and no topics. Reentrant listeners see outer/nested state and cannot change the
outer captured ID; throwing listeners do not reject a completed write.

The112 new IPC tests import real registerSitesIpc plus the unchanged real
parseIpcArgs/schemas through trustedSenderDouble. Create preserves exact return,
refresh-after-success even for diagnostic false/0/undefined, service error before
refresh, and refresh error after service. Strict mandatory/optional fields,
extra/positional rejection, all actual Unicode-code-point/count bounds and
explicit optional undefined remain. Confirm-import preserves ordered
service/refresh/notify, result envelope/extra output keys,50-item bounds and
sanitized failures. No sites:update registration/preload API is introduced.
These are wiring/schema tests, complementary to actual-service/native tests,
not end-to-end sender/transport/database acceptance in one process.

## First Actual Native Evidence

Parent owns the first permanent actual Electron execution. The reviewer read
tmp/drizzle-a6c-native-first.log/.exit/.hashes.json and source/meta evidence:
15/15 node:test groups PASS, no failures/cancellations/skips, exit0. The parent
bundle equals the worker's compile-only bundle; executable/bundle hashes remain
unchanged before/after. Actual runtime is Electron43.4.0, embedded Node24.18.1,
ABI148 and SQLite3.53.4 with installed better-sqlite3 13.0.3.

Fresh synthetic fixtures use a contained, non-link, exclusively copied and
closed/checkpointed template initialized by legacy-only initDbAtPath. Both sides
therefore retain equal legacy history/initial timestamps; no production safety
initializer/recovery equivalence is claimed. The final all-closed assertion
passes and fixtures remain at tmp/site-create-native/case-ih7eVm,397 inventory
entries. No fixture was deleted, resolved, retried or opened by this reviewer.

All sixteen NEW columns/storage classes and exact native result/errors/vectors
are compared. Native matrix includes raw IDs/instants, all serialized fields,
binding containers, Symbols/overflow and competing invalid values, safe integer
mode, native constraints/trigger/COMMIT and actual import. Controlled
clock/UUID/getter/result seams are named as controlled rather than attributed
to native RunResult behavior.

Eight unsafe contrasts distinguish Date1.5-to1, undefined-default replacement,
missing key, conflict-ignore, selected ID, changes-gated event, schema-order
bindings and extra bound0. Comparisons use results or persisted state, not SQL
spelling/vector differences alone. Both container-order/extra-zero alternatives
must successfully write different cells; the explicit zero control preserves
the independently expected builtin/time-cell difference. IGNORE's tail contrast
is controlled after an actual native IGNORE, not a real changing-result claim.

All six qualified-DDL cases print both outcomes without message normalization:
changed default gives old73/newNULL; missing deleted_at and a view omitting it
permit old write but reject candidate preparation; missing name/login field
produce identical native prepare errors; complete-field INSTEAD OF view matches.
This retains the accepted frozen030 limit rather than expanding schema support.
Performance is not rerun or generalized by these permanent tests; the accepted
construction,16-column trigger spool and45vs78/internal-FK-plan disclosures stay.

## Independent Verification

Pinned Node22.23.2 and UTF8; test TZ=UTC. Independent commands from algo-electron:

```text
node node_modules/typescript/bin/tsc --noEmit
node node_modules/typescript/bin/tsc -p tsconfig.tests.json --noEmit
node node_modules/eslint/bin/eslint.js . --report-unused-disable-directives --max-warnings 0
node node_modules/vitest/vitest.mjs run tests/db/site-create-writes.test.ts tests/ipc/sites-create-ipc.test.ts tests/db/site-toggle-delete-writes.test.ts tests/db/site-detail-reads.test.ts tests/db/site-detail-callers.test.ts tests/ipc/sites-detail-ipc.test.ts tests/ipc/sites-toggle-delete-ipc.test.ts tests/shared/dataEvents.test.ts tests/db/dataChangeNotifications.test.ts tests/ipc/mainRouterRemainingRegistrars.test.ts
```

Both complete strict programs and full-project ESLint exit0. Focused output
contains9 actual files/503 tests PASS:111 create,112 create IPC,93 toggle/delete,
57 detail reads,17 detail callers,34 detail IPC,57 toggle/delete IPC,11 shared
events and11 DB notifications. The final requested registrar filter does not
exist and contributes no tests; it is not counted as coverage or a passing file.
No unhandled error is reported. Unlike feasibility baseline lint, full lint now
covers the new production and permanent TypeScript tests.

Logs/exits: tmp/drizzle-a6c-final-review-types-first,
tmp/drizzle-a6c-final-review-testtypes-first,
tmp/drizzle-a6c-final-review-lint-first and
tmp/drizzle-a6c-final-review-focused-first with .log/.exit suffixes.
Permanent provenance passes in tmp/drizzle-a6c-final-review-provenance-corrected;
the initial wrapper error remains in tmp/drizzle-a6c-final-review-provenance.
Core's original two getter type diagnostics remain in
tmp/drizzle-a6c-core-testtypes-first.log/.exit2. Parent's comparator first failure
and normalized success remain in tmp/drizzle-a6c-permanent-provenance-first and
tmp/drizzle-a6c-permanent-provenance-lf. No failures were overwritten.

Final review recommendation: no blocker to parent serial acceptance on the
frozen864-source tree. Keep old tests/proof and exact schema/service/security
boundaries; complete remaining full/UI/build, ordinary hooks and hosted CI before
integration. At most3 agents, no recursive worker or additional native runner.

### Parent DB Gate Addendum

Before this report closes, parent actual pnpm DB first run also passes, exit0:
tmp/drizzle-a6c-db-first.log/.exit. Reviewer inspected the log:52 Vitest files/
1773 tests, native repository93, A6a10, A6b15, A6c15 and native notes app48 all
pass. The reviewer independently rehashed all864 final source entries afterward:
unchanged. The parent starts actual ALL next; full/UI/build/hooks/hosted results
are not yet asserted here. No source repair, old-test change or native retry was
needed for this DB acceptance.
