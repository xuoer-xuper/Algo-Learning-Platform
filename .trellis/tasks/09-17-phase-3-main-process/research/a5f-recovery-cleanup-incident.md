# A5f Gate Incident: Verified Recovery Scratch Cleanup

2026-11-29. Read-only diagnosis requested by parent. Package-relative paths refer
to the C worktree `algo-electron`, not the original D worktree. No product/test
source, failed fixture, database, Git state or runner was modified by this
investigator. This report is the only written artifact.

## Decision

HOLD A5f integration. This is a production recovery-availability failure in an
unchanged, separately protected subsystem, not merely test teardown. Evidence
supports a bounded recovery-cleanup prerequisite proposal, but does not
authorize silently widening A5f or establish an OS root cause. Parent will
request separate scope approval before implementation.

Parent performed exactly one unchanged fresh-fixture diagnostic run after
preserving forensics; all four cases passed. That shows non-recurrence in that
run, not a fix. It does not turn the failed full gate green or establish that
the failure was harmless or caused by antivirus. No additional blind retry is
recommended.

## Observed Sequence

1. `tmp/drizzle-a5f-all.log` lines2453-2456 record all four actual-native Drizzle
   interruption cases passing. This run later failed only the docs checker on
   wording in the frontend implementation report, lines2648-2650.
2. After documentation correction, `tmp/drizzle-a5f-all-docs-corrected.log`
   lines2443-2445 record baseline/prepared, baseline/committed and drizzle-only/
   prepared passing. Drizzle-only/committed fails at2446 with ENOTEMPTY. Its
   retained `.exit` file records1.
3. The failing successful-replay scratch directory is:

   ```text
   tmp/drizzle-interruption-tests/case-zPE4Iv/backups/
     .upgrade-validation-1918a3b0-3741-4098-bf6a-4dd1183f3286
   ```

4. Stack in `tmp/electron-tests/db-drizzleMigrationInterruption.mjs`:
   expectedTarget29619, resolveUpgrade29652, runCase31635. The last maps to
   `tests/db/drizzleMigrationInterruption.test.ts:313`: the FIRST valid
   keep-current resolution after inserting `after-kill`. It is not the second
   idempotency call at335, restart loop at339, or successful-case cleanup at397.
5. Parent preserved a25-entry filesystem inventory, process snapshot and original
   failure before diagnostic replay. Its one unchanged fresh run is recorded in
   `tmp/drizzle-a5f-cleanup-diagnostic.log/.exit`:4/4 pass, exit0. It did not
   operate on case-zPE4Iv. The original failure remains recorded and preserved.

## Exact Failure Boundary

`src/main/db/resolve-upgrade.ts:302` constructs the expected target from the
verified source backup. It creates one exclusive UUID directory, copies to
candidate.sqlite, verifies the copy, stages only trusted recorded Drizzle
resources, replays migrations, checks integrity and both ledgers, and returns
from its owned synchronous database wrapper.

Cleanup at351 is NOT in finally. It is reached only after successful
reconstruction and successful return from `withDatabase` at324. The wrapper at91
calls `database.close()` at108 and throws if callback or close fails. The rmSync
failure therefore does not conceal an earlier replay/close exception. Existing
control flow intentionally preserves failed reconstruction evidence.

Immediately before deletion, lines344-350 check the expected parent/name and
reject links. The call is:

```ts
fs.rmSync(temporaryDirectory, { recursive: true })
```

`resolveUpgrade` invokes expectedTarget at392 BEFORE current-database validation
at394, resolution directory creation at416, current-data protection at422,
audit writing at439 or resolved checkpoint writing at468. Failure prevents keep-current
from completing. It does not copy source over current data or grant startup.

This is a liveness/availability gap at a fail-closed boundary. It is not evidence
of rollback, post-upgrade row loss or acceptance of unverified state. Conversely,
it is not successful recovery: the intended operation failed and the profile
remains blocked.

## Retained Evidence

Parent forensic artifacts:

```text
tmp/drizzle-a5f-cleanup-incident-inventory.json
tmp/drizzle-a5f-cleanup-incident-processes.json
tmp/drizzle-a5f-cleanup-native-source.log
tmp/drizzle-a5f-cleanup-native-source-detail.log
tmp/drizzle-a5f-cleanup-diagnostic.log
tmp/drizzle-a5f-cleanup-diagnostic.exit
```

