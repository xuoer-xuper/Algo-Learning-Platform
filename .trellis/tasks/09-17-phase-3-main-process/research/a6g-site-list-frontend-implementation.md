# A6g frontend implementation

Date: 2026-12-04. Worker: `site_lists_frontend`.
Workspace: `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`.
Branch operations, full verification and Git publication remain parent-owned.

## Implemented boundary

- Added pure `isSiteId` and `siteListKey` helpers. Eligibility matches unchanged
  sites/cookies input schemas: 1–200 Unicode code points, without trimming or
  excluding control characters. Keys tag all string IDs separately from ordinal
  anonymous rows and are never used as API inputs.
- `settingsApi.loadSites` returns backend-owned `SiteConfigReadRecord[]`.
  `SiteManagementPanel` retains every list row, disables unavailable actions,
  supplies persistent visible explanations linked by `aria-describedby`, guards
  toggle/delete callbacks and rechecks the pending target on confirmation.
  Import/create/detail inputs remain `SiteConfigRecord`.
- `CredentialsPage` retains its single intentional global masked-credential
  read. Strict credential association is unchanged. Cookie requests skip invalid
  IDs and results follow Promise.all row positions; repeated null rows remain
  distinct. Those rows explicitly show unavailable Cookie status, while URL-only
  login navigation remains enabled.
- `ScriptSite.id` becomes `string | null`. The editor distinguishes checked
  membership from selection eligibility. Null/empty IDs cannot change bindings;
  a stored selected empty ID stays checked and disabled. Every nonempty string,
  including whitespace and overlong strings, remains eligible. Guarded callbacks
  and string-array save payloads are retained.
- CSS changes are limited to explanatory text and the unavailable script row
  cursor. No common component or renderer harness changes were made.

## Files owned and changed

All package-relative paths below are within `algo-electron/`:

- New `src/shared/site-id.ts`.
- `src/features/settings/settingsApi.ts`.
- `src/features/settings/SiteManagementPanel.tsx`.
- `src/features/settings/CredentialsPage.tsx`.
- `src/features/scripts/types.ts`.
- `src/features/scripts/UserScriptEditor.tsx`.
- `src/styles/settings.css` and `src/styles/scripts.css`.
- New `tests/shared/site-id.test.ts`.
- New `tests/components/site-list-reads.test.tsx`.
- New `tests/ui/site-read-actions.pw.spec.ts`.

This report is the only task/spec artifact written by this worker. Backend
shared DTO/preload edits and parent task/spec edits were left to their owners.
Existing tests, oracles, runners and baseline assertions were not edited.

## Completed non-native verification

Commands used pinned Node 22.23.2 via a process-local PATH prefix.

- Prettier wrote all eleven owned source/style/test files.
- Scoped ESLint passed for all nine owned TypeScript/TSX files with
  `--report-unused-disable-directives --max-warnings 0`.
- `pnpm exec vitest run tests/shared/site-id.test.ts
tests/components/site-list-reads.test.tsx
tests/components/credentialsPage.test.tsx` passed: 3 files, 18 tests.
  The new helper suite has 3 tests, the new component suite has 13, and the
  unchanged existing credential suite has 2. An earlier run passed 16 tests;
  the final two additions directly exercise callback guards after row ID loss.

Helper coverage compares actual unchanged sites and Cookie schemas against
non-string values, null/empty/literal IDs, whitespace/control characters,
200/201 BMP and astral characters, mixed strings, combining characters and lone
surrogates. It verifies key disjointness and frontend API type contracts.

Component coverage retains all rows without React key warnings, checks visible
and accessible reasons, exact valid toggle/delete IDs and confirmation timing,
callback/confirmation defenses, reordered refetches, one global credential read,
strict associations, no invalid Cookie calls, URL-only login, out-of-order Cookie
completion, refreshed row associations, script long/whitespace selections,
checked-disabled empty bindings and the exact string selection save boundary.

## Pending parent gates and qualifications

The new Playwright suite is **written but unrun by this worker**. It has two
cases, 1280×800 and 800×600, and each uses all three real renderer views. It uses
the existing centered Electron harness, opens `app.firstWindow()` inside
try/finally and closes the app in finally. It does not move the physical cursor
or window, weaken assertions or add retries/ignore behavior.

The suite checks disabled native pointer attempts, accessible descriptions,
reason geometry/wrapping, keyboard skipping of disabled controls, valid
Enter/Space behavior, canceled and confirmed deletion, reorder/refetch, Cookie
request IDs, strict credentials and anonymous URL login, stored empty bindings,
string-only save arguments and screenshots in all three views. API fixtures
are renderer interaction evidence only; they do not prove repository behavior
or main-process save validation. In particular the selected empty binding is
preserved in the outgoing payload; existing backend validation remains intact.

**Both complete type programs remain pending parent execution.** Native tests,
full lint/test:all/build gates, independent review, normal hooks, feature CI,
integration CI and Git commit/push/merge are also parent-owned and were not
run or claimed here. The UI fixtures and all source/test files are stable for
the parent's serial checks.
