# Recovery Scratch Native Candidate Evidence

## Status: Synchronous Candidate Failed

The parent executed the frozen native diagnostic once under installed
Electron43.4.0 / Node24.18.1 / libuv1.52.1 on Windows x64. The proposed synchronous
`recursive:true,maxRetries:3,retryDelay:100` removal did not meet the controlled
transient-lock success gate. Do not accept it based on deterministic mocked
options tests, type checks, or an unrelated unchanged recovery rerun.

All three actual removal calls returned EPERM/errno1/syscall rm. The holder
released after observing the marker removal, but the candidate had already
returned failure. The scratch remainder and JSON evidence are preserved.
This tests a controlled no-delete-handle EPERM condition, not a reproduction or
root-cause diagnosis of the original ENOTEMPTY incident.

Parent evidence (package-relative):

- `tmp/drizzle-a5f-recovery-sync-native-first.log` and `.exit` (exit1).
- `tmp/recovery-scratch-native/case-FgfxiG/evidence.json` (`passed:false`).
- The holder exited normally with code0/signal null, no stderr. Its ordered
  events are ready/armed/progress-observed/released, with handleOpen true through
  progress-observed and false after release.
- Recorded native call durations are738200ns (zero retries),315300ns (held3/100)
  and414100ns (transient3/100). These are observations, not an absolute bound or
  a measurement of internal syscall/retry counts.

The parent received holder progress/release events after the transient native
return. Raw wall-clock samples across processes are retained but are not used
as strict ordering proof; parent hrtime and helper Stopwatch clocks are each
process-local. Protocol ordering establishes that the helper did not release
before native removal removed the newly recreated progress marker.

## Owned Files

- `algo-electron/tests/db/recovery-scratch-cleanup-native.test.ts`.
- `algo-electron/tests/db/recovery-scratch-lock.ps1`.
- This report.

No existing test, product file, runner, Vitest exclusion, schema, configuration,
Git state, release state or original D-drive file was changed by this worker.
The original case-zPE4Iv incident was not opened, mutated, removed, or retried.
All new executable files remain frozen at the diagnostic version for independent
review. An async comparison or candidate change requires a separate parent GO.

## Controlled Protocol

The test requires actual Electron RUN_AS_NODE. Non-Windows hosts print an
explicit no-evidence skip. Windows uses the installed system powershell.exe
with `-NoLogo -NoProfile -NonInteractive -File`, spawned with windowsHide true;
there is no ExecutionPolicy override, installation or security-policy change.

Each run creates an exclusive case directory under package
`tmp/recovery-scratch-native/`. The test checks absolute parent/name, real-path
containment, ancestor symlinks and the exact two regular child names before
every recursive native removal. The helper independently checks owned path and
reparse-point boundaries. No computed outside target or shell deletion is used.

One PowerShell FileStream holds `scratch/zz-held.txt` using FileShare.ReadWrite,
deliberately excluding delete sharing. The SAME handle spans all three controls:

1. With the ready handshake acknowledged, actual rmSync with maxRetries0 must
   fail with a documented retry-class JS errno. It must have removed
   `scratch/00-progress.txt` before hitting the held file. A different traversal
   order fails explicitly; it is not retried or silently accommodated.
2. With the handle still held and no release signal, actual rmSync with3/100
   must propagate a terminal error and leave the held file. This proves terminal
   behavior, not a directly observed count of internal retries.
3. Recreate the marker and arm the helper. The helper acknowledges arming while
   the marker exists. It then releases ONLY after it observes native deletion
   of that marker. The candidate call uses exactly3/100; no timed release,
   same-event-loop callback, rmSync mock, application retry or altered options
   participates. Candidate success is mandatory for the gate to pass.

Handshake polling has bounded deadlines. The helper also has a30-second watchdog;
parent shutdown signals only its own helper, awaits exit, and has an owned-child
termination fallback. All diagnostics and failed scratch remain; there is no
finally deletion. On a successful run only the tested scratch would be removed,
while the small per-run evidence/control directory remains intentionally.

## Installed Runtime And Source Risks

