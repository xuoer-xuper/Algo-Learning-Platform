# A5f Core Implementation Checkpoint

2026-11-29. Implements parent GO in project/drizzle-notes-reads.md on4c5e346.
Core worker owns backend/service/new focused/oracle/read-IPC tests and two precise
old DB observer edits only. Frontend, permanent native/app additions, parent
runner/ratchet/protected accounting and global/integration gates are separate.

## Changes

- `electron/db/repositories/notes/reads.ts`: public full-ten-field selects with
  all-three raw timestamp projections, schema-derived NoteDatabaseRow/NoteRead,
  one/zero/one native binds and supplied connection ownership.
- `electron/db/repositories/notes/file-path.ts`: exactly approved nullable
  internal parameter and prepared named-placeholder binder.
- `electron/notes/NoteService.ts`: remove false handwritten row and enum cast;
  retain nine-key mapper, replace three query expressions, separate created/read
  return types, private deleteStoredNote with approved guard after native lookup/
  missing check, string-public wrapper and batch private call. Create/title/type/
  content/image/resolve bodies and detail fallback tail remain unchanged.
- `tests/db/notes-full-reads-oracle.ts`: independent frozen original three read
  SQL operations plus original mapper/service fallback; no production imports.
- `tests/db/notes-full-reads.test.ts`:54 focused checks, using full frozen baseline
  schema and intercepted service storage. Covers all values/keys/rows/ties, raw
  instants including discarded deleted_at and safeIntegers, malformed bindings,
  prepare/step/acquisition errors, exact SQL/binds, no clocks/UUID/events/writes,
  fallback/cache/count behavior, query_only/readonly/independent/closed/replaced
  handles, caller transaction/savepoint/rollback, explicitly qualified damaged
  schemas, NULL-before-lookup, empty-ID internal deletion, afterList table loss
  and impossible found-NULL integrity seam.
- `tests/ipc/notes-reads.test.ts`:16 checks for exact returned arrays/objects and
  extras, missing/null output, unchanged request validation, raw accepted string
  IDs, propagated error identity and absent legacy/data notifications.
- `tests/db/notes-read-observers.test.ts`: extracts each actual private classifier
  with TypeScript AST, transpiles only that pure function and executes in an
  isolated vm.36 controls across the two DB and one app observer: exact captured
  query/case/whitespace/old branch versus missing/reordered fields, path/detail/all,
  predicate/order changes, LIMIT and secondary-order negative cases.
- Old notes-file-path-reads.test.ts only changes approved Scenario.lookup type
  and exact complete-list equality branch. Old notes-delete-writes.test.ts only
  adds approved normalization/complete-list branch. No old case/assertion changes.

## Checks At This Checkpoint

All commands use package cwd and Volta Node22.23.2. Native/app/global gates are
NOT run by this checkpoint, and Vitest results are not relabeled native proof.

| Check | Result |
| --- | --- |
| Initial pnpm typecheck | Pass |
| Initial pnpm typecheck:tests | TS2769 in new observer harness: assert.equal(typeof classify,'function') did not narrow unknown |
| Mechanical correction | Use assert.ok(typeof classify === 'function'); no cast or behavior/assertion weakening |
| Repeated full typecheck + typecheck:tests | Both pass |
| New full-read + read-IPC focused run | 2files70tests pass first run |
| Scoped ESLint across all9 owned code/test files | Pass |
| Scoped Prettier check across all9 owned code/test files | Pass |
| Existing A5a-e + createIPC + new full-read/readIPC | 8files408tests pass |
| Observer focused subset for the two updated DB classifiers | 24pass,12 app cases intentionally not selected pending approved app edit |

Package scratch logs retain first failures and successful repeats:

```text
tmp/drizzle-a5f-core-types-first.log/.exit
tmp/drizzle-a5f-core-testtypes-first.log/.exit
tmp/drizzle-a5f-core-types.log/.exit
tmp/drizzle-a5f-core-testtypes.log/.exit
tmp/drizzle-a5f-core-focused-first.log/.exit
tmp/drizzle-a5f-core-lint-first.log/.exit
tmp/drizzle-a5f-core-format.log/.exit
tmp/drizzle-a5f-core-regression.log/.exit
tmp/drizzle-a5f-core-observers.log/.exit
```

## Remaining Acceptance / Freeze

Core files are stable at this checkpoint. Parent retains independent protected
hash/AST accounting. The app classifier is intentionally not changed by this
ownership phase; full observer36, native/app additions and real application
fallback evidence remain pending. No full DB/all/build/UI, commit, push, merge,
release or phase completion is claimed. Frontend worker owns separate live edits;
they were not reverted or included as this worker's changes.
