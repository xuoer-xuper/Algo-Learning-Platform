# A7d independent implementation review: user-script creation

2026-12-05, Asia/Shanghai. **Source-review GO after one new native-test correction.**
The permanent helper/wrapper match the approved candidate; independent full types,
full project lint and432 combined UTC tests pass. Parent's corrected actual-native
suite passes14/14. No unresolved product or test blocker remains. Parent still owns
full/native/UI/build, source preservation, hooks/push, feature CI and exact tested
merge-tree/integration CI before final A7d acceptance. Phase3 stays open.

Reviewed only in the managed C worktree on `codex/drizzle-user-script-create` from
accepted A7c baseline64a47e3. No Git mutation, original D access, runtime/ABI install,
native/UI/build/full-suite run, retained database reopening or window/cursor input
occurred in this reviewer turn. The reviewer changed only the newly added native
test identified below, plus this report and ignored review evidence. Parent-owned
spec/docs/runner and the caller worker's file were not edited.

## Scope and evidence reviewed

Read current task PRD/design/implementation/check context; installed
`project/drizzle-user-script-create.md` and the new narrow data-refresh exception;
the accepted design/feasibility/independent review; all new helper/wrapper/oracle/
focused/native/caller code; relevant fixtures, actual installer/file/transaction/
event paths; runner registration, exact Vitest exclusion and affected READMEs.
Core and native/caller implementation reports were also inspected.

Parent's `permanent-source-provenance.json` records exact original SQL/full-wrapper
AST against baseline64a47e3, accepted helper AST after comment/import normalization,
accepted wrapper and every unrelated statement unchanged. Only the expected helper
import was added. This was corroborated by reading the permanent source and matching
the frozen core file hashes. The oracle retains original SQL independently and does
not reuse the candidate's mapping or predicates.

The permanent product change is limited to:

- `electron/db/repositories/userScript/create.ts`: exact eager public CTE/typed
  INSERT SELECT over the supplied connection.
- `electron/db/repositories/userScript/mutations.ts`: one import and one original
  prepare/run expression replacement. Other mutations, public signature/types,
  caller logic, schema/history, lifecycle and transaction ownership are preserved.

Parent's baseline preservation records report1232 original non-Trellis files,
only7 authorized existing-file changes, and original D's62 dirty entries/HEAD
unchanged. The reviewer did not operate on D or rerun that parent's protection
script. Independent package enumeration/hash comparison identified the expected
7 existing changes and5 new files, recorded in the12-file review snapshot below.
No existing test file or assertion was modified.

## Findings (fixed)

### Native primary-key collision fixture also collided on canonical identity

- File: `algo-electron/tests/db/user-script-create-native.test.ts`, duplicate
  conflict loop in the NOT NULL/CHECK/conflicts test.
- Issue: The `primary` branch reused both parent ID and active canonical
  namespace/identity. Its assertion required only failure. SQLite could reject
  the canonical unique index first, so a passing branch did not separately prove
  primary-key rejection. Parent's first14/14 PASS is retained as evidence for that
  earlier source; it does not prove the newly isolated condition.
- Fix: Retain the colliding ID but use `namespace='different'` and
  `identityName='Different'` for the primary branch. Assert
  `SQLITE_CONSTRAINT_PRIMARYKEY` there, and `SQLITE_CONSTRAINT_UNIQUE` for canonical
  and legacy branches. Existing parent/full-row and all-four-child preservation
  assertions remain unchanged. No product behavior or old test was changed.
- Verification: Reformatted the single new test file, reran full test-program tsc
  and scoped lint successfully. Parent ran a fresh actual-native suite on that
  exact hash:14/14 PASS,143 handles closed, no source changes. First-run artifacts
  were not overwritten and neither native fixture was reopened by this reviewer.

Corrected native SHA256:
`3cb63880835bcd3d023da5d95400fd8129ed294c0449db1b0ba4e6bfd7eaefc9`.
Earlier source SHA256:
`f396861582c802ff84581da7d85c9b3038f1b44e513052c6b39f7f1aa811e11d`.

## Findings (not fixed)

None. No design/interface/module-boundary issue requires a product change, and no
remaining local mechanical failure was left unresolved. The known physical-schema
and cost limits below are accepted boundaries rather than hidden defects.

Global/app/UI/build and Git/CI gates are outside this reviewer assignment and must
still be completed by the parent; source-review GO does not count them as passed.

## Product contract verification

The helper constructs public `user_script_create_values` from `(select 1)` with26
SQL-wrapped bare placeholders in the original positional order. It has25 payload
keys, with distinct createdAt/updatedAt selections referencing the same captured
raw `now`. It eagerly prepares a27-target typed INSERT SELECT in the unchanged
table order; `deleted_at` is an aliased literal NULL, not a27th native bind. No
timestamp Date encoder, schema default substitution, container flattening, raw
INSERT escape, private API or altered schema was introduced.

