# A6a Site Detail Core Implementation

2026-11-29. Parent-approved implementation boundary:
`.trellis/spec/project/drizzle-site-detail.md`. Core implementation is ready for
independent review and parent-owned actual-native/full gates. This report does
not claim final acceptance, CI, release or complete site-domain migration.

## Parent Acceptance Correction

This worker report preserves its original checkpoint counts below. During final
full acceptance the unchanged architecture guard rejected the new production-
source AST test. Independent check removes only that new static test and its
unused TypeScript import, with all behavioral assertions and other853source
files byte-identical. New focused count is74 (reads57+callers17), not75; with
IPC34 the new runtime regressions total108. Parent's Git-original AST/provenance
checker remains separate review evidence. No guard allowlist/dynamic-path bypass,
production/oracle/old-test change. Failed full log and original854snapshot are
retained; see a6a-verification-2026-11-29.md for fresh complete acceptance.

## Files Changed

- `algo-electron/electron/db/repositories/site/detail.ts`: new internal explicit-
  handle helper and schema-derived full row with nullable ID and all three raw
  timestamp projections. Public Drizzle select/equality/named placeholder keeps
  one prepare/get and exactly one raw native argument, including undefined.
- `algo-electron/electron/db/repositories/site/crud.ts`: only the helper import
  immediately after rowToSite and the agreed getSiteById body substitution.
  Missing returns null; storedId===null throws the exact agreed invariant; the
  surviving stored ID is passed to the unchanged mapper without assertion.
- `algo-electron/tests/db/site-detail-oracle.ts`: frozen original SELECT, service
  and thirteen-key mapper, independent of production queries/mappers/types.
  Exports `oldFindSiteDetailRow(db, id)` and
  `createSiteDetailOracle({ getDb }).getSiteById(id)` for the dedicated native suite.
- `algo-electron/tests/db/site-detail-reads.test.ts`: 58 focused cases with full
  raw/DTO values, key order and own-property descriptors, actual argument vectors,
  JSON-error provenance, lifecycle/effects, diagnostic storage and negative controls.
- `algo-electron/tests/db/site-detail-callers.test.ts`: 17 cases pinning unchanged
  update/import ordering, lookup failures, transaction notifications and stored
  built-in overwrite protection.
- This implementation report only; no other product/test/config/docs writes by
  the core worker. Parent and the native/IPC worker retain their disjoint scopes.

## Preserved Contracts

The helper retains schema `id: string | null`; getSiteById remains the original
string-input/string-ID result or null. It does not fix or widen list declarations,
create/import schemas, credential inputs or mapper/types. No cache, connection
lifecycle, clock, notification, extra query, projected parameter or validation is
added. Explicit full-row parity remains limited to frozen030.

Focused tests compare the independent original raw16 and DTO13 outputs including
own undefined keys and descriptors. The generated exact SQL and one native input
reference are pinned; Reflect.apply diagnostic calls preserve explicit undefined
without a default. Full schema/all-table/synthetic-ledger/counter/PRAGMA snapshots
and lifecycle guards reject read effects; clocks/UUIDs/events must remain absent.

The suite covers all timestamp storage forms used in the native proof, safe
integers, strict numeric booleans, each optional/required JSON field and multiple
invalid fields in order, valid nonarrays/mixed arrays, empty/nullish policies,
Unicode/NUL/lone-surrogate and malformed native inputs. Same sentinel identity is
checked at native prepare/get and JSON stages. The unreachable NULL seam is tested
separately before JSON parsing, never presented as a reachable SQL result.

Readonly reads use an owned serialized in-memory database, so focused tests need
no filesystem fixture or cleanup. Query-only, caller transaction/savepoint and
closed/replaced current handles are covered. Missing table/ID errors preserve
native class/code/stage with the approved quoted-message qualification; removed
timestamp columns explicitly preserve the documented non-equivalence. Negative
controls distinguish each Date decoder, Number/Boolean conversion, JS-input ID
replacement and a second native binding.

An AST comparison pins the independent oracle's rowToSite/parseStringArray bodies
against the unchanged production mapper, verifies its only import is the native
driver type and pins the original SELECT text. Expected values are never produced
by the candidate mapper or query.

Caller tests assert exact update acquisition -> clock -> detail -> JSON -> merge
getters -> UPDATE prepare/run -> event order and all native UPDATE arguments.
Missing/malformed/error reads never merge/write or become missing-success paths.
Import preview retains versions1/2 and stored conflict rows. Confirmation checks
stored built-in status even when preview is bypassed or the row became built-in
after preview; forged evil.test/login changes produce no write/clock/event.
Custom confirmation retains both guard and update lookups; malformed/native guard
errors propagate without catch-to-null. Outer rollback discards buffered topics.

## Worker Verification

Commands use Node22.23.2 from the requested Volta path and the installed package
tools; no install, dependency/ABI change or actual Electron native execution.

- Full production `tsc --noEmit`: PASS.
- Full tests `tsc --noEmit -p tsconfig.tests.json`: PASS.
- Scoped ESLint on both product and all three new test files: PASS, zero warnings.
- Prettier check on those five files: PASS. Formatting writes were limited to
  the new files; crud.ts already matched the exact minimal parent-approved delta.
- Focused new suites: 2 files / 75 tests PASS.
- Post-format caller/security regression run: 14 files / 121 tests PASS, including
  both new suites, siteLoginAutofillMigration, credential policy/capture/coordinator/
  service/vault, parser siteRules, userScriptService, trackingServiceDb,
  realtimeHookInjector, ojSession and recentSitePreconnect.

Initial local verification found only new-test authoring issues: a `%j` case name
could not serialize BigInt during collection, and three getters that only throw
inferred void rather than the required optional string. Case label now uses `%s`;
throwing getters explicitly declare string. No product or old assertion change
was required. Rerun types and all stated focused regressions pass.

## Freeze And Remaining Work

Core-owned product and test files are frozen at this handoff. Native/IPC worker
imports the shared oracle API already communicated; parent owns two focused DB
registrations, the dedicated native suite registration/exclusion and protected
original accounting. No old repository/native test or original site mapper,
lists, writes, seed/import logic was edited by this worker.

Independent complete-diff review, dedicated actual-native plus existing native
site cases, IPC tests, all serial DB/full/UI/build gates and ordinary hooks/CI
remain parent-owned acceptance work. No user DB, original D worktree or retained
recovery evidence was accessed; no cleanup, release/version or phase closure.
