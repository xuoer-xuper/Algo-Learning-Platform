# A6c Site Create Native And IPC Implementation

2026-12-01. Managed C worktree, codex/drizzle-site-create, integrated base
1d9b09308709f840ccda51f2a3b4cdfac67cc0ab. Governing contract:
project/drizzle-site-create.md. This worker owns only the two new suites and
this report; the core worker owns helper/crud/oracle/focused tests, and parent
owns registration/exclusion, global/native gates, Git and integration.

## Scope

- Added algo-electron/tests/db/site-create-native.test.ts, fifteen node:test
  groups using actual production helpers/services and the independent oracle.
- Added algo-electron/tests/ipc/sites-create-ipc.test.ts,112 Vitest cases using
  actual registerSitesIpc and the existing real-parser sender double.
- Added this report. All old tests, product/config/dependencies, prior proof
  artifacts and original D work remain untouched by this worker. No recursive
  delegation, Git action, native execution, install/rebuild or cleanup occurred.

This closes the new create slice's permanent native and registered-IPC test gap
without widening public types, moving validation, modifying import policy,
changing frozen030, or claiming phase/release completion.

## Native Design And Coverage

The suite requires actual Electron RUN_AS_NODE and records the runtime. Its
fresh tmp/site-create-native/case-* directory has checked containment, native
realpaths and non-link ancestors. A fresh real initDbAtPath template is seeded,
checkpointed, closed and exclusively copied into unique fixtures. This keeps
the true legacy migration ledger and identical initial timestamps in both sides
of each comparison. This is the unchanged legacy-only initDbAtPath test
initializer, not the default asynchronous Drizzle startup/recovery initializer;
these fifteen groups do not certify that separate safety path.
Damaged-DDL diagnostics alter only their own already-initialized synthetic
fixture. Handles close, an all-closed assertion runs, and fixtures are retained.

Permanent groups cover:

- Fourteen raw native bindings in original order, both now references identical,
  exactly one eager prepare/run, native result identity/descriptors/safe-integer
  rowid, complete16column rows/storage classes, literal builtin0/deletedNULL.
- Literal/Unicode/surrogate/NUL/raw IDs, all serialized fields, extreme/null/
  undefined/BLOB/bigint/raw time, native arrays/objects, signed64 overflow,
  combined constraints and first-invalid binding/error priority.
- Captured JS ID rather than selected stored encoding, enabled truthiness,
  unread isBuiltin, builtin/duplicate primary-key failures and prior autocommit.
- Actual BEFORE/AFTER NEW-field audits and IGNORE0/FAIL/ABORT partial effects,
  unconditional IGNORE0 sites notification/return, query_only and real readonly
  write attempts, plus exact native thrown object observation at prepare/run.
- Caller commit/rollback/caught native savepoint and actual deferred-FK COMMIT
  failure after the callback returned, with original transaction notifications.
  Reentrant listeners observe rows synchronously and cannot change captured ID;
  guarded exceptions do not reject a completed write.
- Eager prepared reuse, closed prepare/run, uninitialized service, replacement/
  reopen and explicit alternate handle. Actual confirmImportSites retains
  duplicate/builtin refusal and IGNORE0 imported count without a policy rewrite.
- Six explicit frozen030 qualification diagnostics and eight behaviorally
  divergent unsafe controls, described separately below.

The controlled getter/clock/UUID/undefined-result/throwing-result seam group is
explicitly named controlled. It also performs real writes but does not label
injected functions or result getters as native behavior. The complementary
core focused suite owns all stage sentinels, optional falsey/second reads,
serialization hooks/failures and pure early-payload/cached-getter/nullish-ID
controls. No injected result/error is confused with an ordinary native object.

Each paired observation compares full tables/schema/storage classes/counters/
PRAGMAs, outcomes/errors, native vectors/results, trace and sites events. Tests
rethrow AssertionError instead of accepting matching harness failures as parity.
Guarded callback observations are asserted outside callbacks. Explicit undefined
is never hidden by a default parameter in diagnostic clock handling.

## Qualification And Unsafe Controls

Changed deleted_at DEFAULT73 produces old73/newNULL. Missing deleted_at and a
view omitting it allow old insertion and reject the candidate at preparation.
Missing name/login_url_patterns_json fail identically. The complete-field
INSTEAD OF view retains equal outcome/audit. Tests assert exact native error
class/code/message/stage and print both outcomes; they never normalize errors
to imply universal schema/view equivalence. Ordinary comparisons remain exact.

