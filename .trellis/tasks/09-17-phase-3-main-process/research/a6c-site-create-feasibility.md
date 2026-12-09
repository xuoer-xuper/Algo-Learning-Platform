# A6c Site Creation Exact Feasibility

2026-12-01. **Production remains NOT GO pending the independent final design
decision and parent approval.** The parent's first actual-native feasibility
run passes. This proves the recorded bounded candidate, not production
implementation or permanent acceptance. All native execution belongs to parent.

## Scope And Frozen Typed Candidate

Work is confined to `algo-electron/tmp/a6c-site-create-feasibility/` and this
report. No product/config/old-test changes, dependency operation, native launch,
Git operation, original D: access or old forensic fixture access/cleanup was
performed by this worker. Parent's859original source snapshot stays outside the
owned proof scope. No recursive agent was started; concurrency cap remains3.

`candidate.ts` defines a public eager `prepareCreateSiteInsert(db)` with a narrow
typed run facade. Its one-row CTE has fourteen SQL-wrapped placeholder
occurrences in the exact original order, including two now occurrences. The
outer INSERT SELECT has all sixteen schema keys in their existing order, with
aliased SQL literal is_builtin0 and deleted_atNULL. No Date encoder, fabricated
schema, private API, cast, default, conflict policy, extra query or lifecycle
ownership is introduced. Serialized JSON payload fields explicitly allow
undefined; public create input/result stays unchanged.

The complete candidate service retains getDb, one clock, data.id || UUID, eager
prepare, left-to-right original getter/JSON expressions, ignored native result,
unconditional sites event and captured id. Five optional arrays keep both reads
when the first value is truthy. `oracle.ts` contains independently transcribed
old15target/14argument INSERT and the literal original full create service.
`caller-oracle.ts` preserves the literal original confirmImportSites body,
including the id/includes evaluation outside the create catch.

The nine artifacts listed in `worker-typed-freeze.json` are frozen. Candidate
SHA256 is `9c19c4a9340f9b60738f60336fb00c807c4db239b7c3ffe04efa8560ad73d143`.
Original source byte copies and `oracle-provenance.json` retain provenance.
Parent reports verification against integrated Git1d9b093, not merely the
candidate's current filesystem: retained source and complete create/import
bodies match after export/indentation-only factory extraction. Independent
checker reports matching freeze hashes and both complete strict programs PASS.

## Compiler Evidence And Retained Authoring Failure

Pin Node22.23.2. From algo-electron, run:

```text
node node_modules/typescript/bin/tsc --noEmit --project tmp/a6c-site-create-feasibility/tsconfig.production.json
node node_modules/typescript/bin/tsc --noEmit --project tmp/a6c-site-create-feasibility/tsconfig.tests.json
```

Both final complete programs exit0. Extended configs preserve normal production
src/electron and test/env/preload includes plus the normal tsconfig.node reference;
they add candidate, original oracles and type-contract, without subset-only
checking or compiler relaxation. The type contract proves public signatures,
supplied-handle arguments, untouched RunResult and truthful JSONundefined types.

Retained authoring failure: the first oracle-generation command ran from the
package cwd but mistakenly prefixed paths with algo-electron. It failed with
FileNotFoundError before writing oracle/source copies. That shell then ran the
first compiler, producing TS2307 missing ./oracle and exit2. These are retained
in `typecheck-production-first.log/.exit` and `authoring-first-failure.txt`.
Corrected package-relative extraction then passed both complete programs without
changing candidate/query/types. Final `typecheck-production-complete.exit` and
`typecheck-tests-complete.exit` are0; successful commands had no output, and
PowerShell Tee did not create the corresponding empty .log files. Do not infer
missing output files are fabricated passing logs. Reviewer independently saved
its own actual full-program compiler logs. Parent's initial read-only provenance
script encoding failure and successful explicit-UTF8 retry are separate evidence.

## Probe Boundary And Evidence Model

`probe.mjs` is JavaScript to exercise intentional malformed raw inputs without
weakening or casting the frozen TypeScript candidate. It directly imports the
candidate and independent oracles. Syntax-only Node checks pass; they do not
load modules or execute native/database operations. Parent alone will bundle
and execute with actual installed Electron/better-sqlite3.

Every run creates a fresh contained run-* directory under the ignored proof
root, rejects symlink/realpath/cwd mismatches and retains all fixtures without
deletion. Synthetic physical tables come from frozen baseline SQL, not the
production initializer, migration ledger or recovery workflow. Exact current
DDL/rows/storage types/pragmas/counters are compared between independently
constructed old/candidate fixtures. This is not migration/startup acceptance.

