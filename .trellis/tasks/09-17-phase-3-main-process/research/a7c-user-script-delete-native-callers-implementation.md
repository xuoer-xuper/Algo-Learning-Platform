# A7c deletion native and registered-caller implementation

Date: 2026-12-04. Branch: `codex/drizzle-user-script-delete`.
Accepted baseline: `2d04b2364ce8c0e541f8f5068a7d69128eaff1aa`.
Governing contract: `.trellis/spec/project/drizzle-user-script-delete.md`.
A7b exact integration CI47330133203 passed before this implementation began.

## Ownership and changes

This worker added only:

- `algo-electron/tests/db/user-script-delete-native.test.ts` (12 native cases).
- `algo-electron/tests/ipc/user-script-delete-callers.test.ts` (35 Vitest cases).
- This implementation report.

The core worker owns the helper/wrapper and frozen oracle. This worker consumes
`deleteUserScriptRow`, `oldDeleteUserScriptRow` and
`createUserScriptDeleteOracle` without editing them. Existing list-fixture insert
and snapshot helpers were reused read-only. Parent owns registration, exact
native exclusion, specification/docs, serial actual execution and Git. No product,
existing test assertion, shared fixture, runner/config or original D-workspace
file was edited by this worker.

## Actual-native suite

The suite requires the actual Electron process and RUN_AS_NODE ABI. It creates
a fresh, symlink-checked `tmp/user-script-delete-native/case-*` run directory,
builds one initialized post-030 template, checkpoints/closes it, and creates
exclusive copies for independent old/new operations. This preserves identical
migration ledger contents without reopening historical or user fixtures. Files
are retained as evidence, never recursively cleaned by the suite.

Each comparison checks the original and candidate outcome, exact normal error
class/code/message, relevant marks/events and complete database snapshot. Raw
helper observations separately prove one prepare/run, original argument identity,
the exact native returned object, descriptors and safe-integer lastInsertRowid.
All mutation fixtures use the independent original SQL/full-wrapper oracle.

The 12 finite cases cover:

1. One raw argument/result identity, safe integers, representative empty/padded/
   quoted/Unicode/NUL/surrogate strings and native null/undefined/array/object/
   Buffer diagnostics.
2. Physical active and tombstoned parent deletion, repeated/missing behavior,
   all four child cascades, unrelated parent/children, anonymous parent and null
   update-state FK preservation.
3. Foreign-keys-off control retaining orphan rows, proving no application cascade.
4. BEFORE-parent, all four AFTER-child and AFTER-parent audits, with one direct
   parent change and synchronous subscriber observations after cascade completion.
5. IGNORE/FAIL/ABORT refusal differences, including prior audit persistence and
   absent scripts notification.
6. Child-trigger ABORT and immediate FK refusal preserving parent/children.
7. Actual readonly and query_only write failures for both matched and missing IDs.
8. Outer rollback, successful nested native transaction and commit-only events.
9. A caught failed nested scope with an outer read-only callback; no successful
   outer scripts write can mask leaked notifications through topic deduplication.
10. Actual deferred-FK COMMIT failure: a true result/callback-completed marker,
    absent parent/children and active transaction are captured inside the callback;
    failure later restores all rows and discards queued topics.
11. Partial autocommit plus reentrant and throwing subscribers. Listener data is
    captured inside callbacks and asserted afterward, outside guarded listeners.
12. Closed/stale helper errors, unavailable service handle, current replacement
    handle, and reopening only the suite's own newly created database file.

## Registered IPC suite

The caller suite uses actual `registerScriptsIpc`, actual repositories/database
and real files. Its existing trusted-sender double bypasses sender identity only;
it still executes the production argument parser and unchanged strict schemas.
Every fixture is a new checked directory under
`tmp/user-script-delete-callers/case-*`. Cleanup checks resolved containment and
symlinks before removing that exact owned directory after closing the database.

The 35 cases cover:

- Exact trace: lookup, managed-path calculation, physical delete, committed
  scripts event, full reference list, awaited unlink, runtime refresh.
- Stored native Unicode identity passed to deletion, distinct from an incoming
  lone-surrogate representation.
- Eligible UUID and `slug--12hex--12hex.user.js` artifact paths. Active string
  and null-ID survivors preserve file bytes, while tombstoned references remain
  excluded. A test-only actionable-list negative control actually deletes the
  shared artifact, proving that the null-survivor assertion detects this mistake.
- Missing/tombstoned lookup, lookup/path/delete sentinels, and real native
  IGNORE/ABORT deletion results retain existing early return/error boundaries.
- Reference-list and reference-path errors occur after committed deletion/event
  and before unlink/refresh, with original error identity.
- A promise-controlled unlink keeps the handler pending while the database/event
  already changed; refresh follows actual file removal and settlement.
- ENOENT versus EACCES maintains warning/refresh behavior. A temporary logger hook
  observes the existing scoped warning without replacing production logging.
- Outside, nested, non-JS and non-artifact paths preserve their files and skip
  reference/unlink work. Refresh failure remains observable after DB/file effects.
- Null/undefined/empty/whitespace/overlong/wrong-type input is rejected before
  handler effects; padded/control/200-astral-code-point strings pass unchanged.

No new permission, path policy, compensating write, application cascade or IPC
contract is introduced by these tests. Native mutation tests prove installed
driver semantics; Vitest caller tests prove registered orchestration and strict
payload behavior, not real BrowserWindow sender identity.

## Verification and retained diagnostic

Worker used pinned Node22.23.2 and repository pnpm:

- New IPC Vitest suite: **35/35 passed** (10.13s total; 7.11s test time).
- Complete `tsc -p tsconfig.tests.json --noEmit`: **passed** after both new
  suites existed.
- Scoped ESLint on both new suites with zero warnings: **passed**.
- Prettier applied to both new suites before freeze.

An inadvertent worker Vitest invocation of the native path returned
`No test files found, exiting with code 1` because the parent's exact native
exclusion was active. No test or actual native code executed. This is a command-
selection diagnostic, not a native failure or passing verification. No exclusion
or runner was changed in response.

Parent executed the frozen native suite serially and reported **12/12 passed on
the first actual run, 2.1s**: Electron43.4.0, Node24.18.1, ABI148,
SQLite3.53.4; fresh fixture `case-GkqGQO`. Parent evidence is retained at
`algo-electron/tmp/a7c-user-script-delete-2026-12-04/native-first.*` with the
bundle/log/result. This native result is parent-executed evidence, not a worker
run. The native source remained unchanged after that run.

## Remaining gates

Both new suites and their interfaces are frozen with no known unresolved defect.
Core focused tests, combined independent implementation review, both full type
programs/full lint and parent all/UI/build/hooks/feature/integration acceptance
remain the main task's responsibility. This report does not declare A7c merged
or the parent phase complete. This worker executed no actual Electron/native/UI/
full/build suite and no Git mutation.
