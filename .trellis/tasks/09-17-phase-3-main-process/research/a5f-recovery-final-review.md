# A5f Recovery Prerequisite Final Independent Review

2026-11-29. Existing independent reviewer, explicit C worktree
release-2-0-1/Algo-Learning-Platform, branch codex/drizzle-notes-reads. This review
extends a5f-implementation-review.md and a5f-recovery-async-design-review.md;
it does not erase their historical failures or superseded HOLD checkpoints.

## Findings (Fixed)

### Controlled Error Label

- File: algo-electron/tests/db/recovery-scratch-cleanup-native.test.ts:465.
- Issue: the new diagnostic limitation string anticipated EPERM, but the first
  actual async controls reported EBUSY(-4082)/unlink. The rejected synchronous
  implementation had reported EPERM/rm; those are distinct observations.
- Fix: with prior parent authorization and notification, replace only
  "controlled EPERM" with "controlled lock errno". Native calls, observers,
  assertions, timing, child handling and error records are unchanged. Original
  failed/successful bundles and their evidence retain their original bytes.
- Verification: both complete type programs, scoped lint/format and source
  snapshot checks pass. Parent's upcoming DB/all gates execute final wording;
  reviewer does not relabel the initial native run as this corrected snapshot.

### Superseded Notes Status Wording

- File: .trellis/spec/project/drizzle-notes-reads.md:11.
- Issue: its old checkpoint still described recovery as unchanged and asked for
  a separate prerequisite after that prerequisite had been approved/implemented.
- Fix by parent after reviewer notification: label the paragraph historical and
  cross-reference the separately approved contract and current evidence. The
  original HOLD and rejected candidate remain explicit. Reviewer verifies the
  amendment and does not change parent-owned specs.

## Findings (Not Fixed)

No remaining in-scope source, assertion or data-safety blocker is found. Advance
to parent-owned serial integration gates on the frozen final snapshot; this is
not approval to skip those gates or to publish a release.

The original ENOTEMPTY cause remains unknown, not attributed to antivirus or a
specific external process. Controlled EBUSY native evidence demonstrates the
approved retry behavior, not reproduction of that original condition. The
pre-existing A4b2 Tooltip incident and docs scanner substring false-positive
remain outside this scope as recorded in the earlier full A5f review. No retry,
timeout increase, assertion weakening or scanner change is introduced here.

## Whole-Slice Scope And Preservation

The prior complete notes review remains applicable because its code is frozen.
Independently hashing the original846-source manifest finds842 byte-identical
files and only these four changed existing files:

1. src/main/db/resolve-upgrade.ts.
2. tests/db/resolve-upgrade.test.ts.
3. tests/verify.mjs.
4. vitest.config.ts.

Two new native test/helper files complete the six approved recovery paths. There
is no change to notes queries, raw bindings, all-three timestamp projections,
nine-key mapper/file fallback, nullable-read/string-create split, bounded
code-point actions, labels/keys/keyboard behavior or private NULL-after-lookup
batch guard. Prior query/storage/IPC/UI findings and acceptance qualifications
are not broadened by the recovery prerequisite.

Exact inverse comparisons reproduce the original846 snapshot hashes:

- Production has exactly four substitutions: async private function modifier,
  Promise return type, awaited native removal/options, and await at its existing
  private call site. There is no public signature, schema/history, guard,
  constructor placement, retry-source, backup/audit or resolution-state change.
- Removing only the new assert import and appended resolver helpers/cases
  reproduces the entire original resolver-test file. All original49 cases and
  assertions remain byte-identical. Parent's AST evidence also retains all44
  original top-level statements as an ordered subsequence of59.
- Removing the single native runner registration restores its previous hash;
  removing its one Vitest exclusion restores that previous hash. Native test
  remains under actual Electron DB/all, not the Vitest Electron double.
- Both existing legacy/composite interruption suites, main.ts and
  mainStartupContract.test.ts match their frozen hashes. The already-reviewed
  appended notes native/app suites also match their A5f frozen hashes.

Independent inverse-approved-edit verification reproduces every original
protected SHA256 without Git:65 exact files plus5 precisely authorized files,
all70 original hashes retained. This does not replace the historical baseline
or grant a whole-file exception. The final848-source manifest independently
matches every current source after review checks.

## Recovery Safety Review

