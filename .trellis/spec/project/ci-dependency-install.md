# CI Native Dependency Installation

## 1. Scope / Trigger

All five jobs in `.github/workflows/ci.yml` install through the same zero-dependency
Node entrypoint. CI47096322479 failed before any tests when Electron rebuild's
node-gyp download raised `UND_ERR_CONNECT_TIMEOUT`. Installed @electron/rebuild
4.2.0 -> node-gyp 12.4.0 -> Undici 6.29.0 uses RetryAgent(maxRetries: 3), but its default
error-code allowlist omits this connect timeout. A retry count alone is not proof
that a particular transport error is retried.

## 2. Signatures

From `algo-electron/`: `node scripts/install-ci-dependencies.mjs`.
It invokes exactly `pnpm install --frozen-lockfile` in the current directory.
`installCiDependencies({ cwd, attempt, wait, log })` exposes injected seams only
for deterministic tests; the CLI accepts no dynamic shell command.

## 3. Contracts

Keep the lockfile, lifecycle scripts, supply-chain/integrity policies and all
subsequent tests intact. Windows executes the fixed pnpm command via the command
shim with a hidden child window; the directory is a spawn option, never shell text.
Stream stdout/stderr unchanged and retain the last 65,536 UTF-16 code units of
combined diagnostic text.
There are at most 3 total install attempts, with 1s/2s delays before retries.
Retry only when a failed attempt's root `. postinstall:` output contains all of:
ConnectTimeoutError/Connect Timeout Error, code UND_ERR_CONNECT_TIMEOUT, and
node-gyp failed to rebuild. This is bounded transient recovery, not a guarantee
that the external network is always available. It never reruns failed tests.

## 4. Validation & Error Matrix

| Result | Required behavior |
| --- | --- |
| Exit 0 | Return 0 immediately, including after recovery |
| Confirmed connect timeout | Retry while the finite budget remains |
| Third transient failure | Return the final nonzero child status |
| Lockfile, integrity, certificate, build-policy or compiler failure | Fail immediately |
| A later attempt fails differently | Stop immediately; never reuse earlier error text |
| Spawn failure or signal interruption | Fail without retry |
| Match has fallen outside bounded tail | Fail closed; never infer success |

## 5. Good / Base / Bad Cases

Good: reproduce exact transport classification and retry only the failed install.
Base: normal install runs once and all original CI gates follow.
Bad: broad continue-on-error, dependency upgrades, script/integrity bypasses,
adding test retries, or assuming pnpm registry settings govern node-gyp downloads.

## 6. Tests Required

`tests/packaging/install-ci-dependencies.test.ts` checks success, transient recovery,
nonmatching errors, budget exhaustion, later different failure and spawn failure.
Real child fixtures prove the old direct install stops after its first timeout,
the wrapper recovers, frozen arguments/cwd/environment survive a path with spaces,
stdout/stderr remain visible and final exit codes survive Windows pnpm.cmd.
Use synthetic commands, never mutate the shared native binding during parallel
checks. Full types/lint/core and actual hosted install validate integration.

## 7. Wrong vs Correct

Wrong: retry every nonzero command or set continue-on-error on installation/tests.
Correct: classify the observed postinstall transport failure, retry at most twice,
then retain the last failure and require every later gate to pass normally.
