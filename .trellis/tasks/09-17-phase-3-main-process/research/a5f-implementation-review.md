# A5f Independent Implementation Review

2026-11-29. Branch `codex/drizzle-notes-reads`, base
`4c5e34648daf98b6bab7752d94336cedd7b18454`, explicit C-drive worktree.
Reviewer is the existing independent design-review agent; no recursive
delegation, product/test edits, native/app/UI/global/build execution or Git
state changes. Frontend/core/native writers froze their sources before final
checks. Parent owns global gates, source accounting, integration and CI.

## Recommendation

The frozen implementation passes independent review against the amended A5f
contract. No remaining in-scope product or test blocker was found. Proceed to
parent-owned remaining global/build/hooks/CI gates; this is not a release,
installer, phase-completion or archive approval. The design's incorrect Unicode
length assumption was explicitly corrected before acceptance, not silently
implemented or hidden by relaxing an old assertion.

## Findings (Fixed)

### Notes ID Length Assumption

- Files: `algo-electron/src/shared/note-id.ts`, new shared/component/UI tests,
  governing `drizzle-notes-reads.md`, task artifacts and historical design review.
- Issue: the original proposal used UTF-16 length1..200 while unchanged installed
  Zod4.6.7 input schemas count Unicode code points. The permanent paired-schema
  regression failed for101 astral characters, which occupy202 UTF-16 units but
  are accepted by IPC. This was an actual action-eligibility regression.
- Fix: frontend paused; reviewer independently inspected installed checks/util
  sources and probed27 boundary plus30,000 deterministic mixed-string cases.
  Parent amended the contract before frontend changed the pure helper. It now
  rejects nonstrings/empty/>400-unit values, accepts <=200 units, and otherwise
  checks `Array.from(value).length <= 200`. No input schema, normalization,
  Zod dependency, stricter route predicate or parser was added.
- Verification:56 new schema/type cases and38 component cases pass in the
  independent run, including astral200/201, BMP, mixed, combining, lone/reversed/
  separated surrogates, NUL and spaces. Actual wide/narrow UI additionally proves
  200-astral open and confirmed delete with raw ID;201-astral stays disabled.
  Reviewer added the explicit superseding correction to the historical design
  report while preserving its original assumption as labeled history.

### Comparison Helper Undefined Coverage

- Files: `algo-electron/tests/db/notes-full-reads.test.ts` and appended native
  comparator in `algo-electron/tests/db/repositories.test.ts`.
- Issue: default `input = 'note'` in two new comparator helpers replaced explicit
  undefined from the malformed-binding matrix, so an earlier green checkpoint
  did not prove that case.
- Fix: native worker, with parent approval, made input required and passed
  explicit undefined at all-list call sites. Reviewer checked the corrected
  loop and native-argument reference assertions. No product behavior changed.
- Verification: corrected54 full-read plus36 classifier tests pass; all54 are
  included in the independent730-test run. Parent native93 pass uses corrected
  helpers. The prior408-test pass remains historical and is not relabeled as
  covering previously masked undefined cases. Earlier feasibility helpers did
  not have this default and remain separate evidence.

### New Harness Type And Collection Errors

- Files: new observer/shared/preload tests and appended real-app action array.
- Issue/fix by implementers: unknown classifier callable narrowing changed from
  `assert.equal(typeof classify, 'function')` to `assert.ok`; heterogeneous app
  actions receive `Array<() => unknown>`; WIP preload import/create fields are
  corrected; BigInt `%j` titles use index labels and array-valued cases retain
  their value rather than tuple expansion. Original cases/assertions and product
  code were not weakened. Both complete type programs now pass independently.
- Retained first failures: `drizzle-a5f-core-testtypes-first`,
  `drizzle-a5f-native-testtypes-first`, `drizzle-a5f-undefined-testtypes` and
  `drizzle-a5f-frontend-focused1` log/exit pairs under package `tmp/`.
  `drizzle-a5f-frontend-focused2` separately preserves the genuine Unicode-policy
  failure; the policy fix was not treated as a flaky rerun.

### Documentation Command Representation

