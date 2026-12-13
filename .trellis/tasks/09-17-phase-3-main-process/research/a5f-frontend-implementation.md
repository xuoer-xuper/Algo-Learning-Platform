# A5f Frontend Implementation

## Boundary And Status

Implemented in the C-drive release-2-0-1 worktree only. All frontend production
and test files are frozen for parent gates as of 2026-11-29. This worker did not
change Git state, the original D-drive worktree, old tests, input schemas,
platform/templates, runners, scanners or test configuration. No native Electron,
Playwright, global, packaging or release command was executed by this worker.

The behavior gap was nullable stored IDs and arbitrary stored type text reaching
a consumer that assumed an actionable string ID. The fix preserves every row
and raw output, separates read/create types, and guards only list open/delete.
No modal/editor, draft, refresh, ProblemDetail or storage behavior is redesigned.

## Files Changed

All paths in this list are relative to `algo-electron/`:

- `src/shared/types/notes.ts`: derive `noteReadRecordSchema` and `NoteReadRecord`
  by extending only ID nullability. Original created schema and image schema stay
  unchanged. Only the two parent-approved old explanatory comments change.
- `src/preload/index.ts`: annotate list/get/getForDelete with the read type;
  create remains string-ID `NoteRecord`. There is no new runtime parser or map.
- `src/features/problems/notesTypes.ts`: read-derived `NoteItem` and separate
  created-derived `NoteCreatedItem`; known writable labels stay unchanged.
- `src/features/problems/problemsApi.ts`: only create return type/import changes.
- `src/shared/note-id.ts`: pure bounded code-point policy matching unchanged IPC.
- `src/features/problems/NoteList.tsx`: retain rows, tagged keys, own-property
  label lookup, visible invalid reason, guarded click/delete, and keyboard target
  isolation. NULL identity remains positional, never a fabricated database ID.
- `src/styles/notes.css`: only disabled cursor/button visibility and reason wrap.
- `tests/shared/note-read-contracts.test.ts`: 56 schema/type/predicate cases.
- `tests/components/note-list-reads.test.tsx`: 38 retained-row/action/key/label cases.
- `tests/ipc/notes-read-preload.test.ts`: five real preload forwarding cases using
  the existing Electron double; result/input identity, nullable/invalid-string
  retention, extra fields, missing detail, string-ID create and rejected promises.
- `tests/ui/note-read-actions.pw.spec.ts`: two native-renderer viewport cases,
  1280x800 and 800x600, awaiting parent execution.

## Executable Contract Correction

The original reviewed proposal assumed Zod measured UTF-16 units. The permanent
equivalence test disproved this: installed Zod4.6.7 accepts 101 astral characters
(202 UTF-16 units), while the initial helper rejected them. The worker stopped
predicate changes, preserved the failing run, and escalated to the parent. The
parent obtained independent source/probe review and amended PRD/design/implement
and `drizzle-notes-reads.md` before implementation resumed.

Installed source evidence:

- `node_modules/zod/v4/core/checks.js:265`: max-length check counts Unicode code
  points when UTF-16 length exceeds its bound. Source equivalent is
  `node_modules/zod/src/v4/core/checks.ts:568`.
- `node_modules/zod/v4/core/util.js:619`: one surrogate pair counts once and a
  lone surrogate counts once. No grapheme counting or normalization is involved.
- `tmp/drizzle-a5f-frontend-id-boundaries.json` and matching `.log`/`.exit` retain
  the Node22.23.2/Zod4.6.7 measurement matrix (31 rows).

The amended helper rejects nonstrings, empty strings and more than 400 UTF-16
units, accepts strings of at most 200 units, and otherwise checks
`Array.from(value).length <= 200`. The allocation is bounded to at most 400 units.
No Zod runtime/private-library import, normalization, trimming, input change or
stricter internal-page policy is introduced.

Permanent tests cover 100/101/200/201 astral strings, 200/201 BMP strings, mixed
BMP/astral and astral/lone-high boundaries, combining marks, lone high/low,
separated/reversed malformed surrogate sequences, NUL/space boundaries and a
large diagnostic string. The original schema-equivalence assertion remains.

## Validation

