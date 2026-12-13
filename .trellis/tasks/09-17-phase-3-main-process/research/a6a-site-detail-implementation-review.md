# A6a Site Detail Independent Implementation Review

2026-11-29. Managed C worktree, branch codex/drizzle-site-detail, base cc5bb64.
Active task: 09-17-phase-3-main-process. Review covers the complete production,
new-test, runner/config, spec/docs and task diff after both writers froze. No
delegation, native/global/UI/build execution, Git mutation, original D access or
retained recovery-database access by this reviewer.

## Recommendation

No remaining implementation blocker after the exact new-test correction below.
The reviewed detail-only code and permanent behavioral tests pass independent
checks; parent-run amended full/native/UI/build logs now also pass. Source is
re-frozen and ready for ordinary integration gates. Hooks and feature/integration
CI remain parent-owned subsequent work, not claimed complete by this report.

## Findings (Fixed)

### New Production-Source Assertion Violated The Architecture Guard

- File: algo-electron/tests/db/site-detail-reads.test.ts.
- Issue: the newly added test named "freezes the original SQL and unchanged
  mapper bodies independently of query construction" read production TypeScript
  source and compared AST bodies. Parent's first actual pnpm test:all stopped
  at the existing behavioral-test architecture guard. Passing types, lint and
  the earlier focused run did not establish this gate.
- Fix: after explicit parent authorization, reviewer removed exactly that one
  new static test and its now-unused TypeScript import. No behavioral test,
  original assertion, oracle, product code, scanner, allowlist, exclusion or
  runtime comparison was changed. No path indirection hides the same assertion.
- Proof: the pre-fix new file is retained at
  tmp/a6a-review-site-detail-reads-before-architecture-fix.ts; the exact removed
  block/import and resulting hash are recorded in
  tmp/a6a-review-exact-architecture-fix.json. Text comparison confirms exactly
  that removal and the other853 source files unchanged from the original854
  snapshot. Parent retains tmp/drizzle-a6a-all.log/.exit1 and both snapshots.
- Source provenance remains an explicit review check against Git base cc5bb64,
  not an asserted runtime behavior: tmp/drizzle-a6a-verify-contract.mjs still
  passes for the candidate helper/projection and independently frozen original
  SQL/mapper. All raw/DTO values, descriptors, native arguments, JSON provenance,
  errors, callers, security and negative controls remain exercised.
- Post-fix result: pinned full types, full lint, architecture22/22, formatting
  and39 focused files/254 tests pass. The new tests now total108:
  reads57 + callers17 + IPC34, plus the separate10-group native suite.

### Prior Protected-File Accounting Needed An Exact A6a Overlay

- Files: parent-owned tmp/drizzle-a5f-verify-protected.py and new
  tmp/drizzle-a6a-verify-prior-protected.py.
- Issue: the old A5f-only verifier correctly rejected vitest.config.ts because
  its historical approved edits did not include the new authorized native-suite
  exclusion. The A6a848-file exact-delta verifier already passed; this was an
  accounting mismatch, not an undisclosed product/config change.
- Fix by parent: add a separate overlay verifier retaining every original70
  hash and prior exact edit, then apply only the exact A6a native exclusion to
  the overlapping config file. The old record and verifier are unchanged.
- Independent verification passes65 byte-equivalent originals plus5 precisely
  authorized historical files. No whole-file rebaseline or wildcard exception.

### Stale Context Labels

- File: .trellis/tasks/09-17-phase-3-main-process/implement.jsonl.
- Issue: two new reasons still described the candidate/spec as production NOT
  GO or awaiting the design gate after the accepted spec had superseded it.
- Fix by parent: explicitly label the candidate as historical and the current
  spec as accepted detail-only scope. Reviewed the corrected entries; no runtime
  or source snapshot changes follow from this metadata correction.

## Findings (Not Fixed)

No remaining actionable production or test defect found in the accepted scope.
The following limits are intentional or belong to subsequent acceptance:

- Explicit16 projection is equivalent on frozen030, not arbitrarily changed
  DDL. Removing a discarded timestamp lets old SELECT-star/mapper succeed while
  the new query fails at prepare. Missing-ID failures retain native class/code/
  stage but can differ in quoted wording. Tests qualify only damaged-DDL cases;
  ordinary native/JSON errors still compare complete class/code/messages.
- The NULL-row invariant is an approved new diagnostic for an impossible native
  equality result. The controlled mock proves it precedes JSON parsing; it is
  not presented as old-query behavior on a reachable NULL-ID match.
- CookieVault and real OJ login/session integration remain a pre-existing manual
  coverage gap documented in tests/README.md. This review covers unchanged
  cookie-domain consumers, IPC contracts, session policy, credential suites and
  stored built-in authorization, not live cookies, passwords or real-site login.
  No new cookie/credential policy is approved by the detail refactor.
- Hooks/CI remain required. Parent's amended full/native/UI/build gate now
  passes, separately from the retained earlier architecture failure. No release,
  phase archive or broad site-domain completion follows from this review.

## Code And Scope Review