- File: new `research/a5f-frontend-implementation.md`.
- Issue: parent's first complete `test:all` reached docs after its full Vitest,
  native and app checks, then failed because the existing docs guard's
  `/npm\s+exec\s+vitest\b/` matches the substring in a fenced pnpm-exec command.
- Fix by parent: show the equivalent `pnpm vitest run` reproduction command in
  the fence; preserve actual `pnpm exec vitest run` invocation in inline prose.
  The scanner, product code and tests stay unchanged. Reviewer inspected both
  the scanner and corrected report. Corrected docs check passes; first global
  failure remains in `tmp/drizzle-a5f-all.log/.exit` (exit1), and parent reruns
  the full gate under a new label rather than calling that run successful.

## Findings (Not Fixed)

- No unresolved in-scope implementation finding.
- Existing docs scanner substring false-positive remains in
  `algo-electron/tests/docs/check-docs.mjs:352`. Changing an old scanner is
  outside A5f's precise allowed exceptions; the new report now documents an
  equivalent supported invocation without masking execution history.
- The pre-existing A4b2 Tooltip incident is unresolved and outside this slice.
  No retry, focus/hover workaround, timeout increase, assertion weakening or
  suppression is introduced here. If it recurs during parent gates, preserve
  simultaneous pointer/focus/geometry/Tooltip/payload evidence before deciding
  the next action. A successful A5f notes UI run does not fix that incident.

## Scope And Dataflow Review

### Query, Service And Batch

- `reads.ts` uses public builders and supplied handles without lifecycle/cache
  ownership. Ten frozen030 columns remain in schema order; all three timestamp
  projections, including discarded `deleted_at`, bypass Date decoding. Lists
  use only updated_at DESC; per-problem/detail bind one raw argument and all-list
  binds zero. There is no synthetic ID, second bound identity projection, filter,
  LIMIT, validation, extra query, write, event, clock or new transaction.
- Explicit nine-key service mapping keeps its original order and stored values;
  arbitrary type strings and nullable IDs are no longer narrowed falsely. Detail
  retains missing->null and exact falsy-cache file fallback, including entire
  stale headers, null-to-empty fallback and no cache/count repair. Lists do not
  read files. Create and its string-ID/enum contract remain frozen.
- Private delete extraction adds only the approved post-native-lookup,
  post-missing-return NULL guard. Public delete stays string; batch uses private
  nullable input. Original files->DELETE->changes->event->changes ordering stays
  intact. Path lookup uses the approved one-raw-binding placeholder. Existing
  afterList table-loss assertion still ends with native lookup preparation:
  `['db','prepare:list','all:list:["parent"]','db','prepare:lookup']`.
- Independent frozen SQL/service oracle contains no production query/mapper
  dependency. AST comparison confirms original three read bodies and mapper,
  with only oracle type names differing. Diagnostic malformed inputs test native
  bindings, not application input support. Frozen030 missing-projection-column
  divergence is demonstrated, not mislabeled as arbitrary damaged-DDL parity.

### Shared, Preload And UI

- Original create schema, image schema and input schemas remain exact except the
  two authorized comments and appended derived read schema/type. Preload changes
  only read annotations; no output parsing/filtering drops actual extra fields.
  Read-derived NoteItem and separate NoteCreatedItem keep create->open string-safe.
  Renderer imports no main/schema/native modules. Existing modal uses requested
  ID for selection; draft, refresh, editor and ProblemDetail code stay unchanged.
- Every list row remains visible/countable. Invalid IDs cannot open/delete or
  highlight active; a persistent Chinese reason, aria-disabled/tabIndex and
  disabled native delete expose the limitation. Callback guards remain even if
  DOM disabled is removed in a component regression. String and anonymous keys
  use distinct tagged domains; anonymous identity is explicitly positional.
- Own-property lookup safely retains raw `__proto__`, `constructor`, `toString`
  and other unknown labels. Known labels/classes and writable enums are unchanged.
  Keyboard row handling first checks target===currentTarget, then eligibility;
  nested delete keeps native Enter/Space and never opens the row. Global focus
  tokens remain in use. CSS is limited to the approved disabled/reason rules.
