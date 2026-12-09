# Recovery Cleanup Deterministic Candidate Checkpoint

2026-11-29. Implements the first user-approved bounded cleanup proposal under
`project/recovery-scratch-cleanup.md`. This is a candidate checkpoint, NOT an
accepted fix: parent actual-native controls reject the synchronous3/100 strategy.
Integration remains HOLD; a revised strategy needs separate design approval.

## Frozen Scope

- `src/main/db/resolve-upgrade.ts`: only the existing success-only rmSync options
  change to recursive:true,maxRetries:3,retryDelay:100. No force/catch/finally,
  new public API, async operation, migration/schema/data-format or guard change.
- `tests/db/resolve-upgrade.test.ts`: one new assert import and append-only
  helpers/cases. All44 previous top-level statements form an exact ordered
  AST-printed subsequence of the new56 statements. All old assertions remain.
- This report. Parent owns specs/task/runner/protected accounting/global gates;
  the other worker owns the separate actual-native lock suite.

An independent literal comparison against base4c5e346 confirms the product file
diff is exactly the single approved options substitution. No A5f notes/UI source
or original case-zPE4Iv evidence was changed or opened as a database.

## New Deterministic Coverage

25 appended cases extend the prior49 to74:

- Two success cases, legacy/composite: real replay/verification handles are
  observed at close; both readonly verification and writable candidate handles
  must be closed before removal. Exact native call options, single invocation per
  resolution, absolute contained UUIDv4/non-link path and scratch disappearance
  are asserted. Idempotent repeat uses a distinct scratch and leaves checkpoint
  bytes unchanged; later current rows remain.
- Eight terminal cases, both formats crossed with ENOTEMPTY, EACCES, an unrelated
  object and thrown undefined: exact identity propagates after one native-call
  seam. Source backup/manifest/current/checkpoint/failure-marker bytes remain
  identical; no current database operation, backup or resolution audit occurs.
  Actual ordinary startup still refuses and leaves the same bytes intact.
- Ten failure cases, both formats crossed with candidate source verification,
  replay, integrity, history and close: original sentinel identity survives;
  cleanup is never attempted; candidate evidence remains. An injected close
  failure deliberately leaves its real handle open for the existing teardown to
  close after mocks restore, proving the success-close guard is not bypassed.
- Two retry-source cases: no target candidate or cleanup is introduced, including
  idempotent repeats, and the resolved-retry-source state remains truthful.
- Three parent/name/non-link guard controls: after actual candidate close,
  controlled observation faults exercise each existing guard, block removal and
  retain all protected profile evidence. They create no real symlink or unsafe
  outside deletion target.

These are real SQLite/recovery flows with deterministic fault seams. Mocking
rmSync proves options/order/terminal semantics only; it does not prove Node's
internal retry/backoff. Existing historical28-to29, bounded recorded Drizzle
target, later rows and old failure/audit tests remain unchanged.

## Checks

Package cwd and Volta Node22.23.2 used. No native/app/UI/global/build/Git command
was run by this worker.

| Command/check | Result |
| --- | --- |
| First complete tests typecheck | Failed TS2322/TS2345 in new helpers: union property narrowing produced unknown drizzle; request resolution widened to string |
| Narrow correction | Legacy fixture explicitly supplies drizzle:undefined; request resolution uses literal as const; no behavior/assertion weakening |
| Repeated full product/tests typechecks | Pass |
| Scoped ESLint for two changed files | Pass |
| First full resolve-upgrade Vitest, before final guard cases | 71 pass: old49 plus initial22 new cases |
| Final six-file recovery safety Vitest, including all25 new cases | 6files150tests pass; resolve-upgrade74, resources26, migration safety10, checkpoint5, backup20, initialization15 |
| Scoped Prettier check for both changed files | Pass |
| Old-test ordered AST preservation and exact production substitution | Pass |

Logs retain the first failed type program separately:

```text
tmp/drizzle-a5f-recovery-core-format-first.log/.exit
tmp/drizzle-a5f-recovery-core-testtypes-first.log/.exit
tmp/drizzle-a5f-recovery-core-focused-first.log/.exit
tmp/drizzle-a5f-recovery-core-format-second.log/.exit
tmp/drizzle-a5f-recovery-core-types.log/.exit
tmp/drizzle-a5f-recovery-core-testtypes-second.log/.exit
tmp/drizzle-a5f-recovery-core-lint-first.log/.exit
tmp/drizzle-a5f-recovery-core-safety.log/.exit
tmp/drizzle-a5f-recovery-core-format.log/.exit
```

Final safety command includes resolve-upgrade, drizzleMigrationResources,
drizzleMigrationSafety, migrationCheckpoint, sqliteMigrationBackup and
databaseInitialization. It completed with exit0 in178.36s. No retry or new
runtime command follows this check without parent authorization.

