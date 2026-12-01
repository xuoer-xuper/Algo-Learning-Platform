# A6b Site Toggle/Delete Independent Design Review

2026-12-01. Branch codex/drizzle-site-toggle-delete, base
fc34a528c24798567a51369fd631c1f1af12975c, managed C worktree. Reviewer owns only
this report. No production/test/config/spec/task edits, Git mutation, native
execution, dependency installation, cleanup or D-drive access by this reviewer.

## Status: Bounded Implementation GO Recommended

No blocking design finding remains for the exact frozen candidate in
a6b-site-toggle-delete-candidate.md. Both complete strict programs pass, and the
parent-run actual Electron/native differential proof passes. Independently
reviewed source, provenance, frozen hashes and retained native evidence support
GO only for the two internal helpers, two crud.ts expression substitutions and
their import, plus separately owned new permanent behavioral tests. Parent must
persist exact implementation approval before production edits begin.

This supersedes the earlier feasibility NOT GO only for this bounded candidate.
It does not approve deferred site lists/writes/policies, integration, a release
or completion of A6/the phase. Permanent tests and final quality gates remain.

## Findings (Fixed)

- No candidate product defect required a reviewer edit. This report is the only
  reviewer-authored tracked change.
- Before the final probe freeze, the worker added matched literal/NUL/lone-
  surrogate/astral IDs and raw-now array/object/signed64-overflow cases requested
  by the reviewer. These exercise real matches and native binding diagnostics,
  rather than only missing-row behavior.
- The worker also addressed parent findings before the freeze: damaged-column
  snapshots use remaining columns and retain both exact errors, provider-close/
  replacement/reopen has successful writes, and deletion has a real deferred-FK
  COMMIT failure with native credential rollback. These are reviewed worker
  proof corrections, not reviewer product fixes or discarded failed native runs.

## Findings (Not Fixed)

- No unresolved blocker in the frozen candidate or its seven-section governing
  spec. The damaged-DDL wording difference below is an explicit accepted scope
  qualification, not a defect to conceal with error translation.
- Production implementation, permanent helper/service/IPC regressions and
  independent implementation review have not occurred at this checkpoint.
  Serial native/DB/full/UI/build, ordinary hooks and hosted feature/integration
  CI remain acceptance gates. Feasibility is not their substitute.
- Synthetic credentials exercise SQLite constraints/cascade only; their
  harmless envelope is not proof of vault encryption/decryption or live login.
  Real-OJ login/manual gaps remain outside this isolated proof.

## Exact Design Reviewed

- toggleSiteRow(db, id, enabled, now): Database.RunResult wraps only the supplied
  native handle. Public update/set/where/prepare/run keeps both SET targets as
  SQL-wrapped placeholders; current schema order produces [flag, now, id].
  enabled ? 1 : 0 is evaluated in the run object after native preparation.
  Explicit undefined stays a binding, not an omitted SET; no Date encoder runs.
- deleteCustomSiteRow(db, id): Database.RunResult uses the original equality
  plus literal SQL is_builtin=0 and exactly one raw ID binding. SQL zero, not
  mapper isBuiltin===false, remains authorization. Stored2/-1/REAL/TEXT/BLOB
  must not be broadly deletable. Native ON DELETE CASCADE does the deletion.
- Helpers return the untouched native object. No boolean shortcut, copying,
  validation, clock, event, lookup, transaction, RETURNING, lifecycle or cache is
  introduced. Diagnostic values do not widen the supported API/IPC types.
- Service order remains getDb -> one toggle-only nowMillis -> helper -> first
  changes comparison -> conditional sites event -> second changes comparison.
  Both independent property reads and original synchronous transaction scope
  remain, including IGNORE/FAIL/ABORT, reentrancy and actual COMMIT failure.
- Keep A6a detail, both lists, mapper/types, create/update/seeds/import,
  credentials/cookies, shared/IPC/preload/UI, schema/history/recovery/version
  untouched. Do not add a sites:update channel or credential notification.

The generated statements are exactly three UPDATE parameters and one DELETE
parameter; qualified identifier spelling is not a semantic authorization change:

```sql
update "site_configs" set "enabled" = ?, "updated_at" = ? where "site_configs"."id" = ?
delete from "site_configs" where ("site_configs"."id" = ? and "site_configs"."is_builtin" = 0)
```

## Provenance And Compiler Evidence

Proof directory: algo-electron/tmp/a6b-site-toggle-delete-feasibility/.
oracle.ts independently freezes original native SQL and both complete service
bodies from the Git base, not candidate-derived expectations. The retained
original-crud.ts.txt and oracle-provenance.json describe literal extraction.
The reviewer also ran the parent provenance verifier successfully.

Both temporary configs extend their original complete strict program, retaining
roots/references/options and adding candidate/oracle/type-contract only. The
contract checks native RunResult, exact helper parameter tuples and unchanged
public service signatures. No cast, type relaxation or private Drizzle API.

Reviewer independently ran, with Node22.23.2:

```text
node node_modules/typescript/bin/tsc --noEmit -p tmp/a6b-site-toggle-delete-feasibility/tsconfig.production.json
node node_modules/typescript/bin/tsc --noEmit -p tmp/a6b-site-toggle-delete-feasibility/tsconfig.tests.json
node node_modules/eslint/bin/eslint.js . --report-unused-disable-directives --max-warnings 0
```

