# A7b User-Script Lists: Independent Implementation Review

Date: 2026-12-04 (Asia/Shanghai).

## Decision

**GO to the parent-owned serial full verification and integration gates.** One
local diagnostic-bound issue was fixed and reverified. No unresolved finding
remains in the accepted A7b scope. This report does not mark the slice integrated
or the phase complete.

Reviewed baseline: `82d44df9d1bb318c8f3556a0318f5b11b76ec861`, branch
`codex/drizzle-user-script-lists`, in the managed release-2-0-1 worktree. A7a's
exact integration prerequisite was supplied as passed CI47302591057. Review
followed the current task PRD/design/implementation plan, backend/frontend/shared
quality guidelines, [governing contract](../../../spec/project/drizzle-user-script-lists.md),
[finite context matrix](./a7b-user-script-lists-context.md),
[design review](./a7b-user-script-lists-design-review.md) and both
[backend](./a7b-user-script-list-backend-implementation.md) and
[frontend](./a7b-user-script-list-frontend-implementation.md) implementation reports.

## Findings (fixed)

- File: `algo-electron/electron/scripts/UserScriptRuntime.ts`.
- Issue: The new missing-ID warning sent the complete stored `script.name` to
  the logger. The table/import path does not bound that text, and the logger's
  redaction/rotation does not truncate an individual field. Although the design
  example showed the same field, this did not establish the governing spec's
  bounded-metadata guarantee for the newly introduced warning.
- Fix: Only this new warning now uses `script.name.slice(0, 256)`. The parent
  confirmed and specified the exact maximum of 256 UTF-16 units. Repository and
  service values remain original; no input validator, name normalization,
  generic logger, old diagnostic or execution rule changed.
- Regression: Added one case in
  `algo-electron/tests/scripts/user-script-list-runtime.test.ts` with an astral
  256-unit prefix and a long stored suffix. It proves the service snapshot and
  matches preserve the full name, the warning contains only the finite preview
  exactly once, null never reaches child hydration, and the valid sibling stays
  in catalog/navigation snapshots. Existing assertions remain intact.

## Findings (not fixed)

None within the accepted A7b boundary. The accepted qualifications below remain
explicit; they are not unresolved implementation findings or implicit expansion
of this review's scope.

## Source and contract review

Paths in this section are relative to `algo-electron/`.

### Lists, mapping and type propagation

`userScript/lists.ts` uses the caller's native handle and public Drizzle API,
schema-derived raw27 type and all three raw timestamp overrides. Both lists have
one acquire/prepare/all with zero bindings. The enabled predicate is literal1,
and both retain `created_at ASC, id ASC`. Complete materialization precedes the
unchanged mapper. No ID filter, extra sort/key/LIMIT, decoder, JSON parse, cache,
clock, mutation or connection ownership operation was added.

The reviewer directly compared the baseline queries from Git and the independent
list oracle. Both SQL statements and historical list mapping match; the oracle
imports only the native database type. The parent's retained
`oracle-provenance.json` additionally proves exact SQL whitespace and identical
original/oracle/candidate mapper AST bodies. A7a point functions, detail helper,
mapper file and existing read/write types remain unchanged. The full A7a focused
suites passed independently with the combined candidate.

Only shared list-record and update-result ID output fields widen to nullable.
Safe summaries preserve id/name/enabled/site_ids_json/has_file and their existing
order, without code or paths. Shared output inference propagates through the
unchanged preload and API without another invocation or output parse. Point and
successful-result IDs, mutation/child APIs and all five action input schemas
remain string contracts. The complete types and actual schema parity tests pass.

### Runtime and update checks

Service changes are type-only: cache reset, rules/bindings, site loading, file
fallback, metadata and selection order remain unchanged. Runtime skips exactly
null before child reads/map insertion, and again at the snapshot builder entry
before resource/revision work. It preserves catalog metadata parsing and
navigation noframes ordering, generation/finally listeners and all non-null
validation. Null cannot enter runtime authority. The bounded warning is emitted
once per admitted row/refresh, without a second snapshot warning.

`checkAll` skips null before `shouldCheck`, preserving the actual name/version,
null ID, original position, one result per row and no error property. Getter and
dependency sentinels prove no eligibility/URL/state/detail/network/clock/mark/
persistence/update callback work for that branch in either force mode. Mixed
lists and due-state checks preserve non-null behavior and exact status counts.
Current production null update-result IDs originate only from skipped list rows.

### Identity, import and file effects

The original first canonical/legacy selection remains unchanged. A null canonical
match still beats a valid legacy/later match; absent canonical selects the first
legacy row. No filter or fabricated create decision was introduced.

Local null update handling occurs after source/identity selection and before
resource preparation. Only response0 chooses the existing explicit copy flow;
all other responses cancel. Exact buttons/default/cancel and the live parent
window remain tested. Remote preview preparation is unchanged. Main confirmation
runs every existing stale check before the null guard, retains prepared/registry
state when blocked and clears in-flight state in finally. Repeated rejection,
later copy/cancel, both ID fingerprint transitions and create/null are exercised.

The direct installer guard follows existing content construction inside the
existing update branch. Outer file preparation, transaction and cleanup order
are preserved. Tests cover new versus identical reused destinations, original
source protection, metadata/collision failures before the guard and normal false
string updates. Deletion and replacement still check the complete active list;
null survivors retain shared managed files in both paths.

### Renderer and action policy

The pure action helper matches all five unchanged IPC schemas: non-whitespace
and at most200 Unicode code points, including accepted surrounding whitespace,
controls and lone surrogates. Runtime UTF-16 validation and A6g script-site
binding rules remain distinct. No main/runtime consumer imports the renderer
action predicate.

