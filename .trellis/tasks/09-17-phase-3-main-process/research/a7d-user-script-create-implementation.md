# A7d User-Script Creation: Core Implementation

Date: 2026-12-05. Workspace: the managed C worktree on
`codex/drizzle-user-script-create`, baseline
`64a47e3860f223efeacf87f77ae5394d71934109`. The original D checkout is outside
this worker's execution scope.

Governing contract: `project/drizzle-user-script-create.md`. The accepted
feasibility report and independent feasibility review remain unchanged. This
report covers the permanent core implementation, not final integration approval.
Parent owns runner/docs/spec/Git and serialized actual-native/full/UI/build
gates; the other worker owns actual-native and installer/registered-IPC tests.

## Changed Files

- `electron/db/repositories/userScript/create.ts`: the exact accepted public
  CTE helper and input type, transferred from the reviewed candidate. Only the
  repository-relative imports and one binding-order explanation differ from
  the proof helper. No production service factory was added.
- `electron/db/repositories/userScript/mutations.ts`: one helper import and
  one original create INSERT prepare/run expression substitution. The six
  prefix statements and two tail statements stay exact; every other mutation
  is unchanged. No public input or return type changed.
- `tests/db/user-script-create-oracle.ts`: independently frozen original SQL,
  original raw26 helper and complete original create wrapper. Provenance is
  baseline64a47e3, with create unchanged since2d04b23. Neither helper nor
  wrapper depends on the candidate's predicates/projection/default machinery.
- `tests/db/user-script-create.test.ts`:108 permanent Node-hosted cases using
  the actual production wrapper, independent old implementation, frozen030
  stores, raw call observation and separately labeled controlled bind/result
  seams. Dedicated Electron ABI acceptance belongs to the native suite.

No existing tests or assertions were edited. No other production, schema,
migration, dependency, runtime, security, recovery, release or UI files changed
within this worker's ownership. Parent reports permanent AST/source provenance
PASS for the original SQL/full wrapper, exact candidate helper, all other
statements and import boundary.

## Preserved Implementation Contract

The helper wraps only its supplied better-sqlite3 handle and eagerly prepares
one typed public WITH/INSERT SELECT. `user_script_create_values` selects26
SQL-wrapped bare placeholder occurrences from `(select 1)` in original native
argument order. The typed final projection lists all27 schema targets in schema
order. `deleted_at` is literal aliased NULL; it adds no binding. Both timestamp
positions use the same captured raw `now`, without a Date encoder.

The wrapper still performs getDb, one UUID, one clock, namespace derivation,
identity derivation and auto-update derivation before preparation. All remaining
input expressions finish, left to right, before native binding. The namespace
conditional still observes its possible second getter; identity fallback can
read the early name while display name is read after prepare. Auto-update keeps
the receiver-sensitive startsWith call, exact-true comparison and non-nullish
override bypass. Optional metadata keeps nullish defaults, file/site fields keep
falsey-to-NULL defaults, and flags keep truthiness. No JSON parsing was added.

The helper returns the original native result untouched. The service ignores
the complete result, emits scripts after every nonthrowing run, including
diagnostic IGNORE0, and returns the captured JS UUID. It does not inspect
changes, reselect an affinity/UTF8-normalized identity, add a transaction or
perform lifecycle/file operations. Existing caller transaction and file
ownership remain intact.

## Permanent Core Coverage

The comparison harness creates separate old/new stores, calls the actual
production wrapper on the candidate side, and snapshots complete schema,
every table, counters, connection pragmas, transaction state and storage classes.
It restores provider/UUID/clock/event/statement spies and closes every created
handle in finally. Oracle comparison is supplemented by explicit expected
outcomes; equal old/new errors alone cannot pass a semantic requirement.

Coverage includes:

- Full27 field values and storage classes, key order, raw26 argument count and
  reference identity, minimum local defaults and explicit NULL site IDs.
- Complete getter/operation trace and fault identity at all30 stages preceding
  guarded event delivery; nullish input still fails after UUID and clock.
- Namespace first-undefined versus second-undefined, independently changing
  identity/display names, prepare-side payload mutation and no post-event input
  reads. Late getter failure beats an earlier invalid raw bind.
- Six namespace/default cases, diagnostic truthy flags and override values,
  nullish metadata defaults, six empty JSON CHECK failures, retained empty URLs
  and run-at, unparsed required JSON and falsey file/site conversion.
- Controlled bind seams for startsWith receiver/get/call, exact true versus
  truthiness, override bypass and method faults. These cases intentionally do
  not claim that a plain namespace object is a valid native scalar.
- Undefined/poisoned native result ignored by the service; exact helper object,
  prototype/descriptors, both safe-integer modes and no result-field reads.
- Eight raw clock values forwarded twice, a shared container reference through
  a labeled seam, eager reusable preparation and prepare/run error identity.
  No helper lifecycle or connection acquisition; closed prepared handle and
  service replacement-handle behavior are retained.