- Reviewed native UI source: no force-click, synthetic dispatch, blind retry or
  weaker assertion. Trusted mouse coordinates exercise aria-disabled rows;
  natural Tab skips invalid rows and reaches nested delete, Enter/Space actions
  remain separate, real confirmation is used, API calls are recorded raw, every
  invalid reason is checked for geometry/wrapping, and console/page errors must
  stay empty. Fixture-based renderer evidence is not database integration proof.

### Protected Sources, Wiring And Documentation

- Exact protected accounting independently passes66 unchanged plus4 precisely
  authorized files, retaining all70 original hashes and their historical bases.
  No whole-file exemption or original assertion/oracle deletion is introduced.
- Ordered AST checks pass native209->222, app top-level54->57 and app runTests
  53->59, plus original create/write/type bodies and exact private batch adapter.
  Three old list classifiers add only the captured normalized equality branch;
  36 controls exercise actual extracted classifier functions, including negative
  projection/predicate/order/LIMIT cases. afterList injections remain unchanged.
- Parent registers both new DB suites and removes exactly the now-zero3-SQL
  NoteService budget entry. No test runner/platform/template/detection switch is
  missing; this slice adds no platform or packaged-resource configuration.
- Governing spec, prior path/delete amendments, task GO correction, notes/
  repository/feature READMEs and architecture documentation reflect nullable
  reads, code-point action policy, frozen030 limits and private batch adaptation.
  Original D worktree, schema/history/dependencies/version/release stay outside
  reviewer ownership and are not edited.

## Verification

All independent commands use package cwd and Volta Node22.23.2 on PATH.

| Check | Independent result |
| --- | --- |
| `pnpm typecheck` | Pass, complete production program |
| `pnpm typecheck:tests` | Pass, complete tests program including native/UI sources |
| Scoped ESLint, unused-disable reporting, zero warnings | Pass, all23 changed TS/TSX/MJS files including runner/ratchet |
| Scoped Prettier check | Pass, same23 plus CSS |
| UTC focused Vitest | Pass,26 files730 tests, first reviewer run |
| Exact original/protected verification | Pass,66 exact+4 precise;70 original hashes retained |
| Ordered native/app/service/oracle AST verification | Pass, counts and frozen bodies detailed above |
| Changed-code source hash stability | Pass,24 files unchanged through independent checks |
| `git diff --check` | Pass; only existing CRLF normalization notices |
| Independent code-point probe | Pass,27 named+30,000 deterministic mixed cases, zero mismatch |

The730 focused tests include every A5a-e mutation/path suite, new full reads and
classifier controls, create/read/preload IPC, unchanged generic IPC/time schemas,
new read contracts/components, existing preload surface, note tab/draft isolation,
refresh/async states, icon/control governance, millisecond/Markdown displays,
router and deleteProblem callers. Vitest uses the configured Electron double;
it is not relabeled actual Electron execution. The expected renderer `boom`
message in the existing async-state error-path test remains visible in the log.

Package evidence files:

```text
tmp/drizzle-a5f-review-types.log/.exit
tmp/drizzle-a5f-review-testtypes.log/.exit
tmp/drizzle-a5f-review-lint.log/.exit
tmp/drizzle-a5f-review-format.log/.exit
tmp/drizzle-a5f-review-focused.log/.exit
tmp/drizzle-a5f-review-focused-files.txt
tmp/drizzle-a5f-review-protected.log/.exit
tmp/drizzle-a5f-review-ast.log/.exit
tmp/drizzle-a5f-review-files-corrected.txt
tmp/drizzle-a5f-review-source-corrected.json
tmp/drizzle-a5f-review-codepoints.cjs/.log/.exit
```

Reviewer scratch provenance: the first hash-manifest command mixed root-relative
`git diff` paths with package-relative new-file paths and failed to hash tracked
files. This did not affect either typecheck. The partial first manifest is
retained but is not valid stability evidence; corrected `git diff --relative`
manifest separately hashes all24 changed code/CSS files. No source changed and
no failed product/test result was retried to green.