Parent fetched matching upstream Node24.18.1 source before this diagnostic:
`tmp/drizzle-a5f-recovery-node24-source.cc`, RmSync around1652-1756. The Windows
branch calls `Sleep(i * retryDelay / 1000)`, so3/100 produces zero-valued Sleep
arguments in that source. Its retry classifier includes operation_not_permitted
but not permission_denied, even though the latter is later surfaced as EPERM on
Windows. Therefore JS EPERM alone does not establish that the sync native code
actually retries the underlying error.

The parent also verified Electron's Node version and inspected installed async
rimraf source, but upstream source is not itself proof of an unpatched installed
binary. The controlled actual-runtime failure is the decisive candidate result.
This report does not infer which native branch executed, prove exact attempt
counts, or expand the approved product fix to an asynchronous implementation.

## Checks And Reproduction

Worker-only checks use Volta Node22.23.2 from the C worktree package:

- `pnpm exec tsc -p tsconfig.tests.json --noEmit`: pass; log
  `tmp/drizzle-a5f-recovery-native-test-types1.log/.exit`.
- `pnpm exec tsc --noEmit`: pass; `native-product-types1`.
- `pnpm exec eslint tests/db/recovery-scratch-cleanup-native.test.ts
--report-unused-disable-directives --max-warnings 0`: pass; `native-lint1`.
- Prettier write: pass; `native-format1`.
- Prettier check: pass; `native-format-check1`.
- PowerShell language Parser.ParseFile on the helper: zero syntax errors;
  `native-helper-parse1`. This is parsing only, not lock-helper execution.
- esbuild bundle: pass; `native-bundle1`.

Parent's actual command (package cwd, no worker native execution):

```powershell
pnpm exec esbuild tests/db/recovery-scratch-cleanup-native.test.ts --bundle --platform=node --format=esm --outfile=tmp/electron-tests/db-recovery-scratch-cleanup-native.mjs
$env:ELECTRON_RUN_AS_NODE = '1'
& .\node_modules\electron\dist\electron.exe .\tmp\electron-tests\db-recovery-scratch-cleanup-native.mjs
```

The command intentionally exits1 for the observed candidate defect. Do not loop
it until green or weaken the expected-success assertion. Source/helper/bundle
and case-FgfxiG should remain attributable to this first failure. Integration
stays blocked pending independently reviewed next design and truthful native
acceptance, plus the existing recovery/global gates and original inventory check.

## Async Replacement Implementation (Separate Reviewed GO)

The parent subsequently accepted `a5f-recovery-async-design-review.md` and the
amended recovery-scratch-cleanup.md. This section supersedes only the current
test implementation boundary; all synchronous failure evidence above remains
historical and unchanged. The parent preserved the rejected source, helper and
bundle under `tmp/drizzle-a5f-recovery-sync-rejected-*`. Neither case-FgfxiG nor
case-zPE4Iv was modified by this worker.

The same two owned executable files now test awaited fs.promises.rm with the
same3/100 options. The parent owns production/runner/exclusion changes. There is
no async runtime execution by this worker and no native success claim at source
freeze. The marker protocol is removed: concurrent async traversal and Windows
fixWinEPERM can otherwise make a marker or initial unlink error false evidence
of configured retry.

Before the first fs.promises.rm call can lazily capture rimraf dependencies,
the test installs transparent Proxy observers on fs.unlink and
node:timers.setTimeout. fs.promises.rm itself is untouched. Each observer
delegates its original exactly once, preserving receiver, original arguments,
native callback values/error identity, timer delay and returned value. Only the
held-file unlink callback is transparently wrapped for observation; there is no
synthetic error, changed callback scheduling, alternate cleanup or test retry.
Observation exceptions are retained separately and fail after native completion,
not substituted into the native callback result.

The actual installed-source-backed schedule match requires all of:

- The current invocation's real held-file unlink callback returned a native
  retry-class Error, while forwarding that same callback synchronously.
- The scheduled callback is `_rimraf`, with its original five arguments,
  the exact held path (Buffer and string supported), recursive true,
  the current maxRetries value and retryDelay100.
- For release, the scheduled delay is100, the invocation is transient3/100,
  and no previous release signal exists.

