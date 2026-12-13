# A5f Recovery Cleanup Verification

2026-11-29. This record supplements the retained incident and implementation
reports. It does not replace their failed outcomes. Final local gates pass;
ordinary hooks, push and feature/integration CI remain the integration gate.

## Approved Work And First Rejected Candidate

User approved bounded retry resilience for successfully verified, closed,
owned recovery scratch. Parent retained the existing A5f846-source snapshot,
all70 original protected hashes, original D62dirty-file hashes/HEAD and the
original case-zPE4Iv25-entry byte/mtime/hash inventory. No database in that
incident profile is opened, including readonly SQLite access.

The first candidate changed only the existing rmSync options to recursive/3/100.
Core deterministic verification passed6files150tests, including original49
resolver cases and25new cases, both complete types and scoped lint/format.
An initial new-fixture TypeScript failure was corrected and retained. Those
passes verify wrapper/error contracts, not the operating-system retry mechanism.

Parent ran the first controlled native candidate once under installed
Electron43.4.0/Node24.18.1/uv1.52.1, Windows x64. A hidden external PowerShell
helper held one FileStream without Delete sharing continuously across three
calls: held0retry, held3retry, and3retry with progress-triggered external release.
All three returned EPERM, measured0.7382/0.3153/0.4141ms respectively. Helper
reported its progress-triggered release and exited0. The transient acceptance
failed: no later rerun is substituted for it.

Preserved evidence:

- algo-electron/tmp/drizzle-a5f-recovery-sync-native-first.log and .exit1.
- algo-electron/tmp/recovery-scratch-native/case-FgfxiG/evidence.json and scratch.
- Immutable rejected TS/helper/product/unit/bundle/evidence copies and hashes
  under algo-electron/tmp/drizzle-a5f-recovery-sync-rejected-*.
- Original ENOTEMPTY failing bundle copied and hash-verified as
  tmp/electron-tests/db-drizzleMigrationInterruption-a5f-incident.mjs so normal
  later builds can regenerate the runner output without erasing this evidence.

## Why The Options-Only Candidate Was Rejected

Matching upstream Node24.18.1 C++ source retrieved by GitHub API shows sync rm
using std::filesystem::remove_all, a retry error selection that omits
permission_denied, and Windows Sleep(i * retryDelay /1000). The exact3/100
delays round to0 at that call. Electron's matching DEPS references Node24.18.1;
matching upstream source is supporting evidence, not proof of the complete
patched binary or of the original incident cause.

The actual runtime's asynchronous rm/rimraf source separately shows incremental
timers and the documented retry error classes. Never infer that rmSync uses
this JS implementation. The controlled native failure independently rejects
the proposed synchronous strategy for this environment.

## Reviewed Replacement, Not Yet Accepted

Independent a5f-recovery-async-design-review.md approves only the private
expectedTarget async return, awaited fs.promises.rm(recursive/3/100), and its
awaited call before even readonly current access. Public resolveUpgrade is
already asynchronous. Its only production caller is single-instance-locked
maintenance before ordinary startup; no mutex/public API change is needed.

Parent amended PRD/design/implement/spec before dispatching implementation.
New deferred tests must prove pending cleanup prevents current access/protection,
association/audit/resolution writes and preserves all source/current/marker
bytes; fulfill permits normal resolution and rejection preserves exact reason,
including undefined. Original49 resolver cases and both native interruption
suites remain frozen.

Async child traversal and the Windows no-retry EPERM fallback invalidate a
progress-marker-only proof. The new isolated native test may transparently
observe genuine held-path unlink callbacks and matching native100ms retry
scheduling, without changing arguments/errors/results/delays. Only then may it
signal the same external holder to release. Real subsequent unlink success
and rm fulfillment establish causal order, not cross-process timestamps or
stdout-delivery order. It must retain held0/held3 failure controls and disclose
instrumentation. Existing interruption suites exercise production uninstrumented.

Finite maxRetries applies per recursive path, not three global OS attempts or
a600ms global timeout. A persistent/nonretryable error remains terminal. Successful
controlled EBUSY retry demonstrates a retry class; it does not reproduce the original ENOTEMPTY
or establish antivirus, external-process or other original OS interference.

## Bug Analysis And Prevention

- Root cause category: implicit implementation assumption and native test gap.
  The original production cleanup failed safely but reduced availability; its
  exact OS trigger remains unknown. The rejected fix assumed option parity
  implied effective synchronous backoff in the installed runtime.
- Failed approach: mocked exact-option/error tests were necessary but could not
  establish native retries. A later unchanged green recovery run also could not
  prove a fix. Both limitations are retained rather than reclassified as passes.
- Prevention: the executable cleanup spec now requires actual-runtime negative/
  transient controls, explicit awaited ordering and retained terminal failures.
  The source-protection checks preserve old tests instead of weakening them.
- Broader scope: other cleanup callers are not automatically rewritten; this
  approval covers only the already-verified success scratch. Generic cleanup,
  security-policy changes and failed-evidence deletion remain outside scope.
- Knowledge capture: project/recovery-scratch-cleanup.md and upgrade-recovery.md
  carry the contract. Template layer specs remain verbatim; this repository is
  not Trellis's template source and no template synchronization is applicable.

## Gates

- Async implementation first focused gate passes7files172tests: resolver82
  (original49 plus33new), mainStartup14, resources26, safety10, checkpoint5,
  backup20 and initialization15. Both complete type programs, scoped lint and
  format pass. Exact four production substitutions and44original AST statements
  retained in59 pass; no new public signature or old native-suite edit.
