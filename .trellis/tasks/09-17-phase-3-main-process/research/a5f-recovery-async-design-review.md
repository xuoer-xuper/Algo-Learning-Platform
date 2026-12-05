# Recovery Scratch Async Design Review

2026-11-29. Independent static review of the narrow replacement for the failed
synchronous cleanup candidate. Workspace: C worktree release-2-0-1; branch
codex/drizzle-notes-reads. Only this review file is written by this turn.

## Decision: GO For Implementation, Integration Remains HOLD

The amended recovery-scratch-cleanup.md design is within the user-authorized
verified-success scratch resilience prerequisite. Approve exactly the private
async return, awaited native removal, and awaited private call described below.
This is not native proof, acceptance of the rejected sync candidate, or permission
to publish/merge. No new public API, mutex, schema, migration, retry loop or
normal-startup behavior is necessary.

The parent has amended PRD/design/implement/spec before implementation. Existing
A5f notes source and historical recovery assertions remain frozen. Existing
sync-candidate prerequisite tests may be adapted; the original49 resolver cases
and both existing interruption suites must retain their previous assertions.

## Exact Production Delta

- Make private expectedTarget return Promise<RecoveryDatabaseState> with async.
- Keep all source verification, exclusive UUID creation, candidate replay,
  integrity/ledger checks, connection-close behavior and path guards in place.
- Replace the existing successful-reconstruction rmSync with one awaited
  fs.promises.rm(temporaryDirectory, { recursive:true, maxRetries:3,
  retryDelay:100 }). No force, suppression, catch/finally cleanup or helper.
- In already-async resolveUpgrade, await expectedTarget only for keep-current,
  before its existing withDatabase(current, true, ...) call. Retry-source keeps
  checkpoint.source and does not gain a reconstruction or cleanup step.

Verification/replay/close/guard failures still leave their reconstruction
evidence. An async function converts their existing throws into rejected
Promises, but the immediate caller awaits it and public resolveUpgrade already
returns a Promise. Rejection identities, including undefined, must survive.

## Actual Runtime Rationale And Limits

The parent's installed Electron43.4.0/Node24.18.1 sources saved in
algo-electron/tmp/drizzle-a5f-recovery-actual-rimraf.txt and
algo-electron/tmp/drizzle-a5f-recovery-actual-promises-rm.txt show the async rm
path awaiting option validation then using rimrafPromises. That implementation
selects EBUSY/EMFILE/ENFILE/ENOTEMPTY/EPERM and schedules incremental delays via
timers.setTimeout. This supports a viable candidate, unlike assuming sync and
async removal use the same implementation. Actual controlled execution remains
mandatory.

The maxRetries setting belongs to each recursive rimraf invocation. Child
invocations have separate counters, and a parent retry can traverse children
again. Three retries is not three total syscalls, nor a global600ms budget or
absolute elapsed-time bound. State only finite configured native retry policy.

Windows fixWinEPERM can chmod/stat/unlink even with zero configured retries.
Async children are traversed concurrently. Consequently, deleting a sibling
progress marker or observing only the first unlink error does not prove that
configured retry made the transient removal succeed. ENOENT can also become
success within native recursion; absence of force is not a promise that every
disappearance race rejects.

The sync failure evidence case-FgfxiG and the original ENOTEMPTY evidence
case-zPE4Iv must remain unchanged. Controlled EPERM is resilience-class evidence,
not reproduction or diagnosis of the original incident. Neither later green
tests nor matching upstream source alone establishes that incident's OS cause.

## Async Yield, Ownership And Reentrancy

Reviewed actual paths:

- electron/main.ts:192-197 acquires the maintenance single-instance lock.
  main.ts:216-260 exclusively selects maintenance, refuses a losing process,
  waits for app readiness, awaits resolveUpgrade, then shows the result and exits.
- The only production resolveUpgrade invocation is main.ts:239. Other uses
  found are tests; there is no IPC or background-service resolution entrypoint.
- Ordinary protocol/IPC/services/windows and lifecycle registration are in the
  separate normal branch starting at main.ts:261. Maintenance does not install
  a second-instance callback that could invoke recovery again. Neither the
  maintenance branch nor the resolver releases the instance lock during await.
- resolve-upgrade.ts currently validates the current database only after
  expectedTarget returns. Legacy association, resolutions directory/audit,
  current protection and orphan cleanup are later. It already awaits native
  backup after opening the current database; the proposal adds an earlier yield
  at a point where all reconstruction handles are closed and current is unopened.

Thus ordinary startup cannot resume simply because native cleanup yields.
Keep the await before even readonly current validation. A second cooperating
application process cannot obtain the profile lock; direct concurrent calls to
the exported resolver are not an advertised supported mode. Do not silently add
a generic locking abstraction or new public concurrency guarantee.

Process termination while this earlier await is pending can leave a partly
removed disposable reconstruction, but unresolved checkpoint/failure records
and source/current data have not been advanced. The next normal startup remains
blocked; another explicit resolution reconstructs a new exclusive candidate.
No cleanup-after-crash behavior or failed-evidence deletion is added.

