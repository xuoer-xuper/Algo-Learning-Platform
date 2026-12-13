# Independent Review: A6g Site List Implementation

- Date: 2026-12-04 (Asia/Shanghai).
- Active task: `.trellis/tasks/09-17-phase-3-main-process`.
- Checkout: `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`.
- Branch: `codex/drizzle-site-lists`.
- Baseline HEAD: `fe63cc42953b4ebf4068aad4d94b9a51b260ec37`.
- Governing boundary: [Drizzle Site Lists](../../../spec/project/drizzle-site-lists.md),
  [design review](./a6g-site-list-design-review.md), and current PRD/design/plan.
- Implementation reports: [backend](./a6g-site-list-backend-implementation.md),
  [frontend](./a6g-site-list-frontend-implementation.md).

## Result

**No actionable implementation finding remains.** Both complete TypeScript
programs, full lint, and the independent focused run pass. The implementation
matches the accepted combined list/read-type/consumer boundary and is ready for
the parent's remaining serialized acceptance and Git/CI gates.

This reviewer made no product, test, oracle, runner, or Git mutation. Read-only
Git inspection confirmed the branch/base and the full tracked/untracked scope.
A SHA-256 snapshot of all32 changed/new package source, style, test, and runner
files is retained in
`algo-electron/tmp/a6g-site-lists-2026-12-04/review-source-snapshot.json`.

## Contract Review

Product paths below are relative to `algo-electron/`.

### Database and shared types

- `site/lists.ts` uses the supplied native handle, public Drizzle SELECT,
  `getTableColumns`, and all three raw timestamp overrides. Both statements
  prepare/all once with zero native arguments. The enabled condition retains
  literal `1`; ordering remains exactly builtin-desc/name-asc or name-asc.
  There is no added deleted predicate, limit, sort, cache, write, transaction,
  event, clock, or connection ownership.
- `site/crud.ts` acquires the current handle once and maps after materialization.
  The detail and mutation bodies are unchanged. `site/types.ts` adds overloads
  and read aliases without changing the mapper body, its13 ordered own keys,
  optional undefined values, strict numeric flags, JSON filtering or exception
  order. Full raw16 and mapped13 behavior is exercised independently.
- `siteConfigReadRecordSchema` changes only the read ID's nullability. List and
  export types flow through the repository, preload and frontend APIs. Detail,
  create/update/import/conflict inputs remain strings. The actual IPC handler
  still forwards list results without introducing an output parser.
- Export implementation, version, clock-before-read, row count and string-only
  import behavior are unchanged. Nullable exports remain intentionally
  non-lossless on reimport, as documented.

### Credentials, parsing and script runtime

- Autofill keeps the first policy result even with a null ID. Its null stop is
  after generation advancement and the separate no-target branch, so the
  filled key is preserved. Capture retains its first `.find`, input validation,
  generation and window lookup before stopping immediately ahead of Vault.
  Neither path broadens to undefined, retries a later site, or widens outgoing
  selection/prompt/pending/fill payload IDs. Existing string validation and
  later revalidation remain intact.
- Tests prove null-first versus valid-first behavior, no Vault/secret/selection/
  prompt/fill on the null path, filled-key retention versus real navigation or
  no target, and generation invalidation of pending selection/decryption and
  capture operations. Non-null invalid strings still reach Vault validation.
- Both parser entry points preserve `site.adapter || site.id`, direct lookup
  semantics for strings, and runtime URL fallback. Only the final config-pattern
  branch suppresses null platform identity. Empty strings, custom adapters,
  known runtime adapters, and the first matching site are retained. No coach,
  tracking, submission or ProblemIdentity interface widening occurred.
- `UserScriptService.ts` has only read-type substitutions. Cache/refresh,
  enabled filtering, strict string equality, stored empty binding behavior and
  matching precedence remain unchanged.

### Renderer and input rules

- `isSiteId` matches the unchanged sites/cookies1..200 code-point schemas,
  including whitespace, controls, astral characters and lone surrogates. It is
  not reused for internal Vault or script binding policy. `siteListKey` separates
  real string IDs from positional null keys without inventing actionable IDs.
- Site management retains every row and supplies persistent visible reasons
  linked with `aria-describedby`. Toggle/delete callbacks and deletion
  confirmation recheck eligibility; disabled controls are not the only guard.
- Credentials retains one intentional global masked-summary call and strict
  association. Cookie queries skip ineligible IDs, use positional Promise.all
  results, and show those rows as unavailable. URL-only login stays usable.
  Tests cover out-of-order completion and reordered refetches.
