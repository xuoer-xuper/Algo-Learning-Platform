# A6e Remaining Site Queries: Independent Static Review

Status: **NOT GO for executable feasibility or implementation**. The static
inventory is accepted as a decision handoff, not as a binding-contract exception
or a compiled/native candidate. Only this new review file is reviewer-owned.
No product, configuration, old test, previous report, retained database or
original D-worktree file is changed. No compiler, lint, test, native runtime,
SQLite connection or Git command is run for this review.

Reviewed author report: `a6e-site-remaining-precheck.md`, corrected SHA256
`BEF2B8439880AC7C852A121A5493B1A083ABBA39DCB3F0D50FFF669B2001E1C6`.
The reference state is parent-accepted A6d integration `b64134e`; its evidence
does not establish any A6e gate. Product paths below are relative to
`algo-electron/`.

## Recommendation

Prefer a **seed COALESCE UPDATE-only binding-representability decision** next.
Retain the native INSERT OR IGNORE and both lists exactly. Do not begin an
executable candidate merely because the normal seven seeds contain strings.
Choose a separately reviewed exact public-API strategy, an explicitly bounded
internal-payload qualification with disclosed divergent cases, or continued
native UPDATE. No such choice is approved here, and no exact representation is
established by this review. This is not a proof that every public strategy is
impossible. If no acceptable strategy or qualification exists, leave UPDATE
native and research another bounded slice rather than forcing a conversion.

Successful future UPDATE-only work would remove one of the four remaining site
constructors, not complete the site domain or Phase 3.

## Findings (Fixed)

- File: `research/a6e-site-remaining-precheck.md`, Future Proof Gates.
- Issue: The original phrase "main and renderer/preload TypeScript programs"
  did not name the actual two complete strict gates and could omit test coverage.
- Fix: At parent and independent-review request, the report owner now requires
  complete production `tsconfig.json` and complete `tsconfig.tests.json`, with
  inherited strict settings, original includes and references retained, plus
  full lint before future actual-native feasibility. No config or product
  changes accompany this wording correction. The corrected hash is recorded
  above. No other mechanical issue is found in the static report.

## Findings (Not Fixed)

### Named-Object Binding Requires A Decision

`electron/db/repositories/site/builtins.ts:145` prepares seven COALESCE targets;
`:173` passes one object with eight own properties to native UPDATE. Object
construction reads id first, but native named lookup visits the seven values
in SQL parameter order and id last. These are separate observable stages.

Installed `better-sqlite3/src/util/binder.cpp:120` checks ownership, gets and
binds each value before proceeding. Missing/inherited keys, getters, object
prototypes, arrays and object-valued properties therefore cannot be assumed
equivalent to positional binding. Installed Drizzle `sql/sql.js:361` uses `in`
and resolves placeholders before native binding; `better-sqlite3/session.js:69`
then spreads the resulting array into native run. Direct SET additionally follows
schema order in `sqlite-core/dialect.js:65`, moving cookie/adapter ahead of the
login fields. A scalar CTE can control order without automatically restoring
the one-object protocol or first-error interleaving.

The actual private seed service builds an ordinary eight-own-data-property
payload; arbitrary caller-provided objects are not a public seed API. Future
proof must distinguish actual service inputs from controlled binding seams,
without silently discarding the latter or claiming them as real public inputs.
Do not export seeds for testing, emulate native diagnostics, normalize errors,
fabricate schema order, patch dependencies or hide a raw/private driver bridge.
This unresolved compatibility/design decision is not a safe local code fix.

### INSERT Is Not A Drop-In Conflict Conversion

`builtins.ts:140` uses INSERT OR IGNORE, thirteen positional arguments, literal
enabled/builtin flags and fifteen targets while omitting deleted_at. Installed
`.onConflictDoNothing()` emits ON CONFLICT DO NOTHING, which does not preserve
OR IGNORE handling of NOT NULL/CHECK violations or all trigger conflicts.
Neither the A6c create helper nor a normal seven-row success proves equivalence.
Any INSERT conversion needs a separate conflict/default/raw-binding decision;
retain the existing SQL and call site during the recommended UPDATE-only work.

### Lists Need Read And Security Policies

`site/crud.ts:12` and `:20` are zero-bind SELECT-star reads, followed by whole-row
materialization and the unchanged mapper. Keep is_builtin DESC/name ASC for all
sites and literal enabled=1/name ASC for enabled sites. No deleted predicate,
ID tie-break, JS sort, row filtering or catch-to-empty belongs in a translation.
Full sixteen raw columns and the thirteen-key mapper remain relevant, including
discarded timestamps, numeric flag comparisons and JSON failure order.

The schema permits repeated NULL primary keys. A6a detail's equality proof does
not apply to either list. String-only shared site schemas are reused by create,
import/conflict and input paths; widening them is not a read-only correction.
Parser first-match/adapter fallback, script bindings/caches, site and credential
UI identity/actions, capture/autofill and version2 export each need an explicit
policy. The current credential vault rejects null, while undefined requests an
unfiltered list (`credentials/credentialVaultCore.ts:127`). Never convert null
to undefined to satisfy types or silently skip a matching row to select another
site. These public/security decisions are outside this static task.