The explicit handle is wrapped without opening/closing/migrating it. Helper returns
the exact native run result without inspecting/copying it; it owns no input reads,
clock, UUID, events, validation, files, lookup, transaction, cache or conflict policy.

The wrapper retains the original getDb → UUID once → nowMillis once → namespace →
identity → auto-update → prepare → remaining argument expressions → run → event →
captured UUID return sequence. Important distinctions remain:

- First undefined namespace reads once and forms `local:${id}`. A defined first
  read causes a second read, including a changed undefined second value. Only the
  internal payload type includes that truthful undefined possibility.
- Identity fallback can read name before prepare; display name is separately
  read afterward. Neither getter is cached or destructured.
- Auto-update retains the namespace receiver-sensitive startsWith call, exact
  `!== true` comparison and non-nullish override bypass.
- Optional metadata uses its original nullish defaults; only file/site fields use
  falsey-to-NULL defaults. Flags retain truthiness. JSON remains serialized/raw.
- Every post-prepare getter completes before native binding. A late getter error
  can precede an earlier invalid raw value. No input read occurs after the event.
- Service ignores all result fields, emits scripts after every nonthrowing run,
  including diagnostic IGNORE0, and returns the captured JS UUID. No existence
  check, changes gate, reselect or compensation appears.

The installed create spec and data-refresh exception correctly limit this last
behavior to existing create preservation. Outer rollback/actual COMMIT failure
discards the scoped topic; nothing broadens no-op notification policy for new code.

## Permanent focused and native assertion quality

The focused suite uses actual production `createScript` on the new side and the
independent complete original wrapper on the old side. It creates separate stores,
restores provider/UUID/clock/event/statement spies, closes all handles in finally,
and compares full table/schema/counter/pragma/transaction snapshots plus storage
types. `attempt` rethrows assertion errors, including Vitest AssertionError names,
instead of turning them into comparable operation failures.

Explicit successful expectations accompany comparisons: full27 field/key/storage
assertions; one raw26 native argument vector checked by Object.is; minimum local
defaults; complete ordered getter trace and30 fault boundaries; actual primitive
and reference clocks; exact helper result/prototype/descriptors/safe-integer rowid;
prepare reuse; and unchanged public/internal type contracts. Controlled raw/result
seams are labeled and do not claim malformed objects are native scalar inputs.

Namespace first/second reads, early/late name, startsWith receiver/get/call/results,
override bypass, prepare-side input mutation, late getter priority and post-event
input access all have direct expectations. Poisoned/undefined results are ignored
after actual native insertion. Six empty optional JSON fields are rejected by their
existing checks; empty URL/runAt strings and unparsed required fields are retained.

Meaningful negative controls survive transfer from feasibility:

- Schema-order `.values()` and an interleaved extra bound NULL use balanced native
  containers; both paths must successfully write changes1 before differing stored
  cells are asserted. Ordinary bind-count failure cannot satisfy these controls.
- Date-encoded timestamps reject a previously successful raw millisecond write;
  IGNORE changes gating loses the preserved topic; ID reselection changes a
  captured lone surrogate to SQLite's replacement character. The latter uses the
  actual original/new service and verifies both concrete return/storage values.
- The harness itself has a regression proving AssertionError escapes comparison.

The dedicated installed-ABI suite imports the actual helper/wrapper and independent
oracle. It initializes a fresh contained template using the real connection path,
checkpoints/closes it, then copies independent fixtures. It traps symlink/path
escape, restores global clock/UUID/statement observations, closes handles and
retains fresh evidence. No production lifetime rule is changed by this test setup.

Its14 groups cover full values/storage/results/raw26,18 namespace/override pairs,
representative scalar/container and first-invalid behavior, NOT NULL/CHECK/conflict
priority and preserved children, active/tombstone coexistence, IGNORE/FAIL/ABORT,
BEFORE/AFTER audit, AFTER mutation/deletion, trigger-owned replacement, getters and
unread results, actual transactions/events, readonly/query_only/closed/current/
reopened handles,16B/4MiB/8MiB exact UTF-8 hashes and both-success container controls.
Representative malformed-value comparisons are supplemented by explicit successful
full rows, error-code groups and negative controls; equality alone is not the gate.

The first native run passed on the pre-review source. The corrected fresh run
additionally isolates primary/canonical/legacy conflicts and their error codes.
No supported-schema behavioral mismatch was observed in either run; the reviewer
fix improves test precision, not runtime semantics.

## Actual COMMIT, inner rollback and guarded observers