- Replay root remains with an empty `drizzle/` child. Candidate database,
  sidecars and staged SQL/journal are absent from the post-exit inventory.
  Recursive removal can partially succeed before failing; this does not prove
  SQLite still holds the candidate.
- Checkpoint is `prepared`, attempt38ee9d2f-4404-47b5-a292-48a928861acd, format2,
  source Drizzle count1/target count2. Rendezvous records the same attempt,
  drizzle-only/committed, inTransaction=false, childPID23236.
- Recorded source backup exists; its inventory SHA256 matches the checkpoint:
  `60ab3e0773863cddbc22a1ce0466fee6ce7fcab99959366c80b8ca2ad8c8febd`.
- Current database exists with inventory SHA256
  `474c7c63808ae40bc57d7796be3e1a0c9d0b1513478e4c74737ce99715a532cb`.
  This investigator did not open it. No post-failure row/integrity assertion is
  based on an unperformed read. Source control flow completed the after-kill
  insertion before the failing resolution.
- No `backups/resolutions` directory/audit appears in the inventory, consistent
  with the failure stage. Source/current files, checkpoint, resources, prior
  attempt and rendezvous remain. Backup WAL files in the inventory are zero
  bytes; no sidecar was deleted or treated as permission to restore.
- Post-exit process snapshot contains no Electron/test-Node process. It lists
  app helper Node processes and MsMpEng. Presence is NOT path-handle access,
  operation-time tracing or causality. Absence after exit cannot reconstruct
  handles at the failure instant.
- Failing root path length190, candidate207 and deepest staged journal217,
  excluding Node's displayed extended prefix. Neither ENAMETOOLONG nor a path
  creation error was reported. These lengths do not establish another cause.

Do not delete the remainder, retry recovery on this fixture, open its database
in-place, remove markers, or kill unrelated processes as a remedy.

## Unchanged Source And Ownership

Diff/status are empty for both incident files. Git object IDs match working
content, A5f base4c5e346 and Nov17 integration57690f6:

| File | Git blob |
| --- | --- |
| src/main/db/resolve-upgrade.ts | b12c97749416c17ba5543550d9592e81b437a4f6 |
| tests/db/drizzleMigrationInterruption.test.ts | 2689471d3e2be4231dcdf5362742ee6db3afc457 |

Nov10 efdf573 legacy recovery already used guarded, success-only
`rmSync(..., { recursive: true })`. Nov17 added bounded Drizzle staging inside
the replay tree and the native interruption suite. Behavior is pre-existing,
not an A5f notes edit.

No notes read/service symbols occur in the failing bundled test. A5f runner
changes register focused notes suites, not this native launch/matrix. First-run
success with the same protected source does not erase a nondeterministic
production availability problem.

## Handle And Windows Analysis

- `forceKill` awaits child close before proceeding; its finally also kills/waits
  if needed. No intentionally running child remains through recovery.
- Test withDatabase at88 closes synchronously in finally. Seed/startup lifecycle
  handles close before recovery. `verifyMigrationBackup` at
  `electron/backup/sqliteMigrationBackup.ts:145` closes the readonly verification
  handle and propagates close failures.
- Installed better-sqlite3 `src/objects/database.cpp:36` closes each prepared
  statement/backup then calls sqlite3_close synchronously; JS_close at398 invokes
  it. No iterator or asynchronous candidate backup exists in expectedTarget.
  This supports lifecycle analysis, not an OS-handle trace.
- Resource staging uses synchronous file operations; the official migrator
  reads the trusted staged prefix synchronously. No application-level background
  writer to the replay directory was identified.
- Recursive deletion is not atomic. Windows filesystem/handle interactions can
  prevent directory removal, but ENOTEMPTY does not identify the responsible
  actor. A short-lived handle, directory-removal race or runtime/filesystem
  behavior remains possible, not proven. Antivirus, indexing, synchronization
  and delayed close are not conclusions.

Installed Node typings document recursive rm retries for EBUSY, EMFILE, ENFILE,
ENOTEMPTY and EPERM, maxRetries default0, retryDelay default100. `force` only
covers absent paths; it does not mean ignore all failures.

