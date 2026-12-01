# A6c Site Creation Independent Design Review

2026-12-01. Active task09-17-phase-3-main-process, managed C worktree, branch
codex/drizzle-site-create, integrated base1d9b09308709f840ccda51f2a3b4cdfac67cc0ab.
Reviewer owns only this report. No product/test/config/spec/task edits, Git
operation, native execution, dependency operation, cleanup, D-drive access or
recursive delegation was performed by this reviewer.

## Status: Bounded Implementation GO Recommended

No blocking defect remains in the exact frozen candidate after both complete
strict programs and the first parent-owned actual-native run pass. Independent
source/provenance/hash/result/plan review supports the eager create-only
conversion. Parent explicitly accepts the frozen030 and measured-cost
qualifications in .trellis/spec/project/drizzle-site-create.md before production
edits. All seven sections were reviewed and match the candidate and evidence.

This recommends only new site/create.ts, the single createSite INSERT-expression
substitution/import in site/crud.ts, and separately owned permanent regressions.
It does not accept implementation, integration, release, all A6 or phase3.
Both lists, update/two seeds, A6a/A6b, import policy, public types/IPC/preload/UI,
security, schema/history/recovery/layout/version and old tests remain unchanged.

## Findings (Fixed)

- No candidate product defect required a reviewer edit. This report is the
  reviewer's only authored file.
- Probe extra-builtin control originally inserted an empty array. That tested
  a malformed missing native binding, not the required literal0-to-bound0
  incompatibility. At reviewer request the worker changed it to scalar0 and
  asserted both native writes succeed but their stored builtin/time cells
  differ. The actual first run confirms this representative negative control.
- The worker added ten direct service enabled-truthiness cases at reviewer
  request. Raw helper0 alone did not exercise the service's truthy conversion.
  Actual rows now confirm falsey values become0 and truthy values become1.
- Worker/parent authoring corrections also retained the selected-ID control's
  matched clock, declared prepare-mutation input, assertions escaping outcome
  capture, lifecycle-effect checks, controlled result/cycle paths, explicit
  manual-IPC classification and source/handle closure accounting. These were
  pre-freeze harness corrections, not discarded failed native runs.

## Findings (Not Fixed)

- No unresolved blocker in the exact candidate or governing spec. ExplicitNULL
  versus omitted deleted_at is not universally equivalent; altered-DDL differences are
  retained below. Parent records the explicit narrow schema acceptance, not error
  translation, a per-write guard or a broader equivalence claim.
- The public CTE has measured construction overhead and a sixteen-column
  temporary spool under diagnostic triggers. This is a design/cost acceptance,
  not a mechanical fix. No cache, private API or alternate SQL is approved.
- Production paths, permanent helper/service/native/real-registration IPC
  regressions and final implementation review are still pending. Both complete
  types/full lint and serial DB/native/full/UI/build, hooks and hosted CI remain
  required after implementation. Feasibility does not satisfy these gates.
- Caller feasibility uses copied original service/import bodies and a manually
  transcribed create IPC seam with real input schemas, not registered IPC,
  trusted sender, transport, vault/login or real-OJ acceptance. Import overwrite
  update is unchanged, not newly implemented or broadly tested by this probe.

## Exact Candidate And Caller Boundary

prepareCreateSiteInsert(db: Database.Database) eagerly prepares once and returns
a narrow run(CreateSiteValues): Database.RunResult facade. The public
site_create_values CTE selects from constant (select 1), carrying fourteen raw
SQL-wrapped placeholder occurrences in the original order:

```text
id, name, domainsJson, homeUrl, enabled,
problemUrlPatternsJson, submitUrlPatternsJson, loginUrlPatternsJson,
loginUsernameSelectorsJson, loginPasswordSelectorsJson, cookiePolicy, adapter,
now, now
```