Exclusive owned paths and existing non-link checks are retained. An await is
not proof against a malicious unrelated process replacing filesystem objects
after validation; the application single-instance lock is not a filesystem
security boundary. Do not claim new TOCTOU protection or widen this task into it.

Existing mainStartupContract cases cover refused/successful maintenance and
no normal-startup side effects; source branch exclusivity is explicit and main
is unchanged. A new pending-main-startup case is not essential for this bounded
delta. Required deferred resolver cases below directly exercise the new await.

## Required Deterministic Verification

Adapt only the newly added prerequisite helper/cases to observe fs.promises.rm.
Continue using real isolated SQLite replay/verification and original assertions.

- Exact one awaited native call per reconstruction, recursive/3/100 options,
  contained absolute UUID/non-link target, both candidate verification/replay
  handles confirmed closed. Keep later-row and idempotent-repeat checks.
- For both legacy and composite fixtures, hold cleanup on an explicitly deferred
  Promise. Observe entry deterministically rather than by a sleep. While pending,
  resolver remains unsettled; no current access, backup, legacy association,
  resolutions directory/audit or checkpoint update occurs. Source/manifest/
  current/checkpoint/marker bytes stay identical and candidates are closed.
- Fulfill only after the controlled cleanup actually removes the owned scratch;
  then resolution may perform current validation/protection and complete. This
  catches missing await at either the native call or private caller boundary.
- Deferred rejection must leave the resolver blocked and preserve exact reason
  identity, including an explicit Promise rejection with undefined. Use a tagged
  outcome or direct rejection assertion, never undefined-as-no-error bookkeeping.
  Observe/handle the resolver Promise before releasing the deferred rejection.
- Retain terminal ENOTEMPTY/EACCES/object/undefined, pre-cleanup verification/
  replay/integrity/history/close, all three path guards, retry-source and
  idempotence cases. Retain startup refusal and protected-byte checks after
  rejection. Tests must not leak an unsettled Promise into teardown.

The current helper observes database operations/close. New pending assertions
must cover readonly as well as writable current access, not just backup calls.
Static review must retain the actual constructor/read boundary after the await;
a method spy alone is not a universal constructor-open detector.

## Admissible Actual-Native Retry Proof

Use the installed Electron RUN_AS_NODE process, fresh contained owned files,
and the real external no-delete-sharing handle. Preserve the same continuously
open handle across zero-retry and three-retry persistent negative controls, then
the transient control. Await the hidden helper's close and retain failed evidence.

Transparent observation is admissible in this isolated new native test if all
of the following remain true:

1. Install observers before lazy rimraf captures fs.unlink and
   timers.setTimeout. Keep fs.promises.rm itself and native cleanup implementation
   unmodified. An observer must delegate its original exactly once, preserve
   receiver/arguments/callback values/errors and return the original result.
   Do not inject failures, alter delays, defer callbacks or add cleanup retries.
2. Observe a genuine native retry-class unlink error for the exact held file,
   forwarding the identical error. Match native timer scheduling to that exact
   held-file path (including Buffer paths), the configured options and its100ms
   delay, not to an arbitrary test watchdog. Missing capture/match fails closed;
   do not use source surgery or a fallback timed release.
3. Only after delegating that matching native schedule unchanged may the transient
   control signal the external holder to Dispose its original handle. The first
   unlink error alone must not signal release: Windows fallback can otherwise
   succeed without any configured retry. The two held controls never signal it.
4. Require both negative controls to return genuine native retry-class errors,
   with the original handle still held. For transient success, require the
   genuine held-file error, matching scheduled retry, external release handshake,
   a real successful held-file unlink callback, scratch absence and final rm
   Promise fulfillment. Zero-retry control cannot show a matching retry timer.
5. Record ordered events/runtime/errno and disclose both observers. No exact
   native attempt count is inferred. A source-backed observed schedule proves
   the retry mechanism was entered; it does not enumerate all kernel calls.

Release-before-return proof is causal: genuine held failure precedes matching
retry scheduling, which precedes the only permitted release signal; the helper
closes that same no-delete-sharing handle; only then can the real held-file
unlink succeed, and that callback precedes the removal Promise fulfillment.
Validate helper exit and release reason, excluding timeout/finally/parent-cleanup
release. Do not compare clocks across processes or require receipt of stdout
before fulfillment: pipe delivery can lag the actual release.

On any failed protocol/assertion preserve the run, record failure, close/await
only its owned helper, and stop. Unchanged legacy/composite interruption suites
provide separate uninstrumented production integration coverage. Neither native
observer controls nor deterministic mocks replace that gate.

## Verification And Remaining Gate

Static/source review only in this dispatch. No lint, typecheck, unit/native,
global, UI or build process was run. Prior sync-candidate type/lint/150test passes
are historical evidence, not verification of the unimplemented async candidate.

Parent must obtain both complete TypeScript programs, scoped lint/format,
deterministic/deferred cases, transparent actual-native controls, unchanged
production recovery/interruption acceptance, full DB/all/build checks and an
independent final code review. Recheck original evidence inventory and protected
source/assertion accounting. Keep integration HOLD until those gates pass.