All exit0. Retained reviewer logs/exits are
tmp/drizzle-a6b-review-typecheck, tmp/drizzle-a6b-review-typecheck-tests and
tmp/drizzle-a6b-review-baseline-lint with .log/.exit suffixes. The worker's first
complete compiler logs also pass. Full baseline lint ignores tmp/**, so it is
not a claim that the isolated candidate received typed ESLint coverage. The
candidate was manually inspected and checked by both complete strict programs.
An ignored-path prettier no-op is not counted as formatting verification.

Reviewer rehashed all eleven parent-typed-freeze.json entries and six
parent-probe-source-freeze.json entries after the native run: unchanged.
Selected SHA256 anchors:

```text
candidate.ts      a6ac635c48e5e20b070c696ab65aa8538b84e391a61d20577092c09122b0803c
oracle.ts         3a792a430187297382e9dfc5fbfabd6f0f6527a68789f263841732e9c0d63926
original-crud     37e734fb15a189962df6c8d8c30671336bbdf41e4ab1b22fab10ae2535564f14
probe.mjs         6b8987199f0ecbf103a8ab8e61f2c3c686e167b5d81061a880bf74bb5834397d
probe.bundle.mjs  4fc73b3629cdcbfb7d7df6875dc315f4812beaa18ebb3e4febf28c38bb8dc3ce
evidence.json     7a5843512fd08ff9b1d4d387bb802bbba309392192b3d3510281a2f41d8e0871
```

## Actual Native Evidence Reviewed

Parent owns the sole actual-native execution at this checkpoint. First run is
PASS/exit0 in tmp/drizzle-a6b-feasibility-first.log/.exit/.hashes.json. Evidence
is tmp/a6b-site-toggle-delete-feasibility/run-nRN5FZ/evidence.json; all synthetic
fixtures are retained, with parent-native-first-freeze.json and a file inventory.
Executable/bundle hashes match before and after. Runtime is Electron43.4.0,
embedded Node24.18.1, ABI148, better-sqlite3 13.0.3 and SQLite3.53.4.

The result contains137 native records,21 controlled seams,7 detected negative
controls and3 damaged-DDL qualifications. These are evidence categories, not a
permanent test-suite count. Reviewed assertions compare full raw tables/schema,
relevant storage classes/counters/PRAGMAs, exact binding vectors/reference order,
native result identity/descriptors, service values/errors/traces and topics.
Full snapshots are compared during execution; most persisted records summarize
the outcome/trace/topic rather than duplicating every snapshot.

Reviewer independently parsed the retained JSON and checked actual branches:

- All eight matched literal/NUL/surrogate/astral operations return true and emit
  sites. Missing/NULL/undefined operations still prepare/run; builtin deletion
  returns false while builtin toggle remains allowed.
- SQL flag2/-1/REAL/TEXT/BLOB refusals and safe-integer cases agree. Matched
  undefined/NULL/NaN raw time produces native NOTNULL, missing-row variants do
  not; array/object and signed64 overflow reach the original native diagnostics.
- Both query_only and real readonly fail at native run even for missing IDs.
  Exact UPDATE OF targets, native credential cascade, IGNORE false/no event and
  FAIL/ABORT error/effect comparisons pass with no application compensation.
- Both toggle and delete deferred-FK cases really fail with
  SQLITE_CONSTRAINT_FOREIGNKEY at transaction completion and deliver no topics.
  Caller rollback/caught savepoint, earlier partial-autocommit effects and
  throwing/reentrant listeners follow the original event boundary.
- Provider-close/replacement/reopen outcomes are [true,true,1]; closed handles
  retain native failure. Successful direct helpers return original results.
  Stateful changes getters and sentinel errors are separate controlled seams,
  not claims that native RunResult has such getters.
- All seven controls are detected: Date encoding, omitted undefined SET,
  binding reordering, extra builtin bind, early NULL return, DTO-false
  authorization and cached changes. The DTO control compares outcomes, so its
  rejection does not rely on different SQL spelling or bind vectors alone.

On damaged DDL, enabled and updated_at messages are identical. Removing
is_builtin yields old "no such column: is_builtin" versus candidate
"no such column: site_configs.is_builtin". Both exact messages are retained;
native SqliteError/SQLITE_ERROR/prepare stage agree. This is frozen030 scope,
not general error-message equivalence or permission to weaken startup checks.

## Spec, Observer And Acceptance Boundary

The seven sections in .trellis/spec/project/drizzle-site-toggle-delete.md match
the exact candidate and the observed native findings; no reviewer spec edit is
needed. Its initial NOT GO checkpoint is historical until parent records this
bounded decision. Required permanent tests remain obligations, not completed
claims. Parent reports original854 source/config/test and preserved D/recovery
proofs unchanged; this reviewer did not access D or rerun native gates.

Bounded observer search found no old toggle/delete SQL-spelling dependency
requiring an exception: repositories.test.ts uses actual SQL for builtin rules,
dataChangeNotifications.test.ts exercises missing deletion, IPC tests mock the
repository boundary, and A6a callers classify SELECT/write without asserting
these predicates. Keep A6a/all old tests byte-identical. No old observer
allowance, SQL-budget exception or source-text regression test is approved.

Recommendation: parent may approve exact bounded implementation with disjoint
helper/service/native/caller-test ownership. At most3 agents including parent;
parent alone owns native/Git/global gates. Final acceptance requires the real
production paths and new permanent tests, both strict programs/full lint,
independent implementation review, serial native/DB/full/UI/build, hooks and
hosted CI. No release, branch integration or phase archive follows from this
design review alone.