The outer public INSERT SELECT projects all sixteen schema fields in schema
order, with aliased literal is_builtin0/deleted_atNULL. It does not bind zero,
encode Date, mutate schema metadata, use private APIs/casts/raw INSERT, apply
defaults/conflict policy or inspect/copy the native result. JSON payload types
truthfully retain undefined without widening public input/output. Both now
occurrences preserve the captured raw value/reference in diagnostic checks.

The candidate service clone changes only the eager preparation/run expression.
Order stays getDb -> one clock -> data.id || conditional UUID -> prepare ->
original left-to-right getter/JSON expressions -> run -> unconditional sites
event -> captured id. Every optional array retains its truthiness read and
conditional second getter. JSON.stringify errors, late serialization before
native binding, cookie/adapter nullish handling, enabled truthiness and original
UUID fallback remain. No post-event payload read, lookup, validation, lifecycle,
cache, catch, transaction or compensation is introduced. IGNORE0 still emits
and returns the captured JS identity, not a selected stored representation.

Original import first evaluates overwriteIds.includes(site.id) outside the
create catch. Only its create/increment branch catches creation failures;
IGNORE0 counts as imported, duplicates do not upsert, earlier autocommit state
survives. Stored-builtin overwrite guard and update path remain unchanged.
The controlled create caller refreshes after successful service return,
including IGNORE0; service failure skips refresh, and refresh failure can follow
committed state. Permanent tests must use the actual registered IPC path.

## Provenance And Independent Compiler Checks

Proof root: algo-electron/tmp/a6c-site-create-feasibility/. oracle.ts contains
the independently retained original fifteen-target/fourteen-argument SQL and
full create service. caller-oracle.ts retains the full original import body.
Reviewer compared original body tokens and retained source copies; parent
separately verified exact Git1d9b093 provenance and extraction-only indentation/
export changes in tmp/drizzle-a6c-parent-provenance-utf8.log/.exit0.

Both temporary configs preserve the normal complete strict roots, options and
references, adding candidate/oracles/type-contract. The type contract checks
unchanged public signatures, explicit native handle, native RunResult and
truthful serialized undefined. Reviewer independently ran with Node22.23.2:

```text
node node_modules/typescript/bin/tsc --noEmit -p tmp/a6c-site-create-feasibility/tsconfig.production.json
node node_modules/typescript/bin/tsc --noEmit -p tmp/a6c-site-create-feasibility/tsconfig.tests.json
node node_modules/eslint/bin/eslint.js . --report-unused-disable-directives --max-warnings 0
```