expectedTarget still creates one exclusive UUID reconstruction under the
verified backup parent, verifies the copied source, replays only the recorded
known target, checks integrity/legacy/Drizzle ledgers and confirms connection
close. The existing parent/name/non-link guards precede the one awaited native
removal. Failures before this success point never gain finally cleanup.

resolveUpgrade awaits that reconstruction before even readonly current access.
Pending or rejected removal cannot reach legacy association, current backup,
orphan cleanup, resolution audit or checkpoint resolution. Existing tagged
withDatabase failure handling and async propagation preserve arbitrary reasons,
including undefined. No force, custom retry loop, suppression or generic helper
is added. Retry-source still does not reconstruct a target.

The sole production caller awaits resolveUpgrade inside the maintenance-only
single-instance branch. Ordinary services, IPC, windows and lifecycle handlers
remain in the disjoint normal branch. No new caller, same-profile reentrancy or
public concurrency guarantee is added. An interruption during this new await
can leave partly removed disposable scratch while unresolved evidence still
blocks startup; source/current state has not been advanced.

The finite settings apply per recursive native path, not globally. Parent
retries can traverse children again. Three retries is neither three OS calls
nor a600ms wall-clock bound; the actual persistent control lasted about3.095s.
No new hostile-filesystem TOCTOU guarantee follows from the instance lock.

## Deterministic Tests And Teardown

Resolver82 consists of the original49 plus33 new prerequisite cases:

- Two verified-success/idempotent tests retain later current rows, require one
  removal per reconstruction, exact recursive/3/100 options, owned path, closed
  verification/replay handles and scratch absence.
- Eight terminal tests cross both formats with ENOTEMPTY/EACCES/object/undefined
  identity. Current/source/manifest/checkpoint/marker bytes remain identical;
  no current operation/backup/audit occurs and ordinary startup still refuses.
- Ten pre-cleanup fault tests cover verification/replay/integrity/history/close.
  Cleanup is not called and evidence is retained. A deliberately unclosed fault
  handle is tracked for the original teardown after mock restoration.
- Two retry-source/idempotence tests introduce no reconstruction/removal.
- Three controlled parent/name/link guards fail after actual candidate close
  without constructing or deleting an outside/link target.
- Eight deferred cases cross legacy/composite with fulfillment, Error, object
  and explicit undefined rejection. Entry is a Promise handshake, not a sleep;
  the observed resolver outcome is tagged before rejection can occur. While
  pending, both candidate handles are closed, current read/write observations
  and backup remain absent, protected bytes and backup directory contents are
  unchanged apart from the owned scratch, and resolution has not settled.

Fulfillment awaits the original native removal before current protection and
resolution. Rejection retains identical reasons/evidence and startup blocking.
Each deferred test finally settles its control and awaits the resolver outcome
before teardown, even if an assertion fails. Method observers are not claimed
to detect every constructor opening; the exact product comparison separately
pins the actual current constructor/read boundary after await.

## Native Mechanism And Failure Handling

Reviewed the full standalone TypeScript suite, PowerShell helper, installed
runtime source evidence, runner/exclusion and parent's first actual result.
fs.promises.rm itself is not mocked. Before lazy rimraf capture, transparent
Proxy observers delegate fs.unlink and timers.setTimeout exactly once, retaining
receiver, arguments, callback values/error identity, return values and delays.
Observer failures are recorded separately and do not replace native callback
results. Neither fake errors nor custom cleanup retries are used.

The timer observer only recognizes source-backed _rimraf scheduling for the
exact held path, correct recursive/retry settings and active genuine native
error callback. It first delegates the real schedule; only the transient
matching100ms schedule then writes the external release signal. This avoids
both concurrent sibling-traversal ambiguity and Windows no-retry EPERM fallback.

The same external no-delete-sharing FileStream remains held across zero-retry
and persistent-three-retry negative controls. The helper acknowledges arming,
observes the sole permitted signal while its handle is open, disposes that same
handle and exits. Acceptance requires the proper release reason, one ready/
release pair, same PID, actual unlink success, scratch absence and final Promise
fulfillment. Timed/finally/parent-cleanup release cannot satisfy these checks.

The causal proof is held error -> matching native retry schedule -> release
signal -> actual held-file unlink success -> Promise fulfillment. Pipe receipt
times and clocks across processes are not used as ordering proof. Callback/
schedule counts are observations, not total kernel attempt counts.