Paired helper checks observe fourteen native arguments and reference identity,
native result identity/descriptors, errors and stage, full database state and no
unexpected topics. Service checks preserve original clocks/UUID/serialization,
partial writes, original import caller and actual notification scope. The probe
records exact paired outcomes; assertions escape operation outcome capture so
equal assertion failures cannot masquerade as parity.

Native behavior and controlled seams are separate evidence categories. Injected
getDb/clock/UUID/getter/toJSON/prepare/run/event/result faults are controlled,
even when actual native storage is also exercised. The small create IPC wrapper
is a manually transcribed controlled caller seam with unchanged actual input
schemas, not the actual registration/trusted sender/preload/transport. Later
permanent IPC tests must import real registration. No vault/login/real-OJ or
sender-boundary acceptance is claimed.

Probe coverage includes:

- Full/minimal payloads, malformed raw storage arguments, repeated captured now,
  UTF8/surrogate/NUL/literal identities, nullable helper IDs, conditional fallback,
  native binding containers/first-invalid order, bigint result, combined
  constraints, duplicate/builtin collision and query_only.
- Every original service getter/fault stage, all five optional conditional second
  reads, toJSON/array/cyclic/bigint/undefined paths, prepare-time input mutation,
  ignored native result getters/undefined, IGNORE0 events and captured return,
  guarded/reentrant listeners and exact import catch/count/builtin boundaries.
- BEFORE/AFTER NEW rows, IGNORE/FAIL/ABORT audit effects, caller-owned transaction,
  nested savepoint and actual deferred-FK COMMIT failure, explicit-handle prepared
  reuse, readonly/closed/replaced/reopened connection behavior.
- Behaviorally divergent unsafe controls: Date encoder, schema-order array
  binding, undefined substitution/missing key, conflict-ignore, stored-ID return,
  changes-gated event, early payload, cached optional getter, nullish-ID policy
  and extra-builtin binding. SQL spelling alone is not a negative-control signal.
  The early-payload/cached-getter/nullish-ID controls are standalone controlled
  JavaScript contrasts, not native query evidence. The extra binding uses scalar0
  with the original fourteen-bound container payload; both statements must
  succeed and show the independently expected builtin/time-cell divergence.

## Qualification And Cost Requirements

The candidate inserts explicit deleted_atNULL whereas old SQL omits it.
Equivalence remains proposed only for frozen030's nullable no-default column.
The probe retains paired changed-default, three missing-column and two view
diagnostics with exact errors/stages/state; a changed default or missing omitted
column can intentionally diverge. No startup guard is weakened or misrepresented
as per-write schema validation. Native feasibility must preserve these limits.

Actual EXPLAIN and EQP are collected for no-trigger/BEFORE/AFTER/both plans,
including opcodes that can reveal a trigger spool not labeled by EQP. Separate
construction/preparation, prepared run and full-call costs cover small, maximum
schema-accepted Unicode code-point input,4MiB ASCII domains and4M-code-unit CJK
domains, each without/with AFTER trigger. The maximum payload is validated by
the unchanged actual Zod schema, including astral code points and an over-limit
negative input. Large direct-call payloads are synthetic diagnostics, not IPC
supported limits. Timings are bounded sequential samples, not latency, memory
peak or performance-equivalence guarantees; notes timings are not reused.

Run evidence must include before/after proof source hashes, exact runtime,
qualified DDL pairs, plans/timings, command/bundle provenance and all handles
closed. Parent independently protects the859original files and previous evidence.
No fixture or failed attempt may be overwritten/deleted to obtain a green run.

## Current Gate

Complete type proof and independent static candidate/probe review pass. Reviewer
requested the scalar0 extra-bind behavioral control and an explicit service
enabled-truthiness matrix; both are included before freeze. The exact reviewed
probe is frozen in `worker-probe-freeze.json`, SHA256
`e90ee26b71023e653b9cb6dceb6a9c838f017fcc9581240da95339a252917915`.
Syntax-only check exits0. Parent then runs the frozen candidate once under actual
Electron; exact results follow. No worker native run or repeat execution occurred.

### First Actual-Native Result

Parent command/log/hash evidence: `algo-electron/tmp/drizzle-a6c-feasibility-first.log`,
`.exit` and `.hashes.json`; exit0. Full outcome is
`algo-electron/tmp/a6c-site-create-feasibility/run-o2gFQV/evidence.json`.
Frozen parent bundle SHA256 is
`9078db1160cacf0c955e09f791299c00243b4e40151767011510e1bf337d624b`.
Runtime is Electron43.4.0 / Node24.18.1 / ABI148 / better-sqlite313.0.3 /
SQLite3.53.4. The Node22.23.2 compiler runtime is not confused with native Node.