Focused and native suites put event scope outside the synchronous transaction
invocation. Deferred-FK tests mark callback completion while the parent row is
visible inside the transaction, then require SQLITE_CONSTRAINT_FOREIGNKEY from
COMMIT, empty persisted parent rows/topics and inTransaction false. A callback
exception is not mislabeled as a COMMIT test.

Caught inner rollback cannot be hidden by scripts-topic deduplication. Focused
coverage emits only an outer sites topic after the failed inner script write;
native coverage uses read-only outer success and requires no topics. Successful
nesting emits only after outer commit. Autocommit partial failure preserves the
already successful first row/topic.

Guarded callbacks capture observations and perform intended reentrant calls;
assertions execute outside the callback. Tests verify committed-row visibility,
successful nested insertion and isolated throwing subscribers. No assertion is
silently swallowed by `subscribeDataChanges` and mistaken for success.

## Actual installer and registered IPC coverage

The32 new caller tests import real `persistUserScriptInstall`, import decision,
repositories, runtime child writes, `registerScriptsIpc`, remote installer and
pending-install registry. Sender/dialog/network, deterministic clocks/UUIDs and one
targeted unlink error use controlled doubles. No copied importer or mocked create
stands in for the real call path. This is actual repository/filesystem integration
under those host doubles, not real BrowserWindow/sender/network acceptance.

Reviewed concrete assertions include:

1. Canonical create uses explicit empty namespace and preserves complete parsed
   metadata/rules/flags/code/path/siteIDs, binary resources and remote validators/
   state. Callback completion observes parent/resource/state inside transaction;
   the sole scripts notification observes all three only after commit.
2. Copy creation explicitly distinguishes namespace UUID, temporary-file UUID and
   repository UUID, disables auto-update and verifies rewritten source. Registered
   local copy retains canonical identity; remote install/copy follows actual
   preview/prepare/persist paths.
3. Destination collision happens before transaction start. Source and preexisting
   destination contents survive, no row/event appears and temporary files clear.
4. Parent/resource/state/actual-COMMIT failures each run with both newly created
   and identical reused destinations. A native BEFORE trigger observes the file
   ready while in transaction. COMMIT failure specifically observes a normally
   returned native transaction callback with all three rows, then rollback.
   New destinations are removed; reused destinations and selected source survive;
   no row/topic/temp file remains. Callback failures have no completion mark.
5. A targeted unlink EACCES preserves the existing cleanup-error replacement
   behavior and surviving source/destination while DB/topics remain rolled back.
6. IGNORE with empty resources and undefined/null/empty source URL retains phantom
   ID/event/file with no parent. IGNORE followed by actual resource or state FK
   insertion fails, rolls back topics and removes the newly created destination
   while retaining source. This tests both existing outcomes without product repair.
7. Existing update routing performs no create INSERT and preserves user title,
   enabled/auto-update/site settings. Old managed file cleanup distinguishes
   unreferenced, null-ID survivor and selected-source protection.
8. Registered local success/parent failure/refresh failure asserts event-before-
   refresh and preserves prior commit/file effects when refresh throws.
9. Registered remote success commits all rows, consumes installer stage, consumes
   registry, then refreshes. Parent/resource/state/actual-COMMIT/IGNORE failures
   retain stage/registry and clean new files; dropping only the test trigger permits
   retry using the same installId, proving the confirmation lock was released.
   Remote refresh failure retains committed DB/files and consumed stage/registry;
   replay returns null.

Event listeners only collect topic/transaction/count observations. Expectations
run outside their guard. Fixtures are new and contained; subscriptions/DB/spies
are disposed after each test. The reviewer did not reopen retained case files.

## Registration, spec sync and preserved boundaries

Parent added the focused file to the existing DB Vitest list and one exact
`runElectronNodeTest` registration to DB/all execution. Vitest excludes only the
new dedicated native filename. Existing runner behavior/entries and driver/ABI
remain unchanged. Affected repository/tests/DB/IPC READMEs describe actual coverage
and its host-double limits. Parent reports docs,22 architecture assertions and
security checks passing; those checks were not duplicated here.

Installed specs preserve the approved frozen030 physical table and exact column
projection. Four damaged-DDL observations and plan/cost measurements remain the
accepted feasibility evidence; permanent native tests do not invent a universal
damaged-schema or throughput guarantee. The documented coroutine/trigger27-column
spool and0.288–0.504ms candidate construction medians remain a bounded non-hot-path
tradeoff. DELETE-journal/autocommit/no-op-callback measurements do not measure the
actual WAL installer transaction, UI/subscriber cost, peak memory or unlimited
source sizes. No new cap, cache, query alternative or performance claim was added.

Historical first feasibility timeout and corrected diagnostic-finally finding
remain documented; permanent implementation does not rewrite that history. No
release, version, migration, recovery, old test or unrelated mutation changed.

## Verification

