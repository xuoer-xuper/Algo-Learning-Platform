# A6a Site Detail Native And IPC Implementation

2026-11-29. Governing boundary:
`.trellis/spec/project/drizzle-site-detail.md`, following the accepted native
feasibility and independent design review. This worker implements only the new
dedicated native regression and focused IPC suite. Production/oracle/focused
read/caller changes belong to the core worker; runner/config, original-source
accounting, serialized execution and acceptance belong to the parent.

## Files Changed

- `algo-electron/tests/db/site-detail-native.test.ts`: ten top-level actual-native
  groups using the real lifecycle, helper, public service and independent old
  SQL/mapper oracle.
- `algo-electron/tests/ipc/sites-detail-ipc.test.ts`: 34 focused IPC cases using
  the existing Electron and trusted-sender test doubles with real input schemas.
- This implementation report only. No product, old tests, runner/config,
  recovery, schema, shared types, credential policies or original D worktree
  edits were made by this worker.

## Native Coverage And Evidence Boundary

The native suite requires the actual Electron RUN_AS_NODE runner and package
working directory. It creates a fresh immediate child of
`algo-electron/tmp/site-detail-native`, rejects symbolic-link ancestors and
checks its real parent. `initDbAtPath` supplies the genuine frozen030 schema and
legacy migration ledger. All file databases are synthetic and retained after
closing; the suite prints their evidence path. It does not remove old fixtures,
read a user database or touch the preserved recovery incident evidence.

Raw helper and public service reads are compared to the core worker's frozen
original SQL/mapper oracle. Native prepare/get proxies preserve the receiver,
argument references and driver results. Each comparison asserts exactly one
prepare and one native get, except deliberately injected prepare faults or a
closed native handle, which have no get. Each get receives exactly one original
argument, including explicit undefined; the comparison helper has no default
input parameter. The suite compares result/error branches, raw16/DTO13 own key
order, values, descriptors, object prototypes, JSON inputs and execution stages.

Before/after snapshots cover site rows, actual schema/legacy ledger, native
change counters, transaction/open state and key PRAGMAs. Read-time guards reject
exec/PRAGMA/transaction/backup/close/safe-integer configuration changes, clocks
and data-change events. Controlled prepare/get/JSON sentinel tests separately
pin identical Error, object and undefined exceptions; those controls are not
presented as real native error causes.

The ten groups cover:

1. Full raw and DTO shape, all six JSON evaluation positions, string-array
   filtering with duplicate/blank retention, optional own undefined keys and
   nullish versus empty text.
2. Empty, whitespace, Unicode, NUL, lone-surrogate, composed/decomposed,
   SQL-looking, numeric, signed64 and BLOB identities; missing/NULL/undefined,
   malformed native containers, nonstring inputs and overflow diagnostics.
3. All three discarded timestamp columns across integer, fractional, out-of-Date
   numeric, maximum REAL, TEXT, BLOB and signed64 values with default-safe-integer
   mode both off and on. No Date decoder is permitted.
4. Strict numeric booleans, including false for 1n; every JSON field across
   arrays/scalars/empty/malformed/BLOB/number values and combined corruption in
   original first-error order.
5. Exact controlled prepare/get/parse exception identity and synchronous stages.
6. Query-only reads, a separate real readonly helper handle and public service
   visibility inside caller transactions/savepoints and after rollback.
7. Closed helper failure, uninitialized public lifecycle failure and reopened
   replacement/original databases without cached handles or rows.
8. Actual missing-table/predicate-column preparation errors and all three
   projection-only timestamp removals. Error identifier wording is excluded
   only for the approved damaged-table/predicate comparison. Removed timestamps
   explicitly print a qualification: old SELECT-star/DTO can succeed while the
   explicit full projection fails. This is not claimed as arbitrary-DDL parity.
9. Native negative controls for each timestamp Date decoder, Number(1n) boolean
   conversion, JS input-ID substitution and an extra projected native binding.