All exit0. Logs/exits: tmp/drizzle-a6c-design-review-typecheck,
tmp/drizzle-a6c-design-review-typecheck-tests and
tmp/drizzle-a6c-design-review-baseline-lint with .log/.exit suffixes.
Full baseline lint ignores tmp/**, so this is not candidate typed-ESLint
coverage. Candidate/query/types were manually inspected and compiled in both
complete programs; no compiler relaxation or ignored-path lint success claim.

The worker retained its initial package-cwd extraction typo/FileNotFoundError
and premature compiler TS2307 missing ./oracle/exit2 in
authoring-first-failure.txt and typecheck-production-first.log/.exit. Correcting
extraction passed both programs without changing the frozen candidate. The
parent's initial provenance encoding failure and successful UTF8 retry are
separate retained authoring evidence. The first actual native run passed.

After native completion the reviewer independently rehashed all25 entries in
parent-typed-freeze.json,217 in parent-bundle-freeze.json,5 in
parent-native-first-freeze.json and all12 evidence sourceBefore/sourceAfter
entries: unchanged. Selected SHA256 anchors:

```text
candidate.ts       9c19c4a9340f9b60738f60336fb00c807c4db239b7c3ffe04efa8560ad73d143
oracle.ts          774ea13c9fff27be236ac3e464b869878be91a0e23d814786d5e532463ef57db
caller-oracle.ts   46eee1d111c77400196a438be4c23274ef3fb0869738eddd6421078af17e400e
probe.mjs          e90ee26b71023e653b9cb6dceb6a9c838f017fcc9581240da95339a252917915
parent-probe.mjs   9078db1160cacf0c955e09f791299c00243b4e40151767011510e1bf337d624b
evidence.json      18cc262fd33b4f13bde15134f166bf13635fcb933823bb70c0abd44c193f786d
```

## Actual Native Evidence Reviewed

Parent first execution: tmp/drizzle-a6c-feasibility-first.log/.exit/.hashes.json,
PASS/exit0. Evidence: tmp/a6c-site-create-feasibility/run-o2gFQV/evidence.json.
Executable and bundled source hashes agree before/after. Actual runtime:
Electron43.4.0, embedded Node24.18.1, ABI148, better-sqlite3 13.0.3 and
SQLite3.53.4; bundled Drizzle is installed0.45.4. All529 opened handles closed,
zero close errors/remaining handles, sourceStable true. Fixtures are retained.

There are219 native-category records,56 controlled seams,11 detected unsafe
controls and6 qualified-DDL records. These are feasibility evidence categories,
not a permanent-suite or real-app test count. Native-category cases still use
injected deterministic clocks/UUID and copied service dependencies. Three of
the11 unsafe controls are standalone JavaScript semantic controls; the manual
IPC seam and synthetic result/getter faults are explicitly controlled.

Pairs use fresh synthetic full baseline physical DDL, not production startup,
migration initialization/ledger or recovery. Assertions compare full table rows,
schema, all sixteen site storage classes, counters/PRAGMAs, native vectors and
result/error boundaries, traces and topics. Representative BEFORE/AFTER NEW
fields are audited. Most records retain the equal old observation after exact
pair comparison; large payload records retain comparison/hash summaries.
Qualified-DDL and unsafe-control records retain both sides.

Independent parsing confirms actual branches:

- Raw NULL/undefined/TEXT/BLOB/bigint/fraction/extreme time, binding containers,
  multiple-invalid priority, full/minimal payloads and safe-integer result pass.
  Helper returns exact native result/descriptors; malformed raw data is not an
  expansion of supported public input. Both repeated now slots retain identity.
- IGNORE returns changes0 with an audit effect, emits sites and returns id.
  FAIL keeps its earlier trigger audit but emits no success topic; ABORT removes
  that audit. Duplicate/builtin collisions retain native primary-key failure.
- All getter fault stages and optional second reads preserve order. Cycles/
  bigint/toJSON failures happen at their original serialization stage. Real
  writes followed by controlled undefined/throwing result getters still succeed
  without inspecting result fields. Listener mutation/reentrancy returns the
  captured outer id and observes committed outer then nested rows.
- Real outer rollback/deferred-FK COMMIT failure leave only the fixture builtin
  and no scoped topics. Nested savepoint rollback keeps site/kept, drops the
  inner row and emits one sites topic after commit. Deferred failure is actual
  SQLITE_CONSTRAINT_FOREIGNKEY on transaction completion, not a fake throw.
- Import returns imported3/overwritten0 with only new/after rows plus builtin;
  successful IGNORE contributes the third count/topic. Outer id/includes throws
  escape, while inner create-id failure is caught and the later item succeeds.
- Closed prepare/run are native TypeError; readonly is SQLITE_READONLY with
  unchanged state. Prepared reuse, alternate/current replacement and reopened
  handle write correctly. No helper lifecycle or extra-query ownership appears.
- All11 controls diverge behaviorally. Schema-order and extra bound0 controls
  both write successfully but store different cells. The zero control yields
  old builtin0/created session-only/updated synthetic versus unsafe builtin
  session-only/created synthetic/updated0. Selected-ID control uses equal clocks
  and distinguishes returned lone surrogate from stored replacement character.

## Frozen030 And Plan/Cost Qualifications

Parent accepts old omission versus explicit deleted_atNULL only for the
unchanged frozen030 nullable/no-default column. Actual retained diagnostics:

| Altered schema | Old | Candidate |
| --- | --- | --- |
| deleted_at DEFAULT73 | Successful stored73 | Successful storedNULL |
| Missing deleted_at | Successful write | SQLITE_ERROR at prepare |
| Missing login_url_patterns_json | SQLITE_ERROR at prepare | Same exact error/stage |
| Missing name | SQLITE_ERROR at prepare | Same exact error/stage |
| Full-field view plus INSTEAD OF trigger | Successful changes0/audit | Exact paired result/state |
| View omitting deleted_at | Successful changes0/audit | SQLITE_ERROR at prepare |

Missing deleted_at error is "table site_configs has no column named deleted_at".
No general damaged-DDL/message/view equivalence or per-write schema validation
is claimed. Startup/recovery guards must stay unchanged; future schema changes
must revisit omission equivalence.

No-trigger plans have no OpenEphemeral in either query; candidate adds constant
coroutines and78 opcodes versus old45. Candidate EQP also reports the indexed
site_credentials FK search; its FkIfZero opcode conditionally skips that work.
Do not call SQLite's internal plan identical or constant-only. With BEFORE,
AFTER or both diagnostic triggers, candidate has OpenEphemeral p2=16 while old
does not; EQP does not print MATERIALIZE. Frozen030 has no site INSERT trigger.

Observed full prepare/run mean milliseconds (old -> candidate):

| Payload / iterations | No trigger | AFTER trigger |
| --- | --- | --- |
| Small /160 | 7.713 ->7.887 | 7.839 ->8.245 |
| Maximum public code points /18 | 9.726 ->9.860 | 9.290 ->9.855 |
| Synthetic4MiB ASCII domains /6 | 15.351 ->15.771 | 15.401 ->18.034 |
| Synthetic4M CJK code units /4 | 39.973 ->39.648 | 39.502 ->46.417 |

Small construction alone is old8.04/new190.59us without triggers and
old10.41/new140.50us with AFTER trigger. Prepared-run and memory observations
are retained separately in evidence. Maximum public input is576924 serialized
measurement bytes, validated by unchanged Zod Unicode-code-point maxima and an
over-limit negative input. Large direct-call cases are not supported IPC sizes.

These are sequential file-backed default DELETE-journal samples, not production
WAL latency or a benchmark of equal persistence settings. Disk synchronization,
warmup/order, GC and small sample sizes limit comparisons. Before/after process
memory snapshots are not per-call allocations or peak-memory guarantees. The
construction and trigger-spool overhead is disclosed rather than optimized away
or dismissed because the file-write sample is larger. Parent explicitly accepts
this cost; no cache or borrowed notes performance conclusion is justified.

## Observer, Spec And Remaining Gates

Bounded search found no old create SQL-spelling observer requiring an exception.
Existing A6a caller classification distinguishes SELECT/write and accepts the
CTE as a write; repository/data-events/IPC old assertions need no weakening.
Keep old tests, native evidence and A6a/A6b behavior exact. No SQL-budget or
scanner exception is authorized.

Parent reports859original product/config/test files and prior protected/source/
recovery/D62 inventories unchanged. This reviewer did not access D, old forensic
databases or execute native/global gates. The parent-owned seven-section spec,
project index/data-refresh linkage and current PRD/design/implement approval
match this review. Earlier NOT GO entries remain historical checkpoints; the
new approval is bounded implementation GO, not final acceptance.

With that explicit approval, implement only the frozen helper/expression and new
independent regressions. Verify real registered create/confirm callers, ordinary
and controlled service paths, native full state/events/actual COMMIT, both full
strict programs and full project lint. Require independent implementation review
and parent serial native/DB/full/UI/build, protected hashes, normal hooks and
feature/integration CI. Concurrency remains at most3 total. No release, main/dev
integration, phase archive or acceptance of later site queries follows here.
