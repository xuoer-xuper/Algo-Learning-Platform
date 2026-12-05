# A7c physical user-script deletion: independent implementation review

Review completed 2026-12-05 (Asia/Shanghai), resuming the interrupted 2026-12-04
independent review. Workspace:
`C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`.
Branch: `codex/drizzle-user-script-delete`; accepted baseline:
`2d04b2364ce8c0e541f8f5068a7d69128eaff1aa`.

**Implementation review GO. No fixed or unresolved findings.** The final source
matches the accepted deletion-only contract. Both complete TypeScript programs
and full lint passed again during this resumed review. The previous independent
reviewer's completed UTC regression run is retained and reused: **17 files,
274 tests passed**, exit0. Its earlier progress message estimated18 files; the
finished runner output is the authoritative17-file count.

This is implementation-review acceptance, not whole-slice integration acceptance.
Parent-owned final all/native/app/UI/build, normal hooks/push, feature CI,
tested squash-tree equality and exact merged-head integration CI remain required.
The whole phase remains in progress. A7d's separate feasibility work supplies no
production authorization here.

## Scope and evidence read

Loaded the active task check manifest and its referenced files; examined current
PRD/design/implementation sections, the A7c design and independent design review,
both frozen implementation reports and the parent acceptance checkpoint. Package
discovery reports a single repository with backend/project/shared spec layers
relevant to this change. The quality review follows backend index/quality,
database, code-quality, domain rules, Drizzle adoption, data-refresh and regression
contracts, with `project/drizzle-user-script-delete.md` governing this slice.

Read the entire package diff against the exact baseline, all five new source/test
files, the unchanged client, current mutation wrapper, actual registered DELETE
handler and managed-path policy, event scope, shared list fixture and runner.
Inspected retained native/provenance/preservation logs. No source-level concern
required changing the agreed design or opening another implementation scope.

The final package scope is12 files:8 source/test/config and4 README files.
Only7 existing files change. The new files are the internal delete helper,
independent oracle, focused repository suite, native suite and registered caller
suite. No existing test file or assertion changes; schemas, dependencies,
historical migrations, other mutations, point/list queries, nullable consumer
behavior, public inputs, renderer and file ownership policies remain unchanged.

## Production and oracle conclusions

The new helper wraps its supplied lifecycle-owned handle and performs public
Drizzle `.delete(userScripts).where(eq(userScripts.id, sql.placeholder('id')))`
followed by eager prepare/run({id}). The bare placeholder retains exactly one raw
native argument; the return is the original native RunResult. No encoder, active
predicate, prelookup, null shortcut, soft delete, application cascade, added
transaction, clock, UUID, event, validation, catch or lifecycle action appears.

The mutation file adds one import and replaces one initializer. Reversing those
two changes produces the exact baseline text after line-ending normalization.
Thus `getDb`, the first changes comparison, conditional scripts notification and
second independent comparison remain unchanged; every other mutation body stays
intact. The facade continues exposing the original string-to-boolean operation.

The independent oracle keeps its own original SQL and complete wrapper, without
sharing the candidate predicate or notification decision. The frozen source bytes
match the baseline Git blob `09aa1257ef51a73d0945603ebd9af77726c1ec9f`.
Parent's AST/source provenance records exact original/oracle wrapper equivalence;
this resumed review also independently checked Git bytes and exact permitted
wrapper substitution. The five core implementation hashes match their earlier
freeze. No source-string assertion was added to permanent tests.

## Behavioral proof assessment

The52 focused cases compare independently initialized stores and full snapshots,
outcomes, arguments, events and failure stages. They exercise literal unusual
string IDs, tombstones, repeated/missing/null equality, representative native
binding containers/scalars, exact result identity/descriptors/prototype and safe
integers. The no-clock/UUID observations and forbidden lifecycle/configuration
spies enforce helper ownership. Explicit controlled seams distinguish both
changes reads, getter/coercion errors and synchronous event mutation; they are
not described as actual native result shapes.

Behavioral negative controls distinguish active filtering, soft delete, a
prelookup/null shortcut hiding query_only failure, application cascading with
foreign keys off, an extra raw bind, and result copying/caching. These controls
test observable state/error/return differences rather than implementation text.

The12 native cases use actual Electron and fresh isolated paired databases.
Source review confirms all four child kinds, unrelated rows and nullable
update-state FK survivors; parent/child audits; IGNORE/FAIL/ABORT effects;
immediate FK/child-trigger refusal; matched and missing IDs on both query_only
and real readonly handles; and closed/replaced/reopened handle behavior.