Eight unsafe contrasts reject Date1.5-to1 encoding, undefined-default replacement,
missing placeholder key, conflict-ignore, selected rather than captured ID,
changes-gated IGNORE event, ordinary schema-order container bindings and extra
bound builtin0. Contrasts compare outcome or persisted state, not SQL spelling
or a different clock. Both schema-order and extra-zero controls must actually
succeed; the latter asserts exact independent builtin/time-cell differences.
The IGNORE event contrast uses actual native IGNORE plus a deliberately controlled
tail, not an assertion that a real native result contains changing getters.

These tests do not repeat the accepted performance benchmark, promise equal
SQLite internal work, or undo the accepted trigger-spool/frozen030 qualifications.
No actual secrets, vault encryption, autofill/login or real-OJ claims are made.

## Registered IPC Coverage

The112 cases import real registration and the real payload parser/schemas via
trustedSenderDouble. They cover omitted isBuiltin, mandatory fields, actual
code-point maxima and over-limit input: ID/name200, home4096, domain32x253,
patterns64x512, selectors32x512, cookie/adapter64. Every optional field preserves
explicit undefined; empty optional arrays remain valid. Extra fields, positional
arguments, missing/malformed types and excessive collection sizes reject before
service. Accepted IDs are not trimmed or normalized.

Create returns its service value unchanged and refreshes after every successful
return, including deliberately malformed false/0/undefined seam returns. A
service exception skips refresh; refresh failure propagates after service
success. No unrelated service, problem notification or handler data event occurs.
Confirm-import preserves the result envelope and extra output keys, ordered
refresh then notify, bounded50site/overwrite arrays and sanitized failure envelope
at service/refresh/notify. No sites:update handler/preload API is introduced.

Mocked error/object identity and malformed-return diagnostics are local harness
observations, not actual transport serialization, sender trust or storage proof.

## Worker Checks And Freeze

Installed Node22.23.2, explicit UTF8, no dependency operation. All checks pass on
their first execution; no failed authoring/type/lint/IPC attempt was discarded.
Two final assertion-only native edits (object-row narrowing and all handles
closed) were followed by the final full test typecheck and scoped lint/format.

Logs under algo-electron/tmp/, with .log/.exit suffixes:

- a6c-native-worker-production-type-first: complete production program PASS.
- a6c-native-worker-test-type-first and -test-type-final: complete test program PASS.
- a6c-native-worker-lint-first and -lint-final: both new files scoped ESLint PASS.
- a6c-native-worker-format-final: both new files Prettier check PASS.
- a6c-native-worker-ipc-first: UTC actual-registration IPC112/112 PASS.
- a6c-native-worker-bundle-first and -bundle-syntax-first: esbuild/node--check
  PASS for tmp/a6c-native-worker-first.bundle.mjs, compilation only.

Frozen SHA256:

```text
site-create-native.test.ts
e304418b8da6b1a9bc521f5dbaf07342f2d729fe99fd0cae8a4c4029186df3da
sites-create-ipc.test.ts
767472b4143350e1683f727e097b7d500ff39601303b9794b5a4352aaf5efbe3
tmp/a6c-native-worker-first.bundle.mjs
609fd27b4e538bbc28e0d9d7c8fd238f30668454c284b064c5034cf880eb2129
```

## Parent First Actual Native Result

Parent independently bundles the frozen source and runs the dedicated suite
once: PASS15/15, zero failures/cancellations/skips, exit0. Evidence is
algo-electron/tmp/drizzle-a6c-native-first.log/.exit/.hashes.json. The parent
bundle hash matches the compile-only609fd27b value above, and both executable
and bundle remain unchanged before/after. Runtime is Electron43.4.0, embedded
Node24.18.1, ABI148 and SQLite3.53.4. This worker inspected those logs and rehashed
both test sources: unchanged; no source repair or native retry was necessary.

Fresh fixtures remain at algo-electron/tmp/site-create-native/case-ih7eVm.
Parent reports397 retained closed fixture entries, five frozen native artifacts
and the final864source snapshot unchanged. The log records both exact native
outcomes for each of the six DDL qualifications. Actual behavioral assertions
also pass for original/candidate table values, runtime constraints/transactions,
eight unsafe controls and all-closed handle accounting.

## Acceptance Boundary

No worker actual-native execution has occurred. Independent implementation
review, parent serial DB/full/UI/build gates, ordinary hooks and hosted
feature/integration CI remain separate acceptance requirements at this handoff.
The dedicated first native pass does not claim those gates complete or approve
broader site/phase/release work.