## Actual-Native Rejection And Remaining Work

Parent-owned evidence is `tmp/recovery-scratch-native/case-FgfxiG/evidence.json`.
Electron43.4.0/Node24.18.1/Windows returns EPERM for no-retry held-lock control,
three-retry held-lock control and three-retry external-release control. Reported
calls return in approximately0.738/0.315/0.414ms; the external holder subsequently
reports release and exits. The transient control fails, so this candidate does
not establish the approved resilience behavior.

Matching upstream Node source collected by parent additionally shows Windows
Sleep using divided retryDelay and permission_denied handling outside the listed
retryable conditions. These findings motivate review, not silent workaround or
an asserted exact cause of the original ENOTEMPTY. The probe's EPERM is disclosed
as a different error and no internal native-attempt count is claimed.

Deterministic passes cannot override failed actual-native acceptance. Source is
FROZEN on parent instruction. Do not merge/push this candidate as an effective
fix; do not switch to async cleanup or another retry strategy without the
amended design/ownership approval. Preserve both failed native fixtures. Parent
retains independent review, all future gates and completion inventory checks.

## Approved Async Replacement Checkpoint

2026-11-29, subsequent dispatch. Parent accepts independent
`a5f-recovery-async-design-review.md` and amends the governing spec/task before
implementation. This section supersedes only the sync candidate's implementation
status; all rejected source/log/native evidence above remains historical and
must not be represented as async acceptance.

### Exact Delta And Ownership

- Private expectedTarget becomes async with Promise<RecoveryDatabaseState>.
- The same guarded, verified, closed-candidate success point awaits exactly one
  fs.promises.rm with recursive:true,maxRetries:3,retryDelay:100.
- Already-async resolveUpgrade awaits expectedTarget before even readonly
  current-database validation. Retry-source still uses checkpoint.source.
- No new public API, retry loop, catch/finally, force, constructor move, mutex,
  persisted shape, migrations, source recovery or normal-startup behavior.
- Only the25 new prerequisite cases/helpers are adapted to fs.promises.rm.
  Original49 cases/44 top-level AST statements remain unchanged. Printed AST
  ordered-subsequence check44-to59 and a literal comparison of the exact four
  approved product substitutions both pass.

### Deferred Boundary Evidence

Eight additional cases cross legacy/composite with fulfillment, Error, unrelated
object and explicit undefined rejection. Resolver suite total becomes82.

The observer announces entry using an explicit Promise and waits on a separate
controlled release Promise. The resolver is observed immediately with a tagged
fulfilled/rejected outcome, never undefined-as-no-error bookkeeping. Tests await
entry, take a microtask checkpoint and assert the resolver remains pending;
they do not poll a later state or use sleeps.

While pending, both candidate handles are confirmed closed, current operations
(readonly and writable) and backup have not started, resolution directories and
legacy-association evidence are absent, and source/manifest/current/checkpoint/
marker bytes remain identical. The source comparison separately preserves the
actual current constructor/read boundary after await; method observers are not
claimed to detect arbitrary hidden constructor opens.

On fulfillment, the observer awaits the real original native removal, then the
resolver may validate/protect current data, write its audit/checkpoint and
complete. Scratch absence and retained later rows are asserted. On rejection,
the identical reason propagates, scratch/profile evidence remains and ordinary
startup stays blocked. Every test finally settles the controlled Promise and
awaits the observed resolver outcome before teardown, including assertion
failures. No transient native retry behavior is inferred from these fault seams.

### Async Checks

Both complete TypeScript programs, scoped ESLint and Prettier pass first attempt.
AST protection/exact product comparison passes. The first seven-suite focused
run passes7files172tests in246.36s: resolve-upgrade82, mainStartupContract14,
resources26, migration safety10, checkpoint5, backup20 and initialization15.
All async-stage checks pass first attempt; no test/assertion adjustment was
needed after execution began.

```text
tmp/drizzle-a5f-recovery-async-core-format-first.log/.exit
tmp/drizzle-a5f-recovery-async-core-types-first.log/.exit
tmp/drizzle-a5f-recovery-async-core-testtypes-first.log/.exit
tmp/drizzle-a5f-recovery-async-core-lint-first.log/.exit
tmp/drizzle-a5f-recovery-async-core-safety-first.log/.exit
tmp/drizzle-a5f-recovery-async-core-ast.log/.exit
tmp/drizzle-a5f-recovery-async-core-format.log/.exit
```

Async source is frozen for parent review/native controls. Parent owns actual
runtime proof, unchanged interruption suites, serial DB/all/UI/build, failed
evidence inventory and Git. Neither this worker nor deterministic passes certify
native retry semantics, a global elapsed-time budget, original ENOTEMPTY cause,
full integration, publication or completion of phase3.