Lists retain every row/order and stored enabled state. Tagged string keys and
anonymous ordinal keys remain render-only. Disabled controls have persistent
wrapping reasons linked through useId/ordinal descriptions; row callbacks recheck
the current ID. Manager edit/save/editor/toggle/delete boundaries guard before
their relevant state/API effects. Normal stale-code handling and string identity
through reorder remain intact. Update feedback includes skipped count.

Remote update/null previews show the persistent reason, disable install and
guard its callback before busy/API effects. Explicit copy/cancel remain usable;
create/null and normal string updates retain installation behavior. Tests invoke
public callbacks directly as well as interacting with real native controls.

## Acceptance evidence and preservation

All 15 new package files and the complete tracked package diff were inspected,
including independent oracle/fixtures, focused/IPC/component/schema tests, native
suite, actual execution smoke, UI suite, runner/config and READMEs. Repository
searches for list/read/identity/update output consumers found no omitted caller.

Only two existing tests change, both with the permitted type-only adjustment:
the existing IPC metadata helper accepts `UserScriptRead`, and the normal script
fixture in the site UI test uses `satisfies UserScriptRecord`. Their bodies and
assertions are unchanged in the reviewed diff. The parent additionally preserved
`old-test-type-only-proof.json`, proving their TypeScript-emitted runtime text is
byte-identical to baseline. No existing input, mutation, runtime compiler,
schema/history or A7a assertion changed.

Runner registration adds the focused DB read suite, actual Electron native list
suite, and split actual execution smoke. Vitest excludes exactly the two new
actual-Electron files. The new smoke clears inherited ELECTRON_RUN_AS_NODE,
externalizes native/log dependencies and dynamically imports application modules
after fresh userData/session/log isolation. The reviewer checked that the actual
split bundle preserves this order. The existing smoke remains unchanged, and
the existing UI discovery includes the new wide/narrow file.

The finite matrix is covered by the permanent focused/native/caller/renderer
tests and parent actual execution evidence. The third timestamp seam is clearly
separate from real active rows: real non-null deleted_at records are excluded.
Damaged DDL cases expose the frozen030 explicit-projection qualification rather
than stripping differences out of the SELECT-star oracle.

## Verification

Reviewer commands used pinned Node22.23.2 and repository pnpm. Logs below are
relative to `algo-electron/tmp/a7b-user-script-lists-2026-12-04/`.

| Check | Result | Evidence |
| --- | --- | --- |
| Initial complete application/test types and full lint | Pass | `review-typecheck.log`, `review-typecheck-tests.log`, `review-lint.log` |
| Initial UTC new/old focused regression | 24 files / 275 tests pass | `review-focused-utc.log` |
| Complete application types after warning fix | Pass | `review-typecheck-after-warning.log` |
| Complete test types after warning fix | Pass | `review-typecheck-tests-after-warning.log` |
| Full lint after warning fix, zero warnings | Pass | `review-lint-after-warning.log` |
| UTC affected runtime regression after warning fix | 6 files / 56 tests pass | `review-warning-focused-utc.log` |
| Two corrected source/test files formatting | Pass | `review-warning-format.log` |
| Final working-tree whitespace check | Pass | `git diff --check` |

The initial275 tests include backend20files236 plus frontend4files39; these
are the broader pre-warning-fix results, not a claimed repeat of every test after
the correction. The final56 include ten new runtime cases and unchanged service,
runtime, bridge, main-world compiler and bootstrap suites. Expected negative-path
bootstrap stderr is not a test failure. No reviewer test was skipped or weakened.

The reviewer inspected, but did not rerun, parent actual evidence:

- `native-first.log` and result:9/9 pass, no failure/skip, Electron43.4.0,
  embedded Node24.18.1, ABI148, SQLite3.53.4; fresh `case-ZjcUAx` retained.
- `runtime-corrected.log` and result: actual repository/service/runtime/catalog/
  bridge/preload execution passes in `case-79NpyV`. Two null rows remain cached,
  only the valid sibling executes, it reads GM seed7 and persists proof42, null
  code does not execute and null GM authority is rejected.
- `ui-corrected.log`:2/2 actual wide/narrow cases pass. The parent inspected all
  four screenshots. These are renderer/input/layout results using explicit API
  fixtures, not a claim of native transport or database coverage.

These native/smoke/UI runs preceded the local warning fix. Database/UI sources
were unaffected; the parent's serial full gate must execute the corrected
runtime smoke before final acceptance.

The initial real smoke failure was the fixture's illegal explicit port in an
@match host; only the fixture became the valid portless host pattern, plus a
focused port-bearing URL regression. The matcher is unchanged. The initial UI
failure was an ambiguous partial button name; only the new locator gained exact
matching. Original failed bundles/logs/traces and fixture `case-lcOQdh` remain.
Earlier cwd/type-query diagnostics are retained in the implementation reports.
None is presented as an initial pass or fixed by weaker assertions.

The reviewed snapshot is
`algo-electron/tmp/a7b-user-script-lists-2026-12-04/review-source-snapshot.json`:
**45 changed/new package files, including31 code/test/config/CSS files**, plus
the architecture document, each with SHA-256 after the warning fix. The parent
owns full1042-baseline preservation and original D-workspace verification;
the reviewer inspected its preservation result and made no original D edits.

Parent-owned serial all/build, final source accounting, normal commit/push hooks,
feature CI, tested squash-tree equality and exact integration CI remain required.
The accepted limits persist: frozen030 projection shape, positional anonymous
keys, unchanged invalid non-null runtime behavior, and minimal nullable result
schema rather than a new discriminated status contract. No release, data repair,
generic logger work or phase completion follows from this review.