- Parent's first actual async gate passes under the same installed Electron:
  tmp/drizzle-a5f-recovery-async-native-first.log/.exit0 and
  tmp/recovery-scratch-native/case-19HkHU/evidence.json. Actual async errno is
  EBUSY(-4082), unlike sync EPERM. Zero/persistent controls reject in2.6882ms/
  3095.2307ms; transient fulfills in103.3255ms after ordered events39genuine
  held error,40native100ms schedule,41release signal,45real unlink success,
  46Promise fulfillment. One continuously held helper PID32592 exits0 with the
  required release reason. Timing is observed, not an acceptance deadline.
- The initial async evidence's limitation sentence anticipated EPERM while
  structured records correctly show EBUSY. Reviewer changes only that sentence
  to controlled lock errno for final source; the original snapshot/evidence is
  preserved. Final DB/all will execute the corrected wording, same mechanism.
- Parent wiring lint/format and documentation guard pass; the new native suite
  is registered in DB/all and excluded only from Vitest's Electron double.
  All70 original protected hashes remain:65exact plus5precisely authorized files.
- Trellis manifests validate80implementation/72check entries, with the same
  historical oversized-context warnings. A first validate invocation used a
  package-relative task argument; canonical repository-relative retry passes.
- The old846-source check reports exactly the approved six paths: recovery
  source/unit, two new native files, runner and Vitest exclusion. No unrelated
  source change or broad rebaseline is accepted.
- Independent quick review finds no source blocker, verifies842/846old hashes
  unchanged and the other4exact recovery deltas plus2new native files. Parent
  captures a separate848-file final snapshot without replacing original846.
- Independent final review passes13files377tests under UTC (recovery172 plus
  notes205), both complete types, scoped27code lint/28format and PowerShell
  parser. No remaining in-scope source/assertion/data-safety blocker is found.
- Actual pnpm build:check passes on final848; only existing large-chunk and
  runtime Drizzle-resource URL warnings remain. No installer acceptance.
- Serial actual pnpm test:db passes48files1495tests, original legacy/composite
  interruption suites, native93 and isolated application storage48. New native
  controls pass on final wording; evidence case-AB2KOp. Benchmark1.24ms<50ms.
- Serial actual pnpm test:all passes237files3365tests without the prior
  conditional skip. Native Windows pnpm-runtime test is included. Coverage is
  77.13/70.85/74.60/80.34, above unchanged thresholds. Native93/application48,
  original interruption suites, controlled native retries(case-NUCbwV), docs,
  packaging, performance, Electron smokes and all18UI tests pass. Benchmark1.13ms.
  Final notes screenshots retain disabled reasons/raw labels and keyboard
  behavior at wide/narrow sizes; parent visually inspects the resulting images.
  The A4b2 Tooltip issue did not recur; this is not its root-cause resolution.
- Logs: algo-electron/tmp/drizzle-a5f-recovery-final-{build,db,all}.log/.exit0.
  All848final hashes,70protected originals, old ASTs, rejected candidate and
  original25-entry incident evidence recheck unchanged after these gates.
- Context manifests now validate82implementation/74check entries, same
  historical size warnings. All60current-task dirty paths are explicitly
  classified; no original D or unrelated changes enter the commit candidate.
- All local and feature/integration gates completed as recorded next.

## Commit, Push And Feature Integration

Work9a61bafdb0d3efbcde082c7739d032fb891d4274 passes normal pre-commit formatting,
lint and both full type programs. No amended commit or hook bypass. All848tested
source bytes remain identical after hooks.

First immediate normal push passes its complete test:ci (237files3365 plus18UI),
but the SSH peer closes during the long hook and git exits141. Parent verifies
the feature branch is absent by both ls-remote and GitHub API before retrying.
The first log/exit remain in tmp/drizzle-a5f-push.*. This is a transport failure,
not a test failure or evidence of the exact network-side idle policy.

One unchanged retry sets only per-command SSH ServerAliveInterval30 and
ServerAliveCountMax10. All normal hooks run again and pass; push succeeds as
tmp/drizzle-a5f-push-keepalive.*. No persistent SSH config or product change.

PR40 targets refactor/drizzle. Required CI46246688818 passes; parent follows it
with gh run watch --exit-status. Squash50e35817400f0e71b21273c7c812a03947b15b7b
lands2026-11-29 17:28:57 Asia/Shanghai. Its tree209e684c641b7ab4ff6705578790d1b0c452926f
is identical to tested work9a61baf. PR8 stays draft/open/base dev;
integrationCI46247614712 also passes, followed with gh run watch --exit-status.
Hosted required core/packaging/docs and Electron/renderer checks are green;
manual full/packaged/NSIS jobs stay skipped and are not claimed as executed.

Original D62dirty/HEAD, original incident25entries, rejected native4entries and
first-success3entries remain unchanged. All historical failed logs are retained.
No release or phase completion follows from the bounded A5f acceptance.

## Next Handoff

Separate read-only a6a-site-reads.md and independent a6a-site-reads-precheck.md
recommend getSiteById-only feasibility before broader nullable site-list work.
They are NOT GO: no site production/native/type proof is accepted yet. Retain
stored ID with an explicitly reviewed local null proof and one raw native bind;
keep lists/shared create-import/security policy unchanged. Never translate a
nullable site ID to undefined: CredentialVault.list(undefined) means all sites.
Later domains and phase3 layouts remain incomplete. Session26 records only the
accepted notes/recovery slice and this bounded next-design handoff.
