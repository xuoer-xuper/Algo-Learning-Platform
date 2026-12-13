# A6b Site Toggle/Delete Native And IPC Implementation

2026-12-01. Managed C worktree, branch codex/drizzle-site-toggle-delete, base
fc34a528c24798567a51369fd631c1f1af12975c. This worker owns only the two new suites
and this report. Governing contract: project/drizzle-site-toggle-delete.md.

## Change Boundary

The approved native mutation conversion needs permanent actual-driver and IPC
boundary regressions. The worker adds tests/db/site-toggle-delete-native.test.ts
and tests/ipc/sites-toggle-delete-ipc.test.ts only. Product helpers, service
substitutions, independent original-SQL/service oracle and focused writes tests
belong to the core worker. Parent owns registration/exclusion, specifications,
global/native execution, Git and integration. All old native/A6a/IPC tests remain
unchanged; no production, dependency, ABI or configuration edit by this worker.

No recursive delegation, Git mutation, actual Electron/SQLite execution, fixture
cleanup or original D-drive access was performed by this worker. The original
feasibility artifacts and forensic recovery evidence remain untouched.

## Native Suite

Fifteen node:test groups import the real production helpers and singleton-backed
services, compared with the independently frozen original SQL/services. The
suite requires actual Electron RUN_AS_NODE and records runtime versions. It
creates a fresh contained case-* directory under tmp/site-toggle-delete-native,
rejects symbolic-link ancestors and verifies native realpaths. A fresh synthetic
initDbAtPath template is checkpointed and closed, then exclusively copied into
new fixture files so both comparisons retain identical migration-ledger values.
Every native handle closes and fixtures remain for inspection; no recursive
cleanup or user database is involved.

The groups cover:

- Exact native UPDATE3/DELETE1 argument count, order and reference identity;
  original result identity, property descriptors and safe-integer bigint fields.
- Actually matched empty/literal/whitespace/NUL/composed/decomposed/astral/lone-
  surrogate IDs; same-value/missing/NULL/undefined/builtin/tombstone/malformedJSON.
- SQL-zero deletion authorization versus stored1/2/-1/REAL/TEXT/BLOB flags;
  builtin toggling remains allowed. Raw instants, explicit undefined, malformed
  binding containers and signed64 overflow keep real native diagnostics.
- Both UPDATE OF targets, real credential FK cascade, sites-only notifications,
  IGNORE/FAIL/ABORT trigger effects, query_only and real readonly missing writes.
- Caller rollback, caught native savepoints, actual deferred-FK COMMIT failure
  for both mutations, credential restoration and no failed-scope notifications.
  Partial autocommit and synchronous reentrant/throwing listeners retain effects;
  listener observations are asserted outside the guarded callback.
- Closed/replaced/reopened singleton handles, explicit alternate connections,
  exact damaged-DDL diagnostics and four negative controls: Date encoding,
  reordered bindings, NULL shortcut and DTO-false deletion authorization.

Full raw table rows, storage classes, schema, counters, relevant PRAGMAs and
transaction state compare alongside outcomes, errors, events and execution
order. Only the documented missing-is_builtin damaged-DDL message spelling is
qualified after asserting both exact original/candidate messages, native class,
code and prepare stage. Ordinary error comparison remains exact. Synthetic
credential envelopes prove SQLite constraints/cascade only, not vault crypto,
password autofill, real credentials or live login.

## IPC Suite

Fifty-seven Vitest cases use the existing trustedSenderDouble, which delegates
payload validation to the real parser/schema while replacing sender validation.
They verify exact toggle/delete arguments and boolean results, refresh only
after true, no refresh after false/throw, no unrelated service calls or problem
notifications, and no handler-generated data topics. Strict object, boolean,
bounded ID and extra-argument failures occur before the service. Accepted raw
IDs include whitespace/NUL/lone surrogate and 200 Unicode code points without
normalization. No sites:update handler or exposed API appears.

Thrown identity is explicitly a local harness observation, not proof of actual
Electron serialization or sender authorization. Native authorization and data
effects are covered by the separate actual-driver suite, not mocked IPC results.

## Worker Verification And Retained Authoring Failure

All worker commands use installed Node22.23.2 without install or rebuild. Logs
are under algo-electron/tmp/ with the following .log/.exit stems:

- a6b-native-worker-production-type-first: complete production tsc --noEmit PASS.
- a6b-native-worker-test-type-first: retained FAIL TS2322. The deliberately unsafe
  Date-placeholder negative control did not satisfy the real Drizzle set type.
- a6b-native-worker-test-type-second: complete test program PASS after changing
  only that control to strict-valid new Date(1.25) encoding versus original raw
  1.25. No cast, suppression, relaxed compiler option or product fix was used.
- a6b-native-worker-scoped-lint-first and a6b-native-worker-format-first: both new
  TypeScript files pass scoped ESLint and Prettier.
- a6b-native-worker-ipc-first: UTC scoped IPC suite PASS57/57, no failures.
- a6b-native-worker-bundle-first and a6b-native-worker-bundle-syntax-first:
  esbuild and node --check PASS, compilation only, not native execution.

Frozen SHA256 values:

```text
site-toggle-delete-native.test.ts
9edfd1a9b8924ce23a72b0f49570bf8498b33321e27dba19178f0ab875010381
sites-toggle-delete-ipc.test.ts
3817c847010019d8d068a1176cc1050007b9e45617a8bf36b3b5d21774ebefd9
tmp/a6b-native-worker-first.bundle.mjs
3842116f851219c1c94a7ec3559c6b44e3baaf0080e8cad96f02be402314ca30
```

## Parent First Actual Native Result

After both sources froze, parent independently bundled and ran the dedicated
suite once. tmp/drizzle-a6b-native-first.log/.exit/.hashes.json records PASS15/15,
zero failures/cancellations/skips, exit0. The executable and bundle hashes stay
unchanged before/after; the parent's bundle matches the worker compile-only
bundle hash above. The worker inspected the log and rehashed both sources,
which remain unchanged. Parent reports the frozen source snapshot has859 files.

Runtime: Electron43.4.0, embedded Node24.18.1, ABI148, SQLite3.53.4. Retained fresh
fixtures: algo-electron/tmp/site-toggle-delete-native/case-0eb5ui. The log retains
exact missing-enabled and missing-updated_at equal messages and the qualified
old "no such column: is_builtin" / new "no such column: site_configs.is_builtin"
pair. No source repair or retry was needed for this first actual native run.

Independent complete-diff review and parent serial DB/full/UI/build gates,
normal hooks and hosted feature/integration CI remain separate acceptance gates
at this handoff. This report does not claim them complete, approve broader site
scope, release a version or complete the phase. Real-OJ/manual login acceptance
remains outside these synthetic tests.