## Preserved Service Boundary

Independent source reading confirms the author's seed orchestration inventory:

- Acquire one handle, capture one time, prepare INSERT then UPDATE before the
  first iterator/field/JSON operation. A failed UPDATE prepare allows no INSERT.
- Keep seven seeds and literal configuration in their original order; run
  INSERT, then independently serialize/build/run UPDATE for every iteration.
  Only the later result-property OR short-circuits, never UPDATE execution.
- Read inserted.changes once after both writes; read updated.changes once only
  if needed. Preserve result/error identity, per-iteration sites notifications,
  void return and original subscriber isolation. Add no catch or transaction.
- Preserve earlier autocommit writes/events on a later failure and an INSERT
  committed before that iteration's UPDATE failure without an event. Caller
  transaction, savepoint and real COMMIT notification behavior stays external.
- Keep exactly seven SET targets and SQL id/builtin1 predicates, including
  tombstones and matching unchanged rows. Only SQL NULL fills; empty/malformed
  non-null data, disabled builtin state and all nine excluded columns remain.

Startup seeds after initDb and before installing the enabled-site fetcher and
constructing/refreshing dependent services (`electron/app/mainServices.ts:21`).
Failure at this point must not silently continue initialization. Existing
seven-site/reseed/builtin-import, migration028/login, tracking, parser, script,
credential and strict IPC tests remain exact. Direct sites:update stays absent;
no URL/selector/trusted-sender/main-only-secret policy is relaxed.

## Finite Gates Before Any Future GO

1. Record the exact binding-contract decision and its scope. Freeze an exact
   public candidate only after separate authorization; keep native INSERT and
   all seed literals unchanged. Parent establishes original-SQL/full-service
   provenance; an oracle must not import candidate expectations.
2. Pass both complete strict programs and full lint, preserving all original
   coverage/options/references. Controlled private-seed/result seams must be
   labeled honestly; no compile-only or mock result is native proof.
3. After explicit separate authorization, parent uses the installed Electron/
   better-sqlite3 runtime on fresh synthetic fixtures. Prove named-container
   ownership/missing/inherited/unused/getter/first-error distinctions, complete
   service prepare/JSON/result stages, all sixteen stored cells and related
   state, seven UPDATE OF targets/nine exclusions, NULL/non-null mixed reseeds,
   custom/builtin/tombstone behavior, triggers, readonly failures, partial
   autocommit, savepoints and actual deferred-FK COMMIT failures.
4. Require distinguishing unsafe controls with intended outcome/state witnesses.
   Assert operation traces before observed-handle test readback; keep assertion
   errors outside operation captures. Preserve every failed attempt and closed
   fixture. Frozen030/diagnostic DDL qualifications and the retained INSERT's
   eager-failure precedence must be explicit.
5. Measure any new CTE/work on this actual reused UPDATE and seven-site startup
   flow, including fresh/partial/complete rows and stated trigger/journal scope.
   Prior A6c/d cost evidence does not prove this path. No cache/transaction may
   conceal overhead or change effects. Independently review the evidence and
   governing spec before product implementation; permanent, global, UI/build,
   normal-hook and feature/integration CI acceptance remain subsequent gates.

The author's report supplies the detailed test matrix. These gates authorize
none of its execution now, no old observer/budget exception and no list-policy
change. There is no release, version bump, phase archive or original-D work here.

## Read-Only A6d Handoff Check

Current PRD/design/implementation/task/spec/migration text records A6d accepted,
while historical feasibility/pending checkpoints remain visibly superseded.
Session30 and index total30 agree on work4347ba2, squashb64134e and tree315c33c2.
The retained DB/full/build logs and exit0 sidecars support DB53files1916,
full246files4036, native93/10/15/15/16, app48, UI18 and build PASS. Retained PR8
CI/PR records show required checks successful in46657156617 onb64134e and PR8
OPEN/draft/base dev; manual installer jobs are not asserted. PR48CI46655560818
matches the accepted parent record. No new execution is claimed here.

The failed permanent native15/16 observation and exact assertion-order repair,
separate16/16 pass and retained448/457 fixtures remain disclosed. A6e's new
design/implementation/migration sections correctly leave the binding decision
and executable feasibility open. This read-only check finds no handoff blocker;
parent still owns documentation commit/push/required CI and final record updates.

## Verification

- Static source, installed-library, consumer and corrected-report review: PASS.
- Handoff record/retained-log consistency: PASS; historical evidence, not a rerun.
- Lint: NOT RUN for A6e; no executable candidate or product edit is authorized.
- TypeCheck: NOT RUN for A6e; both complete programs remain mandatory later.
- Tests/native/build: NOT RUN for A6e; A6d PASS is not A6e verification.
- Implementation decision: NOT GO until the explicit binding gate and later
  separately authorized proof are satisfied.
