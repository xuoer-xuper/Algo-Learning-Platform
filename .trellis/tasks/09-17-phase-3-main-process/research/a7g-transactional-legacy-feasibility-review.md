# A7g independent actual-evidence review

2026-12-07, Asia/Shanghai. **IMPLEMENTATION_GO for the reviewed two ordinary
UPDATEs in `updateScriptWithLegacyClaim`. No unresolved feasibility finding.**
The parent may activate the execution spec and implement the exact reviewed
helpers plus minimal wrapper substitution. This is not final acceptance of
permanent code, the full phase, or any release.

Reviewed the first parent-run evidence in
`algo-electron/tmp/a7g-transactional-legacy-feasibility/native-first-run-wg3hoR/`
and `native-first-result.json`, against the previously approved core/pre-native
source. The formal author report SHA256
`bfb95dd8fa426bdb105bd3918305d2fa5c1c5fca0f8930ff200c883efd924e3d`
accurately describes the observed results and their limits. The reviewer read
saved JSON/logs/source only; no database was reopened and no native test was
repeated.

## Findings (fixed)

None. No product, author execution source, dependency, retained fixture, Git
state, window or cursor change was needed. This review writes this research
report and an ignored independent `actual-evidence-review.json` only.

## Evidence reconciliation

The independent saved-data audit passed using pinned Node 22.23.2. It recomputed
all 418 frozen input hashes, actual bundle and log hashes, compared each child's
saved invocation/result, verified before/after input maps, and independently
compared the raw saved semantic rows. It did not rely only on PASS flags.

- Freeze remains
  `e67107ab072b1ae10bbdc2a607c214e53914e67ac7400c2513217f72385786ce`.
  All inputs match current bytes and all four before/after maps. Actual bundles
  match the pre-reviewed static bundles exactly. The candidate installer still
  executes the exact one-function/import substitution, with all other production
  sources retained; it is not an unchanged old-installer timing.
- All three serial Electron children exited 0 without signal. Runtime is
  Electron 43.4.0 / embedded Node 24.18.1 / ABI 148 / SQLite 3.53.4.
  The runner took 134.739 seconds; the parent shell record is exit 0 in
  135.584 seconds. These elapsed times include proof/setup work, not just queries.
- Native entries: 53 old/candidate pairs plus two closed-handle checks, 55 total.
  All paired saved rows match. All 32 controlled seam pairs match; all eight
  intentional wrong-implementation controls differ. The 100 probe completed
  trace entries reconcile with the paired native/seam/control/plan/cost groups;
  the two closed-handle checks are separately stored in the final evidence.
- Each actual installer has 14 behavioral cases and six measured cases.
  Independent equality passes for every recorded field except `elapsedMs`,
  including normalized full parent/child snapshots, outcomes and callback/event
  observations. Both 20-entry installer completion traces match their evidence.
- All 176 tracked connections closed: 136 direct fixtures, 20 old installer,
  20 candidate installer; zero close errors and zero remaining open handles.

Independent audit SHA256:
`4a4aa3489a737a0b97d5e3dca915ead6faccb7ee0474271649876e78aa2fab17`.
It records the source/evidence hashes, verification outcomes, causal summaries,
plans and complete timing samples. The author report's five primary evidence
hashes were independently recomputed and match.

## Actual contract witnesses

All 17 single-field cases preserve complete 27-column parents and four populated
child tables, exact selected UPDATE OF targets, claim/content raw vectors,
two clocks and one post-commit scripts notification. Full content has 20 raw
parameters. Empty/ignored-only cases roll back after claim without clock 2 or
content preparation. Getter traces preserve all ordered double reads, ignored
throwing getters remain unread, and ten strict-result seams reject 0, 2,
string 1, bigint 1 and false at each statement without leaked events. Original
guard/getDb/transaction-construction exception boundaries remain distinct.

The namespace-change diagnostic records claim changes 1 and content changes 0,
then full rollback; dropping the original namespace predicate instead returns
true and commits the changed namespace. Selected-only control adds an observable
name UPDATE OF event despite the same stored parent values. The raw-order wrong
implementation succeeds but stores code `23.0`, updated_at `icon-first` and
icon_url `code-second`; the reviewed candidate retains the original values.
Canonical UNIQUE, native content constraints, trigger rejection, readonly and
query-only outcomes/rollback agree with the independent original.

The real COMMIT witnesses are separate and complete:

- Top-level wrapper: both writes report changes 1, the callback completes inside
  a live transaction with canonical identity/new content, then deferred COMMIT
  failure yields public false, full rollback and no scripts event.
- Actual installer: inner callback completes with the new parent and old
  resources/idle state; outer callback completes with new resources/current
  state and result `legacy`, still inside the transaction. Outer COMMIT produces
  `SQLITE_CONSTRAINT_FOREIGNKEY`; all rows roll back and no event escapes.
  New destination is removed; reused destination remains. Resource/state
  rejection likewise occurs after the completed inner callback and rolls back.
- A caught inner rollback followed by successful outer work emits only sites,
  with original parent/children restored. Subscriber assertions are outside the
  guarded listener, so the no-leak result is not swallowed by event handling.

All actual installer cases report WAL/NORMAL, foreign keys enabled. Omitted,
null, empty and explicit sourceUrl values retain the documented distinct URL
and validator policies; user settings, values and permissions remain preserved.

## Bounded cost assessment

All 16 plans keep the indexed ID lookup. Candidate scalar subqueries/coroutines
increase EXPLAIN program size: no-trigger claim 93 to 137 instructions, single
content 53 to 112, full content 115 to 414; with selected triggers the respective
counts are 143 to 187, 103 to 162 and 341 to 640. These are static EXPLAIN counts,
not actual executed instruction counts. No sampled plan has OpenEphemeral.

| Three-sample median, milliseconds | Old | Candidate |
| --- | ---: | ---: |
| Two helpers, single / 64 B | 19.051 | 18.865 |
| Two helpers, full / 64 B | 18.200 | 21.031 |
| Two helpers, full / 4 MiB | 37.192 | 38.278 |
| Actual WAL installer / 64 B | 5.645 | 5.724 |
| Actual WAL installer / 4 MiB | 66.254 | 65.106 |

Direct helper samples include construction/prepare/run and two DELETE/FULL
autocommit writes after one warmup. Actual installer samples have no dedicated
warmup and include real file/parent/resource/state work, the listener and
callback observation reads; initialization and later assertions are excluded.
Installer payload sizes refer to the generated comment body plus an additional
metadata envelope. Serial ordering, small sample counts and filesystem costs
preclude speedup, performance equivalence, stable percentile or peak-memory
claims. The parent explicitly accepts these disclosed bounded costs for the
infrequent install path; no additional performance matrix is required here.

## Findings (not fixed)

None within the feasibility gate. Necessary permanent follow-up remains the
already adopted scope: exact helper/wrapper implementation, independent oracle
and focused/native regressions, real registered local/remote and UpdateService
coverage, file/source/shared-reference protections, spec/runner synchronization,
independent code review and normal full/UI/build/hooks/CI/integration gates.
UpdateService checking/error writes remain separate from installer rollback.
Standalone A7f UPDATE OR IGNORE retention is unchanged. No new scope or old-test
exception is granted by this review.

## Verification

- Lint: PASS, prior exact-input core typed and harness JS checks retained.
- TypeCheck: PASS, complete production/test and injected production checks;
  no redundant compiler run during this saved-evidence review.
- Tests: first actual native and both actual installer bundles PASS.
- Independent actual-evidence/hash/trace audit: PASS.
- Permanent implementation/full repository acceptance: not yet performed.