The only production delta is new site/detail.ts plus getSiteById's import/body.
The helper exactly matches the strictly compiled feasibility candidate after
normalizing import paths/comments: public Drizzle APIs, caller-owned handle,
schema-derived raw16 row, nullable stored ID, all three raw timestamp overrides
and exactly one original native placeholder value. There is no cache, lifecycle,
clock, event, input normalization, extra projected bind or catch-to-null path.

The service retains its original getDb position and synchronous public signature.
Missing rows return null; only storedId===null throws the agreed error. The
unchanged mapper receives the narrowed stored ID, not the JavaScript request.
Native encoding, diagnostic BLOB/integer values, strict numeric flags, optional
own undefined keys, JSON field order and nullish policy strings remain intact.

Both lists, all six write prepares, seed/import code, mapper/types and shared/
preload/IPC/renderer contracts remain unchanged. Callers still execute update
acquisition -> clock -> detail -> merge -> write -> event. Confirmation retains
the stored built-in guard before the separate update lookup; preview is not
authorization. sites:update stays absent, and no nullable ID is mapped to the
unfiltered CredentialVault.list(undefined) case.

Permanent tests use the independently frozen original SQL/mapper, not production
functions for expected values. They assert full rows/DTOs/descriptors, one actual
original argument, native/JSON error stage and identity, lifecycle/readonly/
transaction behavior, current-provider changes, all-three raw timestamps and
the four unsafe-conversion mechanisms. Caller tests preserve update getter/
write/event ordering and malformed/forged-import failure behavior. IPC tests
exercise the trusted-sender double and installed string/input schemas, exact
result/error forwarding and no sites:update surface; they do not claim native
IPC identity across serialization or real renderer authentication.

Runner additions are exactly two focused DB registrations and one new native
registration in the existing DB/all path, plus only that native suite's Vitest
exclusion. The original repositories.test.ts, all93 native groups and built-in
seven-site/reseed/forged-import assertions are byte-identical. No generic runner,
SQL-budget exception, schema/history change or old test allowance was added.

Spec, repository/test READMEs and SITE_ADAPTER_GUIDE record the raw16/one-bind/
stored-ID boundary and frozen030 limitation. Task artifacts explicitly retain
the two deferred site lists, writes, later domains and main-layout work. Parent
also synchronizes the local site README and marks the initial worker report as
historical after the architecture correction.

## Verification

All reviewer executable checks below use explicit pinned Node22.23.2 after an
initial shell/pnpm resolution diagnostic showed Node26.13.0. Earlier Node26
types/lint were green but are not used as accepted runtime evidence. The final
logs are new files; earlier checkpoints/failures remain retained.

- Lint: PASS, full ESLint with zero warnings after the correction;
  tmp/a6a-review-fixed-lint.log/.exit0.
- TypeCheck: PASS, both complete strict programs after the correction;
  tmp/a6a-review-fixed-typecheck.log/.exit0 and
  tmp/a6a-review-fixed-typecheck-tests.log/.exit0.
- Tests: PASS, UTC39files254 tests after the correction;
  tmp/a6a-review-fixed-focused-utc.log/.exit0. Includes all108 new Vitest tests
  and unchanged credential/security/tracking/submission/parser/script/session/
  preconnect/IPC/site-migration regressions. Prior same-set255 checkpoint includes
  the one subsequently removed static test and is not the final count.
- Architecture: PASS22/22 after correction;
  tmp/a6a-review-fixed-architecture.log/.exit0. No guard or allowlist edit.
- Format: PASS for all nine code/config paths; corrected reads file rechecked.
  git diff --check passes; only existing CRLF normalization warnings appear.
- Protection: original848 files with only3 exact authorized deltas pass; original
  protected70 overlay passes65 exact +5 precisely authorized historical files.
  Original native/app/service/oracle AST checks and exact A6a helper/oracle
  provenance pass. Amended854 snapshot is parent-owned
  tmp/drizzle-a6a-final-gate-source.json; no additional source fix is planned.
- Parent-run evidence inspected: first dedicated native suite10/10/no skips,
  tmp/drizzle-a6a-native-first.log/.exit0, actual Electron43.4.0/Node24.18.1/
  ABI148/SQLite3.53.4 and unchanged executable/bundle hashes. Its source is not
  changed by the focused static-test removal.
- Parent reports first pnpmDB50files1570 plus originalnative93/newnative10/app48
  and all old migration/recovery matrices pass before the static-test correction.
  This is a historical pre-correction DB count, not the final Vitest total.
- Final parent-run amended pnpm test:all: PASS240files3473, originalnative93,
  newnative10, realapp48 and UI18. Inspected
  tmp/drizzle-a6a-all-behavioral.log/.exit0; no skipped Vitest cases are reported,
  native new suite reports skipped0. This is a fresh successful run, not a
  relabeling of tmp/drizzle-a6a-all.log/.exit1.
- Final parent-run build:check: PASS, inspected tmp/drizzle-a6a-build.log/.exit0,
  including packaged-main better-sqlite3 external validation. Independently
  rehashed all854 files against the amended final snapshot after these gates:
  unchanged. No additional source edits are planned.
- Ordinary hooks/CI remain parent integration work. Original D and preserved
  incident accounting are parent-reported, not independently accessed or rerun
  by this reviewer.