The actual deferred-FK fixture records successful deletion and callback completion
while the transaction is active, then verifies COMMIT failure, restored parent
and child rows, and no event. The caught failed inner transaction has no successful
outer scripts write, so topic deduplication cannot mask leakage. Successful nested
commit and partial autocommit are separate cases. Subscriber observations are
captured inside guarded callbacks and asserted outside, including reentrancy and
throwing listeners; assertions are not silently swallowed by the production bus.

The35 caller cases execute actual registration, repository/database and synthetic
files while using the established trusted-sender double. They verify stored ID,
active lookup, path calculation, database/event, full reference scan, awaited
unlink and refresh order. The fixtures use eligible UUID `.js` and
`slug--12hex--12hex.user.js` names. String/null active survivors preserve file bytes;
a filtering negative control actually removes the shared artifact and therefore
demonstrates a distinguishing assertion. Tombstones remain excluded by the
unchanged active list. False/throw, reference failures after committed deletion,
pending unlink, ENOENT/ordinary unlink errors, refresh failure and unchanged
strict input boundaries retain their original effects.

The caller suite does not claim real BrowserWindow sender validation. Temporary
files and databases stay inside newly created checked roots. Its recursive
cleanup resolves and checks containment/symlinks before deleting the owned
fixture. Native fixtures are retained; neither test suite opens user data or
historical forensic fixtures.

## Runner, docs and preserved boundaries

DB verification registers the focused suite and actual Electron native suite.
Vitest adds only the exact native-file exclusion; the caller suite is picked up
by normal test discovery. Full all includes those tests and normal application/UI
gates. No timeout, retry, coverage threshold, driver/ABI, dependency, hook or guard
is weakened. Existing test assertions and prior migration behavior remain intact.

README additions accurately describe physical tombstone deletion, native cascades,
raw result/two changes, and database-before-file cleanup. The deletion-specific
spec already records these contracts; no further spec correction was needed.
Earlier A7b completion notes and A7d feasibility documents are task bookkeeping,
not A7c product expansion.

## Verification and frozen sources

Evidence directory: `algo-electron/tmp/a7c-user-script-delete-2026-12-04/`.
All resumed commands ran from `algo-electron/`, with pinned Node22.23.2 and UTC.

| Verification | Result and ownership |
| --- | --- |
| Complete `tsc --noEmit` | PASS, resumed reviewer execution; `review-types-resumed.log/.exit` |
| Complete `tsc -p tsconfig.tests.json --noEmit` | PASS, resumed reviewer execution; `review-test-types-resumed.log/.exit` |
| Full `eslint . --report-unused-disable-directives --max-warnings 0` | PASS, resumed reviewer execution; `review-lint-resumed.log/.exit` |
| Prior independent full2types/lint | All exit0, retained as `review-*-first` evidence |
| Prior independent UTC related regression | PASS17files/274tests,19.62s, exit0; `review-regressions-first.log/.exit`, reused without rerunning |
| First actual Electron native suite | Parent-executed PASS12/12,2.1s; `native-first.log/-result.json`, fixture `case-GkqGQO`; not rerun by this reviewer |
| Oracle provenance | Exact baseline Git bytes and permitted wrapper substitution independently verified; parent AST record retained |
| Core freeze | All5 core-file SHA256 values match the implementation freeze |
| Broad source freeze | All1232 parent-frozen non-Trellis hashes match at review completion |
| Baseline preservation |1057baseline hashes examined; only7 permitted existing package-file changes |
| Final review snapshot |12changed/new package-file hashes recorded in `review-source-snapshot.json` |

The resumed full type/lint run resolves the previous review's missing final
12-file manifest; it does not replace the completed behavioral run. The final
snapshot also stores each verification log hash and the17 actual regression
file/count entries. Those tests include the52new focused and35new IPC cases,
plus A7a/A7b reads/callers/runtime/import/update and old identity/runtime/
notification/registered IPC regressions. No product/test source was edited by
this review, and the parent freeze was checked again before writing the snapshot.

Parent's preservation record reports original D workspace HEAD20ee62c and62
dirty-file hashes unchanged. This reviewer did not read, edit, reset, stash or
otherwise operate on that worktree. No Git mutation, actual native/UI/all/build
execution, release action or recursive delegation was performed.

The earlier mistaken Vitest invocation of the precisely excluded native file
executed zero tests; it remains a command-selection diagnostic. Parent's later
wrong-cwd documentation invocation likewise remains a retained command diagnostic,
followed by the correct package-cwd PASS. Neither justifies a source change or
weakening the acceptance gates.

## Findings

- Fixed: none; wrote only this report and ignored review evidence/snapshot.
- Not fixed: none; no unresolved product, test, scope or specification finding.
- Remaining parent gates: serial all/build, hooks/push, exact feature CI,
  squash-tree equality and exact integration CI. Review GO must not be relabeled
  as completion of those gates or the overall phase.