The timer's original implementation is called before the release signal is
written. This proves scheduling occurred, unlike signaling on the first EPERM
callback before Windows' no-retry fallback. The external helper remains on its
same FileStream from the zero-retry control through persistent3/100 and into
the transient control. It only disposes normally after being armed and seeing
`retry-release`, whose only writer is the matching timer observer. The helper
retains an independent watchdog/finally release for safe shutdown, but those
reasons cannot pass acceptance.

Assertions require zero-retry failure with real held-path errors and no matching
retry timers; persistent3/100 failure with real errors and observed native retry
scheduling but no release; and transient fulfillment with ordered same-process
events: held error, actual scheduled retry, external signal, actual successful
held-file unlink callback, Promise fulfillment. The helper must report exactly
one ready/release for its original PID, handleOpen true when the retry signal is
observed, false after Dispose, reason actual-native-retry-scheduled, and normal
exit. Event-receipt order is not used to position the external close relative to
the native success: the held no-delete-sharing handle plus the successful real
unlink establishes that causal dependency. No clock comparison across processes
or exact total native-attempt count is asserted.

The owned scratch now has only its held regular file, eliminating concurrent
unrelated child deletions from the fixture. The test awaits each removal before
restoring observers; release/helper-exit waits are bounded. On failure it signals
only its owned helper, awaits/terminates it if necessary, preserves remaining
scratch, and writes a tagged passed:false outcome. Undefined rejection is not
misinterpreted as success. Successful runs retain their small evidence directory
while the native operation itself removes the scratch.

Static validation artifacts use prefix
`tmp/drizzle-a5f-recovery-async-native-`:

- `format1/format2`: formatted current new TypeScript test.
- `helper-parse1`: zero PowerShell parser errors; no helper execution.
- `test-types1`: complete test program passed before the final bounded exit
  assertions; the final source is checked again in test-types2.
- `lint1`: scoped ESLint passed, no warnings or suppressions.
- `bundle1`: esbuild passed; bundle remains
  `tmp/electron-tests/db-recovery-scratch-cleanup-native.mjs`.

Actual Electron execution, any acceptance conclusion, source-independent
interruption regression, full gates and protected incident inventory remain
parent-owned. The standalone invocation documented earlier is unchanged, but
now runs the separately approved asynchronous mechanism test.

### First Actual Async Result (Parent Execution)

The parent ran the frozen candidate once; the actual native gate passes, without
implying full integration acceptance. Evidence:
`tmp/drizzle-a5f-recovery-async-native-first.log/.exit` (exit0) and
`tmp/recovery-scratch-native/case-19HkHU/evidence.json` (`passed:true`). Runtime is
Electron43.4.0/Node24.18.1/libuv1.52.1, Windows x64.

The actual async error is **EBUSY**, errno-4082, syscall unlink, NOT EPERM. The
sync rejected candidate reported EPERM through a different implementation.
The frozen test's limitation text uses EPERM as the originally anticipated
controlled-error label; its structured raw outcomes below are authoritative.
No source edit or rerun was made to relabel this tested snapshot.

- Zero-retry control: EBUSY rejection, one observed held-file error callback,
  zero matching retry schedules, zero success callbacks; elapsed2.6882ms.
- Persistent3/100: EBUSY rejection,16 observed held-file error callbacks and12
  matching schedules across nested native path retries, zero successful unlink;
  elapsed3095.2307ms. These are observer counts, not total kernel operation
  counts. The duration illustrates why3/100 is not a global600ms limit.
- Transient3/100: real EBUSY event39, matching held Buffer-path100ms schedule40,
  external release signal41, successful held-file unlink45, awaited native
  fulfillment46. Scratch is absent; elapsed103.3255ms. This is ordered causal
  evidence in one process, not a comparison of clocks or stdout arrival times.
- The same external helper PID32592 reports ready, armed, observed retry signal
  while its handle is open, then released with the required native-retry reason
  and handleOpen false; exit0/signal null, no stderr.

Final source checks also pass: `native-product-types1`,
`native-test-types2`, and `native-format-check1` under the full async prefix
specified earlier. The two executable files and this report are frozen. Parent
owns independent final review and production recovery/global integration gates;
no original ENOTEMPTY root cause or reproduction is asserted.