- Native-hosted IGNORE/FAIL/ABORT effects, AFTER modification/deletion, earlier
  committed write/event retained after later duplicate/query-only failure.
- Caller-owned commit, explicit rollback and actual deferred FK COMMIT failure,
  including proof that the callback finished before COMMIT failed. Nested
  successful topics merge only after commit. Failed inner scripts scope plus
  outer sites-only work emits only sites, preventing topic deduplication from
  hiding a leaked scripts event.
- Reentrant synchronous listeners observe committed rows; observations are
  captured in the guarded listener and asserted outside it. Throwing listeners
  cannot change the successful return.
- Behavioral negative controls: ordinary schema-order values and an interleaved
  extra bound NULL both succeed for balanced raw containers but change stored
  cells. Additional controls reject Date encoding, changes-gated IGNORE and ID
  reselection after UTF8 normalization. The harness rethrows AssertionError so
  failed assertions cannot become matching operation failures.

The separate native/caller suite supplies the full installed-ABI malformed
binding/constraint/children/lifecycle matrix and actual installer/registered-IPC
file/resource/state/COMMIT coverage. Core cases alone do not certify those
acceptance boundaries or real BrowserWindow/network behavior.

## Checks and First Outcomes

Artifacts are under
`algo-electron/tmp/a7d-user-script-create-2026-12-05/`. All commands use the
package cwd, pinned Node22.23.2 and `TZ=UTC`. No install/rebuild/ABI operation,
native/Electron/UI/full/build command, Git mutation or OS input was run here.

| Check | First outcome | Artifacts |
| --- | --- | --- |
| Focused create suite | PASS108 tests/1 file,8.20s | `core-focused-first.log`, matching `.exit.txt` |
| Complete production tsc | PASS | `core-production-typecheck-first.log`, matching `.exit.txt` |
| Related existing UTC regressions | PASS292 tests/20 files,8.52s | `core-related-regressions-first.log`, matching `.exit.txt` |
| Complete tests tsc | Other worker reports PASS before caller addition; final collective check pending | Other worker report and later reviewer evidence |
| Full repository lint | Pending final caller source settlement | Reviewer owns collective gate |

The20 related files cover A7a detail/point callers, A7b list/import/runtime/update
and IPC consumers, A7c deletion/IPC callers, identity and runtime migrations plus
repositories, dataEvents, existing script import/remote installer/update/service/
runtime and registerScriptsIpc. New108 plus existing292 gives400 passing cases.
No failing core test or production check required a product correction.

The first inspection attempted the nonexistent `tests/vitest.setup.ts`; the
actual configured setup is `tests/setup/testing-library-timeout.ts`, which was
then read. An initial malformed documentation patch was rejected without any
write and immediately supplied in valid format. These are authoring diagnostics,
not test/native failures. The separate worker preserves its own initial native
test-type diagnostic; it is not a core source failure or native acceptance run.

## Freeze and Remaining Gates

Parent subsequently reports first permanent actual-native14/14 PASS in3.76s,
143handles closed, fresh case-9P758L, no source correction. This child did not
execute that gate; the parent's native artifacts supply its acceptance evidence.
The other worker reports full test tsc and scoped native lint PASS after fixing
one test-only RawValues call to use Reflect.apply. Caller authoring follows that
checkpoint; neither result certifies an unfinished caller source.

Core sources are frozen at the following SHA256 hashes:

| File | Bytes | SHA256 |
| --- | --- | --- |
| `create.ts` |4628| `293641d290bd581834242a59c9308200976ce4da99f2f19a0b1fb3b14633cce0` |
| `mutations.ts` |9603| `3177dcd11fe6c172c516cede2becf6ed9f5b9b5536875423bbebc9dcd5509df4` |
| `user-script-create-oracle.ts` |4636| `ec12b14e6d2a282298cece5e4cbc08b3ae0c46e922bbd5b56e9c83ad9ed5f3d5` |
| `user-script-create.test.ts` |45544| `b267f7255dec7a747337d3899843a33721409923a0eb24fa1d78e5e236df8fea` |

`core-source-freeze.json` in the evidence directory also records this manifest
and the final report hash. Parent requests immediate handoff to free the active
agent slot for independent review while caller work continues. The reviewer now
owns both complete strict programs and full lint after caller settlement; those
collective gates remain pending. No preexisting tests are relaxed. Parent must
complete independent full-scope review, serialized full/UI/build gates,
protected-source/original-checkout checks, ordinary hooks, push, feature CI,
tested squash-tree equality and exact integration CI.

Creation's disclosed CTE construction/trigger-spool cost remains the accepted
feasibility limitation. The bounded DELETE-journal/autocommit measurements with
no-op event callback do not measure production WAL installer transactions, UI,
subscriber cost, peak memory or general throughput. No new performance claim,
cap, cache or alternate query was introduced. This report does not close A7d,
the user-script domain or phase3.