## Parent Evidence Inspected And Remaining Acceptance

Reviewer inspected parent actual-native93/93 and isolated real-app48/48 first
run logs, new native notes UI2/2 log, and wide/narrow invalid-row screenshots.
Visible reasons wrap within the narrow cards and remain readable; disabled
deletes/raw labels are visible, and the wide screenshot includes all five
invalid rows. Existing title/time ellipsis in narrow cards is unchanged. Parent
also inspects post-keyboard screenshots. UI fixture provenance is disclosed.

Parent `test:db` passes; its first global run fails only the new report's docs
representation after prior runtime checks. Corrected docs passes. Full rerun,
build, source/protected rechecks, normal hooks, immediate push, feature CI,
squash integration and PR8 CI remain parent-owned at this report's checkpoint.
Keep PR8 draft/base dev and phase3 unfinished; no public version changes follow.

## Subsequent Global Blocker: Recovery Scratch Cleanup (2026-11-29)

This addendum supersedes only the permission to advance integration. A5f's
independent checks remain green, but integration is now HOLD pending disposition
of a separately observed production recovery failure. No reviewer/native-worker
runtime experiment or source/test change is authorized by this addendum.

### Observed Boundary And Causal Limits

Parent's first global run failed only docs after the native runtime checks;
that is retained in `tmp/drizzle-a5f-all.log/.exit`. The docs-only corrected
second run, `tmp/drizzle-a5f-all-docs-corrected.log/.exit`, exits1 in the unchanged
Drizzle interruption suite's drizzle-only/committed case. It throws ENOTEMPTY at
`src/main/db/resolve-upgrade.ts:351`, the final recursive rmSync in expectedTarget.
The failed synthetic profile remains at:

```text
algo-electron/tmp/drizzle-interruption-tests/case-zPE4Iv
```

This is not successful-test teardown. The harness's final successful-profile
cleanup is a different call at `tests/db/drizzleMigrationInterruption.test.ts:397`.
The failure occurs inside production keep-current before current-target
validation, resolution backup/audit and resolved-checkpoint persistence. Candidate
replay, integrity/history checks and candidate connection close have returned
successfully before this cleanup is entered. The child used for forced death is
awaited through close before runCase proceeds; prefix SQL staging is synchronous.
These observations do not prove that the operating system had no delayed or
external handle activity at the failing instant.

Reviewer read-only inspection finds the validation directory contains only an
empty `drizzle` subdirectory; candidate database and staged files are gone. The
current attempt is still prepared with no resolutions directory. Source and
backup paths are separate from this exclusive reconstruction. Thus this is a
demonstrated recovery-availability failure that remains fail-closed, not evidence
of live-data corruption. The exact cause of ENOTEMPTY is unknown: antivirus,
indexing, delayed deletion or a runtime defect are not established. The same
unchanged case passed in parent's test:db and first global run; this shows
nondeterminism, not an explanation or permission to ignore it.

Parent preserves25-entry SHA/mtime inventory in
`tmp/drizzle-a5f-cleanup-incident-inventory.json` and a process snapshot. No live
test Electron/Node was found at capture time. That snapshot cannot retrospectively
identify handle owners at the failure. Do not open the failed SQLite databases,
even nominally readonly, or invoke recovery on the failed profile: WAL/SHM and
other evidence can change. Copies for later analysis require separately recorded
provenance. No cleanup/retry of the failed directory is part of diagnosis.

### Single Unchanged Retry Disposition

One fresh isolated unchanged four-case suite can be justified as a bounded
diagnostic after inventory, source/bundle/runtime identification and process
quiescence capture. Its mkdtemp fixture must not reuse the failed profile; all
old assertions, fail-preservation rules, flags and sources must stay unchanged.
Capture a distinct result and recheck the failed25-entry inventory afterward.
Do not repeatedly run until green. A passing diagnostic demonstrates current
reproducibility only and cannot clear this production-path blocker or establish
an environmental-only cause. Parent explicitly agrees integration remains HOLD.

### Candidate Separate Prerequisite, Not Implementation Approval