- The scripts editor uses its own nonempty-string eligibility, while checked
  state uses string membership. A stored empty binding stays checked and
  disabled, null rows stay visible, and nonempty whitespace/long IDs remain
  selectable. The guarded callback and saved selection type stay strings.
  The UI save fixtures demonstrate the outgoing payload, not main-process
  acceptance of a legacy empty element; the old save validator still rejects it.
- CSS additions are confined to reason text and the unavailable-row cursor.
  No common widget, renderer harness, input schema or security admission code
  was changed. Positional null keys do not promise durable identity on reorder.

## Tests, Registration and Preservation

- The new oracle imports no production mapper/query/schema/DTO. Its two original
  SQL statements and mapper have baseline provenance recorded in the parent's
  `oracle-provenance.json`; the reviewed mapper diff leaves the body unchanged.
- Focused/native differential suites compare values, ordered own keys and
  descriptors, all raw timestamps, strict flags, malformed-field/row precedence,
  zero binds, materialization, sentinels, readonly/query_only, transaction and
  savepoint visibility, closed/reinitialized handles, and no side effects.
  Negative controls detect Date decoding, an extra enabled binding, and null
  filtering. Altered-DDL projection limitations are explicit rather than hidden.
- Read-only diff inspection confirms existing test bodies and frozen oracles
  were not modified. `tests/verify.mjs` adds exactly the new focused DB suite and
  native suite; `vitest.config.ts` excludes exactly that new native-only suite.
  Full Vitest discovery includes the new IPC/security/parser/script/shared/
  component files; the existing Playwright discovery includes the new UI file.
- The UI suite uses the existing Electron harness, closes each app in finally,
  and has no new retry/skip/exclusion. Wide/narrow cases exercise actual native
  pointer and keyboard input, all three views, descriptions and reason geometry,
  confirmation, refresh/order, cookie and credential calls, and script payloads.
- Schema, migrations, frozen030 resources, seed statements, input schemas,
  Vault internals and native initialization remain unchanged in the reviewed
  scope. Relevant READMEs, the executable spec, three design/governance docs and
  task artifacts describe the new boundary without claiming release or phase
  completion. Final acceptance status updates remain parent-owned.

## Retained Fixture Failures

The backend report discloses two new-test setup corrections, neither a product
repair nor assertion relaxation:

1. The first consumer run passed27/28. The new export IPC double lacked
   `getShellWindowOwner`; adding the missing module export let the existing
   handler reach the intended export assertion. Final backend focused coverage
   passed18files/433tests.
2. The first actual native run passed9/10. The damaged-DDL case failed at its
   setup `DROP TABLE` with `SQLITE_CANTOPEN` on a serialized live-WAL memory
   clone, before candidate execution. Its corrected fixture exclusively creates
   a per-target file in the new contained run directory and opens that snapshot.
   The damaged queries and assertions remain unchanged. Parent corrected run
   passed10/10. First and corrected logs and fresh case-Zp3sR6/case-SrqQnO
   fixtures remain retained; the reviewer did not open or mutate either DB.

## Findings (fixed)

None. No reviewer production/test fix was required.

## Findings (not fixed)

None within the approved implementation scope. Parent full/native/UI/build and
hosted Git/CI completion are acceptance work, not an unresolved code finding.
The frozen030 projection, anonymous positional identity, and null export/import
limitations are already accepted and documented.

## Verification

Reviewer commands used process-local pinned Node22.23.2. Logs are under
`algo-electron/tmp/a6g-site-lists-2026-12-04/`:

| Check | Result | Evidence |
| --- | --- | --- |
| Complete application types | PASS | `review-typecheck.log`; `pnpm --dir algo-electron typecheck` |
| Complete test types | PASS | `review-typecheck-tests.log`; `pnpm --dir algo-electron typecheck:tests` |
| Full lint, zero warnings | PASS | `review-lint.log`; `pnpm --dir algo-electron lint` |
| Independent focused UTC tests | PASS,7files/89tests | `review-focused-utc.log`; new DB/security/parser/script/IPC/shared/component suites |
| Tracked diff whitespace | PASS | `git diff --check HEAD` |
| Backend focused caller regressions | PASS,18files/433tests; log inspected | `../a6g-backend/focused.log` |
| Parent actual native suite | PASS,10/10; log inspected | `native-corrected.log`, Electron43.4.0/Node24.18.1/modules148/SQLite3.53.4 |
| Parent actual wide/narrow UI | PASS,2/2; log and source inspected | `ui-first.log`; parent reports six screenshots visually inspected |

The reviewer did not launch Electron/native/UI/full/build or publish Git state.
Parent owns final serialized DB/all/build checks, source accounting, normal
hooks, push, feature CI, merge/tree equality and integration CI. This report
provides the independent implementation review and complete standalone type/
lint gates; it does not substitute for those remaining acceptance steps.
