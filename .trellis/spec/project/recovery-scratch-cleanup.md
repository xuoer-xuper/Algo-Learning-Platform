# Verified Recovery Scratch Cleanup

## 1. Scope / Trigger

User approval2026-11-29 accepts a separate A5f prerequisite after the retained
ENOTEMPTY incident in production expectedTarget. It does not attribute the
original failure to antivirus or establish its exact OS cause. The goal is
bounded resilience for native retryable removal failures without relaxing
recovery safety. Integration remains held until the new acceptance gates pass.

Only src/main/db/resolve-upgrade.ts's existing successful reconstruction cleanup
and its private awaited return change in production. Existing A5f source and all
historical recovery/migration contracts remain frozen except this precise delta.
No new public API, persistence format, schema, application retry loop, generic
cleanup abstraction, release or directory relocation is included.

The first sync3/100 candidate is rejected: actual Electron43.4.0/Node24.18.1
returns EPERM for all three controlled held/released-lock calls. Preserve
case-FgfxiG and its original source/bundle/log snapshots. This is not a
reproduction or cause attribution for the original ENOTEMPTY. Independent
async-design review and parent acceptance govern the replacement below; this
does not itself mean native or integration acceptance.

## 2. Signatures

```ts
async function expectedTarget(
  checkpoint: MigrationCheckpoint,
  resources?: MigrationResources,
): Promise<RecoveryDatabaseState>

// Inside expectedTarget, after existing verification, close and path guards.
await fs.promises.rm(temporaryDirectory, {
  recursive: true,
  maxRetries: 3,
  retryDelay: 100,
})

// In already-async resolveUpgrade, before even readonly current DB access.
const expected = request.resolution === 'keep-current'
  ? await expectedTarget(checkpoint, context.resources)
  : checkpoint.source
```

Public resolveUpgrade/inspectUpgradeRecovery signatures remain unchanged. Native
Node owns retryable error selection/backoff; do not implement application retries.
The finite per-path retry budget does not promise three total OS calls, a600ms
global cap or an absolute elapsed-time upper bound. Recursive child retries and
filesystem calls can increase duration. No force option or catch suppresses
final failures.

## 3. Contracts

- Remove only the already-created exclusive UUID .upgrade-validation directory
  under the verified backup parent, after successful replay/integrity/ledger
  verification and successful owned connection close. Existing parent/name and
  non-link checks run before the one awaited native removal call.
- Replay, verification, close or guard failures retain reconstruction evidence;
  do not move cleanup into finally. Preserve primary thrown-object identity.
- Exhausted/nonretryable cleanup failures propagate before current-data writable
  access/protection, orphan cleanup, resolution audit and checkpoint resolution.
  Unresolved records still block startup. No source restore or marker bypass.
- While cleanup is pending, no current DB access (including readonly validation),
  backup, association, audit or resolution writes may start. Preserve rejection
  identity, including undefined; no fire-and-forget cleanup or finally cleanup.
  The only production caller awaits resolveUpgrade inside single-instance-locked
  maintenance, before and separate from ordinary IPC/services/window startup.
  No new concurrent public entrypoint or mutex is introduced.
- Format1/format2, historical recorded targets, later user rows, retry-source and
  idempotent resolution keep their existing behavior. Unrelated retention,
  failed evidence and displacement directories are not touched by this change.
- Original failed case-zPE4Iv is evidence: no DB opens, mutation, cleanup, retry
  resolution or move. Recheck its25-entry byte/mtime/hash inventory at completion.

## 4. Validation And Error Matrix

| Case | Required result |
| --- | --- |
| Verified/closed/contained reconstruction | One native call with exact recursive/3/100 options; no force |
| Native transient retryable failure | Controlled actual-runtime negative/success controls with known external lock release |
| Terminal ENOTEMPTY or other sentinel | Same error propagates; current/source/checkpoint unchanged; no audit/resolution |
| Cleanup Promise pending/rejected | No current DB access or resolution work until fulfillment; rejection stays blocked |
| Replay/integrity/history/close failure | No successful-scratch cleanup; original error/evidence retained |
| Invalid parent/name or link | No broader removal or weakened guard |
| retry-source | No target reconstruction cleanup introduced |

## 5. Good / Base / Bad Cases

- Good: a known externally held scratch handle is released while native removal
  retries, and removal succeeds without skipping verification or altering data.
- Base: normal reconstruction removes its scratch, then existing protected
  keep-current resolution completes and retains post-migration rows.
- Bad: delete the original incident evidence; swallow ENOTEMPTY; claim a later
  green rerun proves its cause; force-remove an unchecked or failed reconstruction.

## 6. Tests Required

- Append deterministic cases to tests/db/resolve-upgrade.test.ts without editing
  any old test/assertion. Verify exact options, candidate-close ordering, contained
  owned path, terminal error identity, no post-failure audit/current writes,
  source/checkpoint preservation, failure evidence and both existing resolutions.
  Update only new prerequisite tests for the rejected sync candidate; append
  deferred cleanup fulfill/reject tests that prove the new await boundary.
- Add a separate actual-Electron native cleanup test and a narrowly scoped lock
  helper if required. Parent wires only its DB runner and Vitest exclusion.
  Fresh owned scratch only; children are awaited/closed and failed evidence kept.
  Windows child helpers launch hidden; no permissions/security-policy changes.
- Controlled native evidence must distinguish no-retry failure, transient external
  release success and persistent-lock exhaustion, recording actual errno/runtime
  and release ordering. A mocked removal throw bypasses native retries and cannot
  prove the mechanism. If lock errno is EPERM/EBUSY rather than ENOTEMPTY, disclose
  it as resilience-class proof, not reproduction of the original incident.
- Async traversal is concurrent and Windows EPERM has a no-retry fallback;
  progress-marker deletion or the first unlink error alone cannot prove retry.
  The isolated native test may transparently observe real fs.unlink callbacks
  and timers.setTimeout before lazy rimraf capture. Delegate originals exactly
  once with unchanged arguments, errors, results and delays; inject no fault or
  application retry. After a genuine held-path error and its actual scheduled
  native100ms retry, signal the external holder to release. Assert the same
  continuous handle across negative controls, real held-path unlink success and
  final Promise fulfillment. Preserve evidence and disclose these observers;
  stdout receipt time and cross-process wall clocks are not causal ordering proof.
- Existing legacy/composite interruption suites stay byte-identical. Both complete
  type programs, scoped lint/format, independent review, actual native recovery,
  pnpm test:db, pnpm test:all and build:check must pass before integration.

## 7. Wrong Versus Correct

Wrong: catch cleanup failures and mark the attempt resolved, or add a blanket
force cleanup in finally.

Correct: retain success-only containment/close checks, delegate a small bounded
retry budget to Node, and let any final failure keep recovery safely blocked.

Wrong: replace removal with a mock that succeeds on a second call and call that
native retry evidence.

Correct: prove exact wrapper options/final-error behavior with deterministic
faults, and separately exercise the actual Electron runtime against owned locks.

Wrong: assume sync and async removal share an implementation, or accept options
alone after a passing mocked test.

Correct: reject the failed sync candidate, verify the actual async runtime and
preserve the awaited safety boundary before any current-state operation.