All commands use Node22.23.2 and pnpm12.8.1 from `algo-electron/`. Logs and exit
files are under its ignored `tmp/` directory.

The focused run used `pnpm exec vitest run` with the files below. The equivalent
reproduction command uses pnpm's direct binary shorthand: the existing docs
guard incorrectly matches the npm-exec substring inside a fenced pnpm-exec
command. Parent corrected this example only after the first global docs check;
the guard and actual invocation evidence remain unchanged.

```powershell
pnpm vitest run tests/shared/note-read-contracts.test.ts tests/components/note-list-reads.test.tsx tests/ipc/notes-read-preload.test.ts tests/ipc/preloadSurface.test.ts tests/components/noteTabIsolation.test.tsx tests/components/dataRefreshSurfaces.test.tsx tests/components/controlGovernance.test.ts tests/components/iconGovernance.test.ts tests/ipc/timestampSchemas.test.ts
```

- `drizzle-a5f-frontend-focused1`: eight suites/93 tests passed; the new shared
  suite failed at collection because `%j` cannot serialize a BigInt title.
  Fixed only new test case titles and wrapped array-valued parameter cases to
  ensure arrays are tested as values rather than expanded argument tuples.
- `drizzle-a5f-frontend-focused2`: 122 passed, one failed. This is the real
  astral-policy mismatch described above, not a flaky test or native DB result.
- `drizzle-a5f-frontend-focused3`: nine suites, 166 tests passed after reviewed
  amendment and expanded regression coverage.
- `pnpm exec tsc --noEmit`: `drizzle-a5f-frontend-typecheck1` and `typecheck2`
  both pass. Latest run is after the policy amendment.
- `pnpm exec tsc -p tsconfig.tests.json --noEmit`:
  `drizzle-a5f-frontend-test-types1` and `test-types2` both pass. Latest run
  includes the new native UI source and the final boundary matrix.
- Scoped `pnpm exec eslint <owned TS/TSX files>
--report-unused-disable-directives --max-warnings 0`: `lint1` and `lint2` pass.
- Scoped `pnpm exec prettier --write <owned files>`: `format1/2/3` pass;
  `pnpm exec prettier --check <all 11 owned code/test/CSS files>`:
  `drizzle-a5f-frontend-format-check1` passes. Original protected shared schema
  formatting did not change.

The backend worker observed two transient new-preload-test construction errors
while edits were in progress (wrong channel import path and omitted required
create fields). They were corrected before this worker's first type run, without
touching any old test. Both final type programs pass on the corrected files.

## Native UI Coverage And Limits

The new Playwright suite uses the existing real renderer screenshot harness and
real Electron/Chromium interaction, but overrides the notes API with fixtures.
It is UI evidence only, not native database or service forwarding evidence.

At both viewports it checks every retained invalid row and persistent reason,
accessible name/disabled/tab state, reason geometry/wrapping, raw prototype-like
badges, and no accidental active selection. Trusted pointer clicks hit invalid
row content and disabled delete controls without invoking open/delete. Actual
Tab skips invalid rows; Enter/Space open valid rows; nested Enter/Space retain
native button activation and open only confirmation, never the row. Confirmed
deletion preserves a different active editor. Whitespace/NUL and 200-astral IDs
open with their exact original value; the astral row can be deleted while the
201-astral row remains disabled. Page errors/console errors must remain empty.
Screenshots are written under `tmp/note-read-actions-ui/` by the parent run.

Governance exception: the generic UI README/ListRow recommends sibling actions,
but the existing NoteList is a clickable card with nested native delete. Parent
explicitly accepted the task-specific exception in `frontend/components.md`:
retain its structure, add role/tab/keyboard, and require
`event.target === event.currentTarget` before row activation. This report does
not claim that pattern is ideal general-purpose ARIA or redesign shared UI.

## Remaining Parent Gates

Independent implementation review, actual wide/narrow UI execution and visual
inspection, protected-source accounting, serial native/app/DB/full/UI/build
gates, ordinary hooks/CI and integration remain parent-owned. This report does
not mark phase 3 complete, approve a release, or substitute mocked evidence for
native storage acceptance. Anonymous rows necessarily retain positional identity
under reorder; no unique stable persisted key exists for NULL IDs.
