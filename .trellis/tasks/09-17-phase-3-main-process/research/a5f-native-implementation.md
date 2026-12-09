# A5f Permanent Native/App Implementation Checkpoint

2026-11-29. Follows parent GO in `project/drizzle-notes-reads.md`, the native
feasibility report and the core implementation checkpoint. This report records
test implementation and scoped checks, not native or application acceptance.

## Ownership And Source Freeze

- Worker owns appended cases/helpers/imports in `tests/db/repositories.test.ts`
  and `tests/electron/notes-file-path-storage.test.ts`. Only the approved exact
  list-classifier equality branch changes an old app statement. All old case
  bodies, assertions, injections and oracles remain unchanged.
- Parent separately checked protected source/ordered AST accounting before the
  final annotations. Parent owns its final rerun, runners, serial native/app/
  global/UI/build gates, review, Git and release decisions.
- Parent also approved one narrow correction to the newly added focused test:
  require explicit input in `helperParity` and the new native comparison helper,
  so the malformed-input matrix really binds explicit `undefined`.
- All worker backend/core/native/app source is now frozen. No product edit was
  needed for either test-harness correction described below. This report is the
  only work after the freeze notification.

## Permanent Native Repository Cases

Five new groups extend the prior88 groups to an expected93. The worker has NOT
executed that93-group native suite.

1. Compare independent original SQL with all three complete reads and amended
   path lookup: ten keys in native column order, repeated NULL IDs, empty IDs,
   orphan and tombstoned rows, arbitrary/prototype-like type strings and tied
   DESC-only ordering. Assert no clock, UUID, data event or database state change.
2. Exercise actual native parameters, including explicit undefined, NULL,
   numeric/bigint/non-finite/unsupported scalar inputs, named objects, arrays,
   binary values, Unicode, NUL and lone surrogates. Compare argument count and
   reference identity, raw stored ID, native error and preparation/step stage.
3. Exercise every timestamp, including discarded `deleted_at`, with fractional,
   out-of-Date-range, bigint, TEXT and BLOB values, plus safe-integer mode.
   Include an ordinary Date-decoded query as a negative control.
4. Preserve injected-object identity and common missing predicate/order/table
   failures. Explicitly demonstrate the accepted frozen030 qualification:
   missing projection-only columns let the old SELECT-star succeed while the
   explicit projection fails at native prepare. Do not label these divergent
   altered-DDL cases as equivalent.
5. Preserve query-only and readonly reads, independent explicit handles, closed
   and replaced connection behavior, caller transaction/savepoint visibility
   and rollback state. Temporary readonly fixtures validate their owned path
   before cleanup; no user database is accessed.

The new observer wraps actual native prepare/all/get calls and compares results
and errors against the independent frozen oracle. It does not substitute another
driver or import the service/storage lifecycle into the repository harness.

## Isolated Real-App Cases

Four new groups extend the prior44 groups to an expected48. The worker has NOT
executed that48-group app suite.

1. Per-problem/all/cached-detail/missing-detail reads preserve all anonymous,
   orphan and tombstoned rows, nine-key service order and unknown type strings.
   Query-only reads perform no filesystem work, clocks, UUIDs or notifications.
2. Actual file fallback preserves original/stale title headers and empty-created
   note headers. Missing files and a contained directory used as an unreadable
   file exercise the real storage catch. Database cache/count/title, assets,
   schema, ledger and file bytes remain unchanged.
3. Prepare/step injected error objects retain identity before filesystem work;
   a missing native predicate column fails at prepare before storage.
4. Caller transaction/savepoint changes remain visible; fallback does not repair
   cached content/count or publish events, and rollback restores row state.

New helpers observe SELECT-only native calls and actual contained reads, reuse
the old clock/filesystem observers, restore all hooks in finally, and snapshot
notes/schema/ledger/total_changes/file bytes. The frozen oracle is imported only
inside the existing isolated app startup. Existing temporary-root ownership,
deferred imports, privileged protocol startup and cleanup-after-exit stay intact.

## Checks And Corrections

All commands use package cwd and Volta Node22.23.2.

| Check | Result |
| --- | --- |
| First full product typecheck after native/app additions | Pass |
| First full test typecheck | TS2345 in new heterogeneous app action array passed to generic observer |
| Mechanical app harness correction | Annotate new action array `Array<() => unknown>`; retain all actions/assertions |
| Repeated full test typecheck after that annotation | Pass |
| Native/app scoped ESLint and Prettier | Pass |
| Complete classifier controls after exact app branch addition | 36 pass |
| Self-review of malformed input matrix | Found default parameter replaced explicit undefined in two new comparison helpers |
| Approved coverage correction | Require input; pass explicit undefined for three all-list call sites; no production change |
| Corrected focused full-read and classifier run | 2 files,54+36=90 pass |
| Product typecheck after coverage correction | Pass |
| Three changed test files scoped ESLint and Prettier | Pass |
| Full test typecheck after coverage correction | Concurrent frontend-owned notes-read-preload.test.ts reported TS2307 channel import and TS2345 incomplete create input; sent to parent, not changed by this worker |

The existing `invoke` and `serviceParity` test helpers were inspected: the
undefined diagnostic loop calls neither, so their intentional default note ID
does not mask a declared case. They remain unchanged.

The earlier8-file408-test core pass is retained as its original checkpoint, not
retroactively described as exercising the previously masked undefined cases.
The corrected90-test run supplies that focused coverage. Separately, native
feasibility's initial235 checks and expanded241 checks retain their original
reports/logs. Their scratch comparison passed explicit inputs without these
default parameters; that earlier actual-native undefined evidence is unaffected.

Retained package logs, including first failures:

```text
tmp/drizzle-a5f-native-types-first.log/.exit
tmp/drizzle-a5f-native-testtypes-first.log/.exit
tmp/drizzle-a5f-native-testtypes.log/.exit
tmp/drizzle-a5f-native-lint-first.log/.exit
tmp/drizzle-a5f-native-lint.log/.exit
tmp/drizzle-a5f-native-format.log/.exit
tmp/drizzle-a5f-native-observers.log/.exit
tmp/drizzle-a5f-undefined-format-write.log/.exit
tmp/drizzle-a5f-undefined-focused.log/.exit
tmp/drizzle-a5f-undefined-types.log/.exit
tmp/drizzle-a5f-undefined-testtypes.log/.exit
tmp/drizzle-a5f-undefined-lint.log/.exit
tmp/drizzle-a5f-undefined-format.log/.exit
```

## Remaining Acceptance

Parent must run the actual native93 and app48 groups and record their outcomes,
repeat full types after the frontend-owned corrections, independently review the
complete diff, and perform its serial global/UI/build gates. This checkpoint
claims no runtime93/48 pass, installer acceptance, commit, push, merge, release
or completion of phase3. The original D worktree was not modified by this worker.
