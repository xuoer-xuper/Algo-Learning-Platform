# A7c physical user-script deletion: core implementation

2026-12-04. Core implementation is frozen for independent review. Governing
contract: `.trellis/spec/project/drizzle-user-script-delete.md`; accepted base
supplied by parent: `2d04b2364ce8c0e541f8f5068a7d69128eaff1aa`, exact A7b
integration CI47330133203. This report does not accept the whole slice, global
gates, build, hosted CI or integration.

Workspace: `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`.
All product/test paths below are relative to `algo-electron/`. No Git command,
actual Electron/native/UI/full/build run, ABI change, original D access or
recursive delegation was performed by this core worker.

## Files and exact production boundary

- New `electron/db/repositories/userScript/delete.ts` exports only the internal
  `deleteUserScriptRow(db: Database.Database, id: string): Database.RunResult`.
  It wraps the explicit handle and performs public delete/ID equality with a
  bare placeholder/prepare/run({id}), returning the exact native result.
- `electron/db/repositories/userScript/mutations.ts` adds the helper import and
  replaces only deleteScript's result initializer. The original getDb, both
  independent `info.changes > 0` comparisons and scripts event stay verbatim.
- Repository `README.md` documents physical tombstones, FK ownership, raw result,
  file/reference ordering, nullable survivor protection and focused test entry.
- New `tests/db/user-script-delete-oracle.ts` retains the independent original
  SQL and full delete wrapper. It exports `oldDeleteUserScriptRow` and
  `createUserScriptDeleteOracle({ getDb, emitDataChanged })` for both core and
  separately owned actual-native tests.
- New `tests/db/user-script-delete.test.ts` adds52 focused cases. It reuses the
  existing A7b `user-script-list-fixture.ts` insert/snapshot helpers read-only;
  no shared fixture change or additional production abstraction was needed.

The facade, queries, types, mapper, all other mutations, child repositories,
IPC/UI/file policy, schema/history/recovery and existing tests were not edited.
The second worker exclusively owns new native/IPC tests; parent owns runner,
global docs/spec/task artifacts and serial runtime/global/Git gates.

## Independent oracle and source protection

Parent froze `tmp/a7c-user-script-delete-2026-12-04/original-mutations.ts` and
`baseline-oracle-provenance.json` before implementation. That record identifies
base2d04b236, source blob09aa1257ef51a73d0945603ebd9af77726c1ec9f and source
SHA256a195d98809497998b50525c112c3f7aecdca906c953854d57d81fe19682ad207.
The oracle copies the original literal SQL and wrapper, not the new helper or
a predicate shared with it. Parent owns final Git/AST provenance verification;
no source-string requirement was embedded into permanent tests.

An implementation-only text check reversed the new import/initializer in the
current mutations source and compared with the parent's frozen source after
CRLF normalization: every other character matched. This supports the narrow
edit boundary; it is not a behavioral test or global protection inventory.

## Focused proof

Each differential operation uses independently initialized equivalent frozen
baseline stores. The old wrapper and actual new production wrapper run with
the same provider/event dependencies. Comparison includes outcomes, complete
table/schema/counter/pragma snapshots, stage traces and event payloads. Native
argument capture checks exactly one prepare/run and one identical argument
reference; it never derives expected predicates from the candidate.

Coverage includes active/empty/quoted/Unicode/NUL/lone-surrogate IDs, repeated
and missing deletion, tombstones0/1/-1, two anonymous rows surviving null and
undefined equality, numeric/bigint/Buffer/array/container/boolean/symbol native
diagnostics, exact native result identity and descriptors with safe integers,
custom prototype/nonenumerable result properties and no result reads by helper.

Controlled seams verify getDb/prepare/run thrown identity and stage, two changes
reads with changing scalar/bigint/nullish values, first/second getter and
coercion failures, synchronous listener mutation between comparisons, and no
lastInsertRowid observation. These injected result/fault tests are explicitly
distinct from actual driver evidence. Every paired case checks zero clock/UUID
calls; a dedicated case proves no lifecycle/config/transaction API use.

Matched and missing query_only operations retain native SQLITE_READONLY errors.
Behavioral negative controls detect an extra active filter, soft delete,
prelookup/null shortcut hiding that error, application-side cascade with FK off,
extra native argument, result copying and changes caching before the event.
The copying/caching controls assert different return behavior after a real
synchronous event seam, not source spelling. A redundant pure object-copy
assertion was removed after the first run; behavioral coverage and case count
remained unchanged, and the final focused/related run passed.

Broad four-child cascades/triggers/FK transactions/lifecycle and actual registered
IPC paths are the second worker's scope. This core report does not relabel
ordinary Vitest execution as the parent-owned Electron native gate.

## Commands and retained results

Pinned executable for all local checks:
`C:/Users/drxuo/AppData/Local/Volta/tools/image/node/22.23.2/node.exe`.
Logs and exit files are under `algo-electron/tmp/a7c-user-script-delete-2026-12-04/`.

| Check | Result / retained log stem |
| --- | --- |
| First Vitest `user-script-delete.test.ts`, UTC | PASS52/52; `core-focused-first` |
| Complete production `tsc --noEmit` | PASS/exit0; `core-types-first` |
| Complete tests `tsc --noEmit -p tsconfig.tests.json` | PASS/exit0; `core-test-types-first` |
| Full `eslint . --report-unused-disable-directives --max-warnings 0` | PASS/exit0; `core-lint-first` |
| Final UTC focused plus related regressions | PASS11files/210tests; `core-regressions` |

The combined run included the52 new cases and original
userScriptRuntimeRepository, userScriptIdentityRepository/Migration,
dataChangeNotifications, user-script-detail-reads/callers,
user-script-list-reads, registerScriptsIpc, user-script-list-consumers and
user-script-list-import. Product/oracle source did not change between checks.
Full types/lint completed before removal of the redundant two-line pure-copy
assertion; the final210 run covers that final test source. Independent final
review will run complete types/lint against both workers' final files.

No failed compiler, lint or test run occurred for this core implementation.
Initial read-only inspection requested nonexistent `site-toggle-delete.test.ts`;
file discovery found `site-toggle-delete-writes.test.ts`. This path typo affected
no source or verification outcome. New helper/oracle/test files were formatted
with the pinned local Prettier; existing mutation formatting was preserved.

Second worker reports parent actual-native12/12 PASS (`case-GkqGQO`), new
IPC35/35 PASS and its own full test types/scoped lint PASS. Those results remain
owned/documented by that worker and parent; they were not executed here.

## Freeze and remaining gates

`tmp/a7c-user-script-delete-2026-12-04/core-source-freeze.json` records these
five core source/document files (SHA256):

```text
delete.ts              8f5f1a0d354f1b4a1d43336849847942b084df23621801126a7131d1c11cf937
mutations.ts           8558390290a373a5aa723e0ddb587328493823113b8e70c3b08874fefb858ce5
README.md              1b4ef5bca0503fe853fbb96ced01e105a60241a41f532c06d5d17968cf8dd744
delete-oracle.ts       33b91698538a204a94b859ccb0b9ff4f2f48cce1f8ecef63c55c47786a165194
delete.test.ts         19360bdda2d6f35e6b02682d9c68a835c696c9fab7680c38d3531d0192ce50e5
```

No known implementation blocker remains. Independent complete review and the
parent's final provenance/protection/global/native/build/hooks/feature/exact
integration gates remain required. No query behavior exception, input widening,
old-test change or follow-on A7d activation is requested by this implementation.