- PASS:219 native differential records,56 controlled records,11 rejecting unsafe
  controls and6 qualified-DDL records. These counts are proof records, not
  permanent test counts or whole-application acceptance.
- Every compared frozen030 case matches exact old outcome/trace/arguments/state,
  including helper fourteen arguments and original raw references, returned
  native result descriptors, constraints/trigger audit/counters, enabled
  truthiness, original event/import behavior and real deferred COMMIT failure.
- All529 opened handles close successfully;0 remain open and no close errors.
  Parent retains526 closed inventory entries and the run directory untouched.
  Probe before/after source hashes match. Parent separately freezes217 bundled
  inputs,25 typed/proof entries and5 native artifacts.
- Parent reports859 original source hashes,70 protected prior entries, original
  D62 dirty contents and retained forensic evidence remain unchanged. This
  worker only reads the new JSON/log evidence, not fixture databases.

### Actual DDL Qualification

All paired exact errors and state remain in evidence; no comparison erased a
message to make a damaged schema pass:

| Diagnostic | Original SQL | Candidate |
| --- | --- | --- |
| deleted_at DEFAULT73 | INSERT succeeds, deleted_at73 | INSERT succeeds, deleted_atNULL |
| deleted_at missing | INSERT succeeds | Prepare SqliteError/SQLITE_ERROR, `table site_configs has no column named deleted_at` |
| login_url_patterns_json missing | Prepare SqliteError/SQLITE_ERROR | Same exact message/class/code/stage |
| name missing | Prepare SqliteError/SQLITE_ERROR | Same exact message/class/code/stage |
| Complete-field view + INSTEAD OF trigger | changes0 with audited NEW fields | Exact paired outcome/state |
| View omitting deleted_at + INSTEAD OF trigger | changes0 with audit | Prepare SqliteError/SQLITE_ERROR missing deleted_at |

Thus the public sixteen-target INSERT is justified only against the qualified
frozen030 physical schema. It is not universal equivalence for changed defaults,
missing omitted columns or arbitrary views. Existing schema/startup guards and
future schema reassessment stay mandatory; no per-write schema check is added.

### Actual Plans And Bounded Costs

No-trigger candidate EXPLAIN shows constant-row coroutines and no OpenEphemeral.
BEFORE, AFTER and both diagnostic-trigger candidates each show a sixteen-column
OpenEphemeral spool (p2=16); corresponding old statements have none. EQP does
not label this spool MATERIALIZE. Existing site-credential FK lookup appears in
the native plans; no application credential query or secret access is added.

The following measured averages are milliseconds per operation, old/candidate.
Construction includes public builder creation and native prepare; run uses an
already-prepared statement; full combines construction and run. Samples use
fresh file-backed synthetic fixtures in their default DELETE journal mode.
Small-write7-9ms timings include disk-sync costs and are not production WAL
latency, a throughput forecast or evidence of equal performance. Memory samples
are not peak-memory measurements. No new optimization/cache is approved.

| Payload / trigger | Samples | Construction old/new | Prepared run old/new | Full old/new |
| --- | --- | --- | --- | --- |
| Small / none |160|0.008/0.191|7.688/7.542|7.713/7.887|
| Small / AFTER |160|0.010/0.141|7.869/9.380|7.839/8.245|
| Public code-point maximum / none |18|0.016/0.155|9.344/9.147|9.726/9.860|
| Public code-point maximum / AFTER |18|0.029/0.148|9.263/9.750|9.290/9.855|
|4MiB ASCII domains / none |6|0.041/0.249|15.259/15.572|15.351/15.771|
|4MiB ASCII domains / AFTER |6|0.031/0.196|15.630/17.514|15.401/18.034|
|4M-code-unit CJK domains / none |4|0.036/0.220|38.113/39.766|39.973/39.648|
|4M-code-unit CJK domains / AFTER |4|0.039/0.239|38.156/47.986|39.502/46.417|

The maximum public payload passes the unchanged actual schema with astral strings
at every bounded field/count; overlong name fails. Its recorded serialized proof
payload is576924bytes. Large direct-call diagnostic sizes include surrounding
JSON/payload overhead and do not redefine public IPC limits. Exact large-payload
state parity is asserted before retaining a compact comparison hash.

### Decision Still Required

Actual first-run evidence now supports the independent final design review.
That review must recommend the bounded schema/cost decision, and the parent must
persist an executable contract before production GO. Permanent tests/full lint/
both types/serial DB-native-full-UI-build/normal hooks and CI remain implementation
acceptance gates, not satisfied by these feasibility records. Existing A6a/A6b,
lists/update/seeds/security/UI/history/recovery and version boundaries stay frozen.