Parent inspected ACTUAL Electron43.4.0/Node24.18.1 built-in JS:

```js
function rmSync(path, options) {
  const opts = validateRmOptionsSync(path, options, false);
  return binding.rmSync(getValidatedPath(path), opts.maxRetries, opts.recursive, opts.retryDelay);
}
```

This proves option forwarding, not native retry internals. Retained
internal/fs/rimraf source is asynchronous and is NOT synchronous implementation
proof. Local Electron headers confirm24.18.1 but omit node_file.cc. The
investigator's read-only upstream source fetch failed DNS resolution; no
successful source retrieval is claimed.

## Proposed Separate Prerequisite

Requires explicit approval before coding:

1. Only at existing successful guarded replay cleanup, add finite
   `maxRetries: 3, retryDelay: 100` to native rmSync. Preserve recursive=true,
   path guards, close ordering and terminal-error propagation. No force,
   ignored-error catch, unbounded loop, sleep-before-close or finally cleanup.
2. Preserve all recovery/history/resource/hash checks, exact persisted formats,
   source/current backup ownership, markers, audit/checkpoint ordering and
   startup gates. No schema, migrations, layout, A5f query/UI or release change.
3. Keep existing native interruption cases/assertions unchanged. Add scoped
   controls rather than accepting ENOTEMPTY as success or relaxing expectations.
4. After separate review/source freeze, repeat actual native recovery and full
   gates. An unchanged passing rerun alone is not a fix or integration clearance.

Suggested production scope is one options object. Tests should be appended
recovery regressions plus a separately scoped native controlled-error harness if
needed; parent owns explicit runner/spec accounting. No generic filesystem
utility or broad cleanup rewrite is justified.

### Failure-Preserving Acceptance

| Case | Required proof |
| --- | --- |
| Ordinary replay | Only owned UUID scratch removed after candidate closes; current data, backup and audit ordering unchanged |
| Option contract | Actual native call gets recursive=true,maxRetries=3,retryDelay=100, no force or application retry loop |
| Transient native failure | Fresh controlled scratch fails without retry, succeeds after separately synchronized release with retry; record actual runtime/errno/stages |
| Persistent native failure | Finite budget, propagated failure, unresolved checkpoint/source/current preserved, no audit/startup bypass |
| Injected terminal cleanup sentinel | Exact identity propagated, no current writable open/orphan cleanup/backup/audit/checkpoint write; remaining scratch preserved |
| Replay/integrity/ledger failure | No cleanup attempted; original failure identity and reconstruction evidence retained |
| Candidate close failure | No cleanup, resolution denied, source/current evidence and checkpoint preserved |
| Path guard or unrelated error | No broader path acceptance, outside deletion or blanket suppression |
| Format1/format2 and both resolutions | Historical/bounded-prefix/keep-current/later-row/idempotency and retry-source/startup tests remain green |

Mocking `fs.rmSync` itself to throw once bypasses its internal retries. Such a
mock can prove terminal propagation or options, but MUST NOT be labeled native
transient retry proof. A controlled OS-lock test may yield EPERM/EBUSY rather than
ENOTEMPTY: report the actual errno and do not claim reproduction of this incident
unless the evidence matches. Because rmSync blocks its event loop, lock release
must be externally synchronized, not a same-process timer. Use a new owned
scratch path, never the preserved incident fixture or a user profile.

Exact synchronous retry semantics/budget should be supported by matching native
source or controlled actual-runtime evidence. Do not turn the documented3/100
options into an unverified exact elapsed-time claim. Terminal failure must stay
terminal, even if retries do not resolve this particular class of interference.

## Verification Performed

Investigator performed read-only source/log/history/installed-library inspection,
Git blob comparison, parent inventory/process-artifact review and checkpoint/
rendezvous JSON reads. No database was opened. No native/global/UI/build command,
deletion, recovery retry or Git mutation was performed by this investigator.

Parent owns the separately recorded one-run native diagnostic and built-in-source
inspection. Their results are attributed above; neither is counted as passing
the failed full gate. Product/tests remain frozen; A5f integration remains HOLD
pending an approved prerequisite and complete acceptance.