Reviewer commands use pinned Node22.23.2, `TZ=UTC`, package cwd. Logs/results are
under `algo-electron/tmp/a7d-user-script-create-2026-12-05/`; each first artifact
was created only if absent. No reviewer command failed. File-reading attempts at
nonexistent guessed artifact/runner names produced harmless lookup diagnostics;
the actual files were then read, without executing or modifying those paths.

| Check | Result | Evidence prefix |
| --- | --- | --- |
| Complete production tsc | PASS | `review-types-production-first` |
| Complete test tsc | PASS | `review-types-tests-first` |
| Full project eslint, max warnings0 | PASS | `review-lint-first` |
| Combined new + related existing UTC suites | PASS22files/432tests,8.79s | `review-combined-first` |
| Complete test tsc after native-only fix | PASS | `review-native-fix-types-first` |
| Scoped lint after native-only fix | PASS | `review-native-fix-lint-first` |
| Parent first actual-native source | PASS14/14,143closed,3.765s | `permanent-native-first` |
| Parent corrected actual-native source | PASS14/14,143closed,3.184s | `permanent-native-review-fix` |

The combined432 consists of108 new core +32 new caller +292 existing cases across
20 previous A7a/b/c/identity/runtime/import/update/service/IPC/dataEvents suites.
Both full programs and full lint ran after caller freeze. Only the dedicated native
test changed afterward; the full test program, affected lint and exact parent native
suite were rechecked. No need to rerun unchanged production types or432 Vitest
cases for a file explicitly excluded from Vitest.

Parent corrected-run wrapper records status0/no signal/sourceChanged empty and
bundle SHA256
`66c5625c9cdb77bd8423eb8b2dd443a0ee5708d186cf056ed2fa3965032cfeaa`.
Fresh native fixture is `tmp/user-script-create-native/case-EgWlMs`; first was
`case-9P758L`. Reviewer combined caller run is `tmp/user-script-create-callers/run-0vk7CQ`.
These names locate retained evidence; no claim follows from file existence alone.

## Frozen review source and handoff

`tmp/a7d-user-script-create-2026-12-05/review-source-snapshot.json` contains12
new/modified package paths as `{files:{repoRelativePath:sha256}}`, suitable for the
parent gate. SHA256:
`2fd58fe717dd98591a70e9f824088f478f2756f32cc11e44cb415f61901f1ba8`.

It covers helper, mutations, repository README; oracle/focused/native; caller;
three test READMEs; existing runner and Vitest config. Key immutable source hashes:

| File | SHA256 |
| --- | --- |
| `create.ts` | `293641d290bd581834242a59c9308200976ce4da99f2f19a0b1fb3b14633cce0` |
| `mutations.ts` | `3177dcd11fe6c172c516cede2becf6ed9f5b9b5536875423bbebc9dcd5509df4` |
| create oracle | `ec12b14e6d2a282298cece5e4cbc08b3ae0c46e922bbd5b56e9c83ad9ed5f3d5` |
| focused suite | `b267f7255dec7a747337d3899843a33721409923a0eb24fa1d78e5e236df8fea` |
| corrected native suite | `3cb63880835bcd3d023da5d95400fd8129ed294c0449db1b0ba4e6bfd7eaefc9` |
| actual caller suite | `805a42266f9afde23c34c5b4310945e82c3deb4f85b099e351e2e14bb0533e28` |

Source GO and snapshot were sent to parent before this report so serialized global
gates can proceed without waiting for optional source-only A7e planning. No further
package writes are planned by this reviewer. Any later source mutation must be
reconciled with the snapshot and affected verification before acceptance.

## Appendix: approved newline-only transition

Parent's format preflight during the serialized global run found only
`mutations.ts` using CRLF. Reviewer independently read the unchanged source and
`tmp/a7d-user-script-create-2026-12-05/mutations-formatted-preview.ts` and confirmed:

- Original:9603bytes,314CRLF/314LF; SHA256
  `3177dcd11fe6c172c516cede2becf6ed9f5b9b5536875423bbebc9dcd5509df4`.
- Preview:9289bytes,0CRLF/314LF; SHA256
  `c19826a78d5dbb45c2e3416ec6b3c87087329e1839b4a1a5147dd3efe3f1b6fd`.
- `source.replaceAll(CRLF, LF) === preview` is exactly true, with no other change.

Approve this one transition only after the running global check completes.
Parent owns applying it, preserving the original snapshot and explicit transition
evidence, then reconciling the accepted source freeze before build/hooks/commit.
The identical normalized content does not require another semantic full run.
No source or snapshot was changed by reviewer for this appendix. The earlier
snapshot and source hashes remain historical evidence, not a claim that CRLF
must survive formatting. Pre-appendix report was19844bytes, SHA256
`7585b7107c09172a9b98bcd6e0fe48ac5af828655471b81279a9b829345373da`.