A narrow amendment to use Node's own bounded `maxRetries`/`retryDelay` on this
one success-only rmSync is a reasonable resilience candidate. It is outside A5f
and needs its own accepted scope, regression evidence and independent review.
No generic cleanup abstraction, custom retry loop, broad catch, `force:true`,
discarded exception, marker rewrite or alteration of failed-evidence retention
is appropriate. Keep exclusive UUID ownership, exact backup parent and non-link
checks, verified reconstruction and confirmed close before deletion. Exhausted
or nonretryable cleanup errors must still propagate before resolution effects.

The precise proposed budget is `maxRetries: 3, retryDelay: 100`, subject to user
approval of the separate prerequisite. A finite number of backoff waits is not
an absolute wall-clock guarantee because filesystem calls
themselves may stall. Installed Node type documentation lists ENOTEMPTY/EBUSY/
EMFILE/ENFILE/EPERM and default maxRetries0, but is not proof of Electron24.18.1
internals. Worker confirms local Electron43.4.0 headers identify Node24.18.1 and
better-sqlite3 closes statements/backups and sqlite3 synchronously; local cache
does not contain the runtime filesystem implementation. Inspecting actual runtime
metadata/source or fresh native experiments requires separate authorization.

Required verification for a future approved amendment:

- New deterministic tests target only validated `.upgrade-validation-<UUID>`
  descendants. Verify candidate close precedes one native rmSync call with exact
  options, no force, and unchanged containment/non-link checks.
- Simulated terminal ENOTEMPTY and nonretryable failures retain error identity,
  unresolved checkpoint bytes, original source backup and live data; no current
  protection/audit/resolution writes occur. Prior replay/integrity/history/close
  failures must not trigger successful-scratch cleanup or lose primary errors.
- Existing legacy/composite keep-current, retry-source, idempotent resolution,
  later user rows and ordinary restart safety remain green. Unrelated retention,
  displacement/evidence directories and frozen historical migrations stay intact.
- Mocking rmSync itself to throw once bypasses Node's internal retry mechanism;
  a subsequent mocked success is not proof of native retries. Distinguish wrapper
  option/fail-closed fault tests from actual runtime mechanism evidence.
- If native transient behavior is claimed, use a fresh isolated controlled-lock
  experiment with known ownership/release: no-retry negative control, transient
  release success and sustained-lock exhaustion. Record actual errno and timing,
  keep the failed incident fixture untouched, and disclose if the controlled
  lock produces EPERM/EBUSY rather than the incident's ENOTEMPTY. Such evidence
  validates the intended resilience class, not the historical incident cause.

Until a separately approved prerequisite is verified, or concrete evidence
establishes a truly test-only cause, do not merge/push an acceptance claim based
on another green run. No source change, native execution or integration decision
was made by this independent addendum.

### Parent Diagnostic Result And Final Disposition

Parent performed the one authorized unchanged fresh four-case diagnostic;
`tmp/drizzle-a5f-cleanup-diagnostic.log/.exit` records4/4 pass and exit0. Reviewer
read that output but did not execute it. The original failed profile is retained
and parent performs its inventory recheck. No further full retry is justified
merely by this pass.

Parent also captured exact runtime metadata in
`tmp/drizzle-a5f-cleanup-native-source.log` (Electron43.4.0/Node24.18.1), and
the installed JavaScript function in
`tmp/drizzle-a5f-cleanup-native-source-detail.log`. Reviewer inspected the
capture: synchronous rmSync validates options and delegates maxRetries,
recursive and retryDelay to the C++ binding. The displayed JavaScript rimraf
implementation is asynchronous and does not prove the synchronous binding's
retry mechanism. No controlled native transient/exhaustion proof exists yet.

Final recommendation: retain A5f source freeze and HOLD integration. Ask the
user to approve a separate prerequisite limited to the success-only, owned,
closed, verified scratch removal with3 retries/100ms, terminal fail-closed
behavior and the ownership/pre-close/fault tests listed above. An independent
build can provide separate evidence but cannot clear this recovery blocker.
No claim of antivirus cause, production root-cause resolution or full-gate
acceptance follows from the diagnostic pass.
