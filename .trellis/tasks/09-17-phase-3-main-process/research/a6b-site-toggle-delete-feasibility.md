# A6b Site Toggle/Delete Feasibility

2026-12-01. Isolated candidate from integrated fc34a52 in the managed C worktree.
This report covers the exact prototype, compilation and parent-run first native
proof, not production changes or final implementation acceptance. Independent
design review and explicit parent approval remain required before implementation.

## Owned Artifacts

All executable prototype artifacts are ignored under
algo-electron/tmp/a6b-site-toggle-delete-feasibility/:

- candidate.ts: exact public-API helpers and dependency-injected service clones.
- oracle.ts: independent original SQL helpers and complete original two service
  bodies extracted from Git fc34a528c24798567a51369fd631c1f1af12975c.
- original-crud.ts.txt and oracle-provenance.json: retained Git source/hash and
  literal extraction description; no runtime source-text assertion is added.
- type-contract.ts: native RunResult, exact helper parameter tuples, unchanged
  public string/boolean functions and oracle/candidate signature equality.
- tsconfig.production.json and tsconfig.tests.json: extend the two complete
  existing programs, retaining original roots/references/options and adding
  only the candidate, oracle and type contract.
- probe.mjs: parent-run actual Electron differential probe, with fresh guarded
  contained synthetic baseline fixtures, final close/retain and no cleanup.

Only those new ignored artifacts and this report are worker-owned writes.
Product/test/config/spec/task sources, old tests, original D, user databases and
retained recovery evidence remain untouched. No dependency install, rebuild,
native/SQLite execution, Git mutation or recursive delegation by this worker.

## Exact Candidate And Scope

toggleSiteRow returns one native RunResult from public update/set/where/prepare/
run. Both SET targets use SQL-wrapped placeholders; schema order gives raw
[enabled ? 1 : 0, now, id]. The truthiness expression stays in the run object
after prepare. No timestamp encoding or undefined-target omission is possible
through the proposed construction. This statement still requires actual native
evidence for malformed diagnostic values and binding-container behavior.

deleteCustomSiteRow uses public delete/and/equality, a named ID placeholder and
literal SQL zero for is_builtin. Native run receives exactly one raw ID. Neither
helper owns clocks, notifications, validation, a transaction, lookup or lifecycle.

Service clones change only the two prepare/run expressions. Original getDb,
toggle-only clock, first changes read, conditional sites notification and second
changes read remain in order. Stored SQL is_builtin=0 is the delete boundary,
not DTO false; credential ON DELETE CASCADE stays native and no new topic appears.
The candidate does not change lists, A6a, create/update/seeds/import, shared/IPC/
UI/credentials/cookies, schema/history/recovery or release behavior.

## Complete Strict Compilation

Both first compiles pass with explicit Node22.23.2 and installed TypeScript6.0.3:

```text
node node_modules/typescript/bin/tsc --noEmit -p tmp/a6b-site-toggle-delete-feasibility/tsconfig.production.json
node node_modules/typescript/bin/tsc --noEmit -p tmp/a6b-site-toggle-delete-feasibility/tsconfig.tests.json
```

Logs: typecheck-production-first.log/.exit0 and typecheck-tests-first.log/.exit0
inside the candidate directory. There was no preliminary failed compiler run,
type assertion, relaxed option, reduced program or private Drizzle API workaround.
Parent froze the eleven typed/provenance/compiler artifacts in its separate
parent-typed-freeze.json. Worker did not modify them after that freeze.

probe.mjs passes node --check. A prettier invocation on the ignored path produced
no formatting action; it is not reported as a formatting gate. All854 original
source/config/test hashes match the parent a6b-before snapshot after authoring.

## Prepared Native Evidence Matrix

The probe requires actual Electron and records Electron/Node/ABI/better-sqlite3/
SQLite versions. It guards canonical package/artifact roots, rejects linked
ancestors and creates a unique run directory before opening synthetic databases.
All handles close in finally; files and evidence.json remain for review.

Native differential cases compare independent originals with the exact candidate:

- Three/one original argument identities/order and one prepare/run; direct
  helper RunResult identity/descriptors, full rows/storage classes/all tables,
  schema/counters/PRAGMAs and service outcomes/topics.
- Present/same/missing/builtin/tombstone/malformedJSON/empty/NULL/undefined IDs;
  actual matched literal/NUL/lone-surrogate/astral encodings, native ID binding
  containers and signed64 overflow diagnostics.
- Falsey/truthy enabled diagnostics without object coercion; raw now including
  fraction/zero/extreme/TEXT/BLOB/bigint/NULL/undefined/NaN/infinity, array/object
  containers and signed64 overflow on both matched and missing rows.
- SQL builtin flags0/1/2/-1/REAL/TEXT/BLOB and safe-integer mode; UPDATE OF targets,
  native credential cascade, IGNORE/FAIL/ABORT effects, query_only and real readonly.
- Caller rollback, caught nested savepoint, real deferred-FK COMMIT failure for
  toggle and deletion, partial autocommit, guarded throwing/reentrant listeners,
  closed/replaced provider and explicit successful reopen without cached handles.
- Damaged-column preparation diagnostics record both exact messages while only
  qualifying wording; class/code/stage and remaining schema/data still compare.

Separate controlled seams pin getDb/clock/prepare/run/first-and-second-changes/
event sentinel identity, event-between-read ordering and varying changes values.
They are not mislabeled as native stateful result fields. Seven negative controls
must reject Date encoding, omitted undefined SET, binding reordering, extra
builtin bind, early NULL return, broad false-builtin authorization and cached
changes. Original credential/session/UI acceptance is not established by this
probe, and no real secret or user data is accessed.

## First Actual Native Result

Parent's first bundled actual Electron execution passes exit0 without a retry:
tmp/drizzle-a6b-feasibility-first.log/.exit/.hashes.json. Worker inspected the
log and retained run-nRN5FZ/evidence.json beneath the candidate directory.
Counts are137 actual-native differential records,21 separately labeled controlled
seams,7 detected negative controls and3 damaged-DDL qualified records. These
categories are not combined into a misleading native-case total.

Actual runtime is Electron43.4.0, embedded Node24.18.1, ABI148,
better-sqlite3 13.0.3 and SQLite3.53.4. Parent executable/bundle before/after
hashes remain equal. Candidate/source/typed freeze and original854 hashes are
unchanged; parent also confirms original D62dirty and retained incident evidence.

Both native deferred-FK COMMIT cases throw SQLITE_CONSTRAINT_FOREIGNKEY with
empty delivered topics, despite the service's event request being buffered.
Successful physical credential cascade emits only sites. RunResult identity,
arguments, full state and negative controls compare successfully. Missing enabled
and updated_at errors happen at prepare with identical native class/code/message;
missing is_builtin retains class/code/stage but the candidate message qualifies
site_configs.is_builtin. Both exact messages are preserved, not erased.

## Current Gate Status

Exact typed candidate, probe, bundle, first-run fixtures and evidence stay frozen.
Both complete strict programs and first actual-native proof pass; independent
design recommendation and explicit parent implementation approval are pending.
Permanent regression tests, independent implementation review and full gates
remain subsequent work even if the feasibility candidate is approved.
