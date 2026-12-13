# A7l resource DELETE: independent design/spec review

Reviewed 2026-12-08 (Asia/Shanghai) by /root/a7l_design_check.
Active task: .trellis/tasks/09-17-phase-3-main-process.
Workspace: C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform.

Decision: **DESIGN_GO / DRAFT_SPEC_GO** for the frozen inputs below.
This is source-only design approval. It does not activate A7l or certify any
implementation, type-check, lint, native/runtime, full-suite or CI result.

| Frozen input in research/tmp | SHA256 |
| --- | --- |
| a7l-resource-delete-design.md | d23e43db89ff3cdb1ae3a6a6a94099e86b31cc71929c1041bad6f52120122b05 |
| a7l-resource-delete-spec-draft.md | f431502b1f06e05990fcf3a9047a93e9539cc041607e658c28c14c7934123e71 |
| a7l-resource-delete-source-audit.json | a53fb7ddc816c7a076367be4549e4336e1185b05219ab3309cd60139b0696b67 |

## Findings (fixed)

None. No author draft, product, test, runner or activated spec was edited.

## Findings (not fixed)

No blocking design/spec finding. The drafts explicitly retain later
implementation and execution gates. No product or interface decision is pending
within the proposed single-DELETE scope.

Finite fixture clarification for implementation: the targeted BEFORE DELETE
installer failure must update an existing script with at least one seeded old
resource. Run that case with both a newly created destination file and an
identical reused destination file. A new parent with no matching resource would
not execute a row-level DELETE trigger and would not prove the intended failure
stage. "Fresh/reused" here describes the destination file, not absence/presence
of the database parent. Observe that the DELETE failure occurred, then check
parent/resources/state rollback, discarded topics, retained old/source files,
and the existing new-versus-reused destination cleanup behavior.

## Source review and decision basis

1. The current deleteUserScriptResources wrapper still has one literal DELETE
   with raw scriptId, no preliminary validation/query and no child-ID, parent or
   kind predicate. Its first changes read gates emitDataChanged(['scripts']);
   its second changes read is returned without boolean conversion. The proposed
   helper/import/result-initializer replacement preserves that order. Keeping
   the two final wrapper lines verbatim protects getter/emitter failure stages
   and native numeric counts, including multiple resources.

2. The installed public DELETE builder accepts the table and equality predicate,
   prepares eagerly and chooses run mode without returning. conditions.js keeps
   a bare Placeholder outside column encoding; fillPlaceholders returns the raw
   supplied value. better-sqlite3/session.js calls the provided handle's prepare,
   then returns stmt.run(...params) directly. The proposed helper therefore has
   the right source-level shape for one binding and native RunResult identity.
   Its ordinary public API also matches the accepted value-delete.ts pattern.
   No generated-SQL, compiler or native acceptance is inferred from this review.

3. createDrizzleClient wraps the supplied handle and does not open, migrate or
   close a database. The resource schema and independent baseline SQL preserve
   the script_id FK, both resource kinds, nullable text child identity and the
   existing uniqueness/check constraints. The proposed script_id-only DELETE
   does not depend on child identity or parent tombstone state. No schema change,
   date/BLOB conversion, clock, UUID, explicit transaction or lifecycle work is
   needed for this slice.

4. replaceUserScriptResources validates scriptId before deleting, retains the
   original string and then iterates resources. Its object spread follows the
   injected scriptId property. The complete existing upsert remains outside
   this change. Without a caller transaction, later iteration/getter/validation
   or SQL failure may leave deletion and earlier inserts committed and observed.
   The draft correctly forbids prevalidation, materialization, conditional
   deletion, event batching, compensation or a new transaction. Diagnostic
   enumerable scriptId overrides are labelled rather than made public inputs.

5. The actual installer is persistUserScriptInstall. Its callback writes the
   parent, replaces resources and conditionally writes update state inside
   runUserScriptTransaction. That wrapper places withDataChangeTransaction around
   the whole synchronous native transaction invocation, including COMMIT.
   Existing callback/commit failure and nested-scope behavior remain authoritative.
   Guarded subscribers require observation capture followed by assertions outside
   the listener; the plan explicitly requires that.

6. writeUserScriptImport stages files before persistence. It removes temporary
   and newly created destination files on failure, preserves a reused identical
   destination, and retains cleanup-error precedence. Successful persistence
   precedes removeReplacedManagedFile with its current source/shared/path guards.
   The draft separates these effects from database rollback and leaves the
   installer/import/runtime/update-state product unchanged.

7. Existing ordinary installer tests cover success, empty replacement, downstream
   resource INSERT failure, deferred COMMIT failure, new/reused files, cleanup
   precedence and sharing protections. Its resource failure helper selects
   BEFORE INSERT, so a finite deletion-stage addition is justified. The legacy
   caller suite already observes resource-delete order. The proposed focused,
   native and caller matrix covers the changed DELETE plus its observable
   callers without another feasibility/performance project or invented runtime
   delete API. Old assertions remain required.

8. The five-new/seven-modified file scope is coherent: one helper, independent
   full-wrapper/SQL oracle, focused test, native test and caller test; minimal
   repository change, exact runner/native exclusion and four READMEs. Parent
   separately owns specs/task records/Git and serialized execution. Independent
   whole-slice review, both complete type programs, full lint, related regressions,
   native/all/UI/build, normal hooks/push, exact feature CI, tested squash tree
   and exact integration CI remain delivery requirements.

## Provenance verification

- All three submitted document SHA256 values match exactly and remain frozen.
- All 42 audited files were read and compared. Thirty-five LF-normalized file
  hashes match the pre-A7k audit. The seven changed files are exactly the runtime
  repository, runner, Vitest config and four READMEs already recorded by the
  author's concurrent-A7k drift record; current hashes match that record.
- All 11 frozen excerpts match current normalized source exactly once, including
  DELETE/upsert/replacement/validation, installer and file cleanup, transaction,
  events and resource schema. The DELETE-wrapper LF SHA256 remains
  927a47849a947e58f4b06745bbd75329f127ac6f5e4b23e5c0dc4f6b75108901.
- Installed dependency inputs retain the audited hashes. Their relevant source
  paths are conditions.js, sql.js, sqlite-core/query-builders/delete.js,
  sqlite-core/dialect.js and better-sqlite3/session.js under drizzle-orm 0.45.4.
- Parent-provided A7j commit e74aa625451345813c64fda34088daf48279ab29 and
  historical repository blob e6e66fac2dfe1ba9ad5dc641e11d273f52bb251d were not
  independently fetched or verified through Git by this source-only reviewer.
  The current repository SHA256 is
  80f11fba28c2c3e8e78a24801df1e711fb7e91d98c6aed53e4f3ab33130188bb.

## Verification

- Source/document hashes and exact boundary excerpts: PASS.
- Lint: not run; source-only review, no implementation approval claimed.
- TypeCheck: not run; the later two complete programs remain required.
- Tests/native/UI/build: not run; no behavioral result claimed.
- No Git operation, dependency change, protected D-workspace access or recursive
  delegation occurred. Only this report and its review-audit receipt were written.

## Activation boundary

Wait for exact A7k integrated acceptance. Reconcile the frozen DELETE, callers,
event/transaction/schema and installed dependency inputs against that accepted
squash, retaining this prechange audit. Record the accepted commit/tree/repository
blob in the permanent oracle provenance. Any semantic boundary drift requires
renewed review. Activate the spec only after that reconciliation; then obtain
separate whole-slice implementation review and execution evidence. Phase 3 and
draft PR8 remain open.