10. The actual confirmImportSites stored built-in guard rejects a schema-valid
    forged overwrite, retaining stored credential domains/home/login data and
    all database state without data-change events.

The unreachable fake-found-NULL invariant is intentionally covered by the core
focused read tests, not claimed as a reachable native equality result. Readonly
uses the explicit helper; public service lifecycle/transaction coverage uses
the real initialized writer. Diagnostic native types do not widen public IPC
inputs or list/credential behavior.

## IPC Coverage And Authorization Limit

The existing trusted-sender double bypasses sender identity only and preserves
real schema checks. Service operations are mocked; these tests pin the IPC
boundary, not native storage authorization.

The 34 cases retain direct result/null identity and own extra fields, exact
rejection identity including undefined, no read-side writes/refresh/notify or
data-change events, unchanged narrow string IDs, strict create/confirm payloads
and limits, successful-create refresh, confirm error sanitization and absent
sites:update registration/preload exposure. Accepted whitespace/NUL/lone-
surrogate/200-astral IDs retain their exact values.

A schema-valid forged built-in import is allowed through the unchanged input
schema and delegated to the service. Its mock result is explicitly not evidence
of stored authorization; the dedicated native group tests the actual guard.
The old native repositories suite, including its seven seed/reseed/evil.test
security cases, remains untouched and must remain registered by the parent.

## Worker Checks

All checks use the installed tools and Node22.23.2 from the requested Volta path.
No dependency installation, ABI rebuild, actual native run, global/DB/UI run or
build gate was executed by this worker.

- `pnpm exec vitest run tests/ipc/sites-detail-ipc.test.ts`: PASS, 1 file / 34
  tests. Log: `tmp/drizzle-a6a-sites-ipc-focused1.log` and matching `.exit`.
- `pnpm exec tsc --noEmit`: PASS for the complete production program. Log:
  `tmp/drizzle-a6a-native-product-types1.log` and matching `.exit`.
- `pnpm exec tsc -p tsconfig.tests.json --noEmit`: PASS after final source edits.
  Log: `tmp/drizzle-a6a-native-test-types2.log` and matching `.exit`.
- Scoped ESLint on both new suites: PASS after final source edits. Log:
  `tmp/drizzle-a6a-native-lint2.log` and matching `.exit`.
- Prettier write/check on the owned new files: PASS; final native formatting
  command also PASS. Logs: `tmp/drizzle-a6a-native-format-check1.log` and
  `tmp/drizzle-a6a-native-format2.log`, each with a matching `.exit`.
- Native esbuild with external better-sqlite3/electron/electron-log: PASS after
  final source edits. Log: `tmp/drizzle-a6a-native-bundle2.log` and matching
  `.exit`. Bundle: `tmp/electron-tests/db-site-detail-native.mjs`.

## Freeze And Remaining Acceptance

Both owned test sources were declared frozen after the final type/lint/bundle
checks. No optional coverage expansion is pending. Parent may run the existing
registered Electron harness, or the prepared bundle with package cwd and
ELECTRON_RUN_AS_NODE=1.

After source freeze, the parent reported the first actual-native run PASS,
10/10 groups, exit0 with no skips. Parent-owned evidence:
`algo-electron/tmp/drizzle-a6a-native-first.log`, matching `.exit` and
`.hashes.json`; retained fixture:
`algo-electron/tmp/site-detail-native/case-nhPsa3`. The parent also reported the
854-file source snapshot stable and the 848-original-file protected accounting
retaining only its three approved precise edits. This is attributed parent-run
proof, not a worker native invocation. Independent complete-diff review is
active; any approved fixes require coordinated source unfreeze and fresh proof.

The parent also owns the unchanged native93/source-accounting proof, all serial
DB/full/UI/build gates, normal hooks, push, feature/integration CI and task
progress. This is not a release, an installer build or whole-phase completion.