The helper starts hidden without ExecutionPolicy/security-setting changes.
Both processes check exact fresh ownership/containment/non-link boundaries;
scratch has only its expected regular held file. Each removal is awaited before
observer restoration. Readiness/release/exit handshakes have deadlines; failure
signals only the owned helper, awaits its close, and has an owned-child kill
fallback. Remaining scratch and tagged failed evidence are retained; no finally
recursive deletion is added. The single-child fixture avoids outstanding sibling
cleanup work after an early recursive error callback.

### Inspected Actual Parent Evidence

- Rejected synchronous run: case-FgfxiG remains failed; all three EPERM controls
  and its original bundle/source/log are historical failure evidence.
- First async run: tmp/drizzle-a5f-recovery-async-native-first.log/.exit0 and
  case-19HkHU/evidence.json passed under Electron43.4.0/Node24.18.1/libuv1.52.1,
  Windows x64. Zero-retry EBUSY rejection took2.6882ms; persistent EBUSY rejection
  took3095.2307ms; transient fulfilled in103.3255ms. Times are observations only.
- Transient events39/40/41/45/46 establish genuine held error, native100ms
  schedule, external signal, native unlink success and Promise fulfillment.
  Holder PID32592 reports the required causal release and normal close.
- First async evidence has the old EPERM limitation wording; structured records
  truthfully show EBUSY. This reviewer changes future output wording only.

## Verification

All reviewer commands use package cwd and Volta Node22.23.2. No actual-native,
global, UI, build or Git command is run by this reviewer turn.

| Check | Independent result |
| --- | --- |
| Complete production typecheck | Pass |
| Complete tests typecheck, including native/UI sources | Pass |
| Scoped ESLint,27 TS/TSX/MJS files, zero warnings | Pass |
| Prettier,28 changed code/CSS files | Pass |
| PowerShell helper syntax parse, no helper execution | Pass |
| UTC focused Vitest |13 files377 tests pass, first run,232.29s |
| Original846 source comparison |842 unchanged,4 exact approved changes |
| Final848 source stability | All match |
| Protected original hashes |65 exact+5 precise;70 retained |
| Original recovery file preservation | Byte-exact old source except new assert import/appended tests |
| Original incident inventory |25 entries: paths/type/size/mtime/SHA match |
| Retained sync/first-async native inventories |4/3 entries match respectively |

The focused run includes seven recovery suites172 tests (resolver82,
mainStartup14, resources26, safety10, checkpoint5, backup20, initialization15)
plus six notes suites205 tests (full reads54, observer controls36, shared56,
component38, IPC16, preload5). It is Vitest evidence, not relabeled actual
Electron acceptance. The earlier independent notes26files730tests review remains
separate preserved evidence for frozen callers and mutation paths. No unhandled
errors or failed assertions occur in this run.

Evidence prefixes under algo-electron/tmp:

```text
drizzle-a5f-recovery-final-review-types.log/.exit
drizzle-a5f-recovery-final-review-testtypes.log/.exit
drizzle-a5f-recovery-final-review-lint.log/.exit
drizzle-a5f-recovery-final-review-format.log/.exit
drizzle-a5f-recovery-final-review-focused.log/.exit
drizzle-a5f-recovery-final-gate-source.json
```

Final848 manifest SHA256:
29daea5e4c8ceb00661d8f8425293730c7213082c5a7c21576abeade0b764fb0.
Corrected standalone native test SHA256:
17d4d5d387f6adab1e1557e72683f4a69ffb1e8f3068733db7819af8ef5f85a5.

One reviewer bookkeeping script initially used Python's default Windows GBK
when reading the protected UTF-8 manifest and stopped before verification.
Explicit UTF-8 corrected that inspection command; no test/source change or
failed acceptance result was retried to green.

Forensic verification reads file bytes/metadata only; no SQLite API opens any
preserved incident DB. No original D-drive edit, fixture cleanup, release-state
change or agent delegation occurs.

## Remaining Parent Gates

Parent reports build:check passed on final848 with only existing warnings.
Reviewer has not run or independently claimed that command. After reviewer
focused completion, parent owns serial DB/all execution, including unchanged
actual production interruption suites and final native wording, source/evidence
rechecks, ordinary hooks/commit/immediate push and feature/integration CI.

This review is green for the implementation; integration stays pending those
gates. The recovery report must keep actual EBUSY separate from rejected sync
EPERM. No release/installer acceptance, phase completion or archive is implied.
