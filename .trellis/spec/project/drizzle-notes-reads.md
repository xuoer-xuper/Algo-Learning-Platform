# Drizzle Notes Full Reads

## 1. Scope / Status

A5f follows integrated A5e/handoff4c5e346. Parent selects the coherent three-read
slice with the bounded truthful-output, list-action and private batch adaptations
below. Parent GO2026-11-29 accepts actual-native241 checks (230 differential
operations with zero differences) and independent a5f-full-reads-design-review.
This is implementation permission, not final application acceptance.

Historical implementation/review checkpoint2026-11-29: A5f source was frozen and
independently checked, but a later global recovery-cleanup ENOTEMPTY held
integration. Recovery was unchanged and outside the notes slice at that point;
an unchanged diagnostic pass did not dispose the blocker. User then separately
approved the prerequisite governed by recovery-scratch-cleanup.md. Its rejected
sync candidate and reviewed awaited replacement retain both failed fixtures.
See a5f-recovery-cleanup-verification.md and a5f-recovery-final-review.md in the
active task's research directory for current evidence and remaining gates.
No global acceptance or merge follows from implementation approval alone.

No physical schema/history, input validation, create/write/storage semantics,
directory layout, privacy/export, version or release change. Phase3 remains open.

## 2. Query And Output Contracts

```ts
// electron/db/repositories/notes/reads.ts
type NoteDatabaseRow = Omit<
  typeof notes.$inferSelect,
  'created_at' | 'updated_at' | 'deleted_at'
> & {
  created_at: number
  updated_at: number
  deleted_at: number | null
}
type NoteRead = Omit<NoteDatabaseRow, 'deleted_at'>
listNoteRowsByProblem(db: Database.Database, problemId: string): NoteDatabaseRow[]
listAllNoteRows(db: Database.Database): NoteDatabaseRow[]
findNoteRow(db: Database.Database, noteId: string): NoteDatabaseRow | undefined
```

- Wrap the supplied handle with createDrizzleClient; no lifecycle/cache ownership.
  Public getTableColumns plus plain raw SQL overrides for ALL three timestamps
  bypass Date decoders, including discarded deleted_at. Select all ten frozen030
  columns, not a synthetic table or raw complete SELECT.
- Per-problem/detail use named placeholders with exactly one raw native argument;
  all-list has zero. One prepare/all or prepare/get at the existing acquisition
  point. Preserve present undefined and native container binding. No second bound
  ID projection, JS input-ID substitution, normalization or extra query.
- Both lists order only updated_at DESC. Keep NULL/empty IDs, tombstones, orphans,
  arbitrary string note_type, native tie order and complete raw values. No LIMIT,
  secondary order, join, deduplication or filter.
- Service maps exactly nine keys in existing order: id, problem_id, title,
  file_path, note_type, content, word_count, created_at, updated_at. Remove false
  row/enum assertions; do not leak deleted_at or parse outputs.
- List/detail return NoteRead shapes; existing Note/createNote remain string-ID
  and enum-specific. Conservative nullable detail does not imply that supported
  string equality matches NULL. Stored native representation is authoritative.
- Missing detail returns null before files. Exact `if (!note.content)` reads
  stored file_path once and assigns `readNoteFile(...) ?? ''`. Nonempty cache
  and lists never read files. No header stripping, cache/count repair, writes,
  clock/UUID, event, new catch or transaction. Mocked thrown storage errors still
  propagate; real readNoteFile retains its caught filesystem failures.
- Diagnostic bigint/TEXT/BLOB/fractional/out-of-Date scalars stay raw. They do not
  widen supported integer-time IPC schemas or permit Date coercion.
- Compatibility is qualified to frozen030. SELECT-star versus explicit fields
  is NOT equivalent on arbitrary altered DDL: a missing unreferenced column can
  let old SQL succeed while new SQL fails. Actual native missing word_count,
  deleted_at, content and created_at all fail at prepare; this build does not
  fall back to a DQS literal. Common missing-table/predicate/order failures retain
  native class/code/stage; quoted diagnostic wording can differ. Startup/recovery
  validation stays unchanged, not newly repeated on every read.

## 3. Shared Types And Bounded Consumer Safety

- Keep noteRecordSchema/NoteRecord as string-ID created shape. Add derived
  noteReadRecordSchema by extending only id with z.string().nullable(), and infer
  NoteReadRecord. Original schema definition, string note_type/integer updated_at
  and image schema remain unchanged. Only two old explanatory comments may change.
- Preload list/get/getForDelete use NoteReadRecord; create stays NoteRecord.
  NoteItem derives read output; NoteCreatedItem derives created output and types
  createProblemNote. No parser, payload rewrite, runtime extra-field removal,
  renderer import of main/schema/native code or broader request ID/enum.
- shared/note-id.ts provides pure isNoteId(value: unknown): value is string using
  typeof and Unicode code-point length1..200, matching installed Zod4.6.7's
  unchanged get/delete schemas. A surrogate pair counts once; a lone surrogate
  counts once. No normalization/grapheme counting, trimming or control exclusion.
  Parent amendment2026-11-29 corrects the earlier UTF-16 design assumption after
  permanent equivalence tests fail on101astral characters. Keep that failure.
  A bounded implementation rejects empty or >400 UTF-16 units, accepts <=200
  units, otherwise counts Array.from(value).length<=200. This is exact because
  each code point has at most two units; no runtime Zod or private-library import.
  Whitespace/control/NUL/lone-surrogate strings remain accepted; this is action
  eligibility, not stronger path/storage safety.
- NoteList keeps every row. Missing/empty/overlong IDs cannot call open/delete,
  never become active, use aria-disabled/tabIndex=-1 and disabled delete, and
  show a persistent visible accessible Chinese reason. Guard both callbacks.
- Keys are JSON-tagged ['note-id', id] for EVERY string (including invalid strings)
  and ['anonymous-note', index] only for NULL. Anonymous identity is positional
  under reorder; no existing unique stable tuple is available. Do not invent IDs.
- Unknown type text stays raw with base badge. Use own-property label lookup
  (Object.prototype.hasOwnProperty.call for current ES2020 lib), preventing
  __proto__/constructor/toString object/function labels. Known labels/classes and
  editor's three writable options stay unchanged.
- Clickable rows containing delete gain role=button/tabIndex and Enter/Space
  activation. Keyboard handler requires target===currentTarget, then valid ID
  before preventDefault/open. Nested delete must not open the row or lose native
  click. Preserve existing mouse behavior and global focus-visible tokens.
- CSS is limited to disabled cursor/button visibility and wrapping reason text.
  No restyle, layout redesign, shared IconButton, editor/draft/refresh/selection
  or ProblemDetail confirmation-flow change.

## 4. Private Batch Boundary

Truthful nullable rows expose an old type lie in deleteNotesByProblem. Parent
accepts private deleteStoredNote(noteId: string | null), with public
deleteNote(noteId: string) delegating and batch calling the private helper.

Keep getDb -> actual findNoteFilePath -> original missing return -> explicit null
guard -> files -> DELETE -> first changes read -> conditional notes event ->
second changes read. An injected impossible found-row plus NULL throws
Error('Cannot delete a note without an identifier') before files/DELETE/events.
Native equality cannot reach this guard on frozen030. This is a new integrity
boundary, not a claim that the old body is literally unchanged. Never skip NULL
before its native lookup; afterList table loss must still fail at preparation.

findNoteFilePath's internal parameter widens to string|null and uses
eq(notes.id, sql.placeholder('noteId')) with prepare().get({ noteId }). Public
mutations/IPC/storage/deleteNoteRow remain string. Reprove this protected helper
against the unchanged old oracle on actual better-sqlite3. Preserve batch list
order, empty-ID internal deletion, NULL no-match, count, per-success events,
partial autocommits and caller rollback/failed-COMMIT file divergence.

## 5. Protected Exceptions And Acceptance

Keep all old hashes/oracles/assertions/injections. Exact future exceptions are:
the path-helper binder/signature; private delete extraction/guard/batch call;
Scenario.lookup annotation to typeof oldFindNoteFilePath in the A5a test;
derived shared schema/type plus two comments; and three old list classifiers.
Actual candidate SQL is captured in tmp/drizzle-a5f-generated-sql.json. Parent
approves adding the following exact normalized equality branch to statementKind
in tests/db/notes-file-path-reads.test.ts and
tests/electron/notes-file-path-storage.test.ts, and kindOf in
tests/db/notes-delete-writes.test.ts (normalize locally there as the others do):

```ts
if (
  normalized ===
  'select id, problem_id, title, file_path, note_type, created_at, updated_at, content, word_count, deleted_at from notes where notes.problem_id = ? order by notes.updated_at desc'
)
  return 'list'
```

Normalization removes double quotes, folds whitespace, trims and lowercases,
as in existing observers. Keep every old branch. No optional projection/WHERE,
new broad regex or qualifier wildcard is needed for this captured SQL. Positive
controls include actual SQL/case/whitespace; negative controls include path-only,
detail/all-list, missing/reordered fields, wrong predicate/order and added LIMIT.
afterList stays after native
all; preserve the table-loss trace ending in db/prepare:lookup. Add positive and
negative controls without rewriting previous assertions or exempting whole files.

Required: independent full-read SQL/service oracle; full values/key-order/raw-time/
bind/error/handle/transaction differentials; read/create schema and IPC forwarding;
UI retained rows/predicate/keys/prototype labels/keyboard/draft regressions; actual
native query-only and isolated real-app fallback/files/no-mutation evidence;
wide/narrow native UI reason/keyboard/deletion acceptance. Prior native/app ASTs
remain ordered subsequences except exact approved classifier changes.

Parent owns two DB suite registrations (full reads and classifier controls) and
exact bare-SQL3-to0 ratchet by removing the now-zero budget entry, protected
accounting, serial native/app/DB/full/UI/build and normal hooks/CI. Both complete
type programs, lint and independent review precede acceptance. No release,
installer acceptance, phase completion or archive follows from this slice alone.

## 6. Validation Matrix And Representative Cases

| Case | Required outcome |
| --- | --- |
| Good: string-ID row with cached body | Nine raw service fields; no filesystem read, mutation, clock or event |
| Base: missing detail | Return null before filesystem access |
| Base: NULL, empty or overlong list ID | Keep the row and raw label; disable only open/delete with a persistent reason |
| Base: whitespace, NUL or lone-surrogate ID of1..200code points | Preserve unchanged notes IPC eligibility, not the unrelated internal-route policy |
| Base:101or200astral characters | Accept, although UTF-16 length exceeds200;201code points are invalid |
| Bad: malformed native parameter | Preserve exact argument count/value and native error stage/identity; do not sanitize |
| Bad: missing frozen030 projection column | New prepare failure is documented incompatibility with altered DDL, not parity |
| Bad: injected found-row for NULL batch ID | Throw the approved integrity error after lookup and before files/DELETE |

Tests must assert field and key order, native bind counts/identity, all three raw
timestamps, zero side effects, fallback bytes, error identity/stage and caller
transaction visibility. Shared/preload tests distinguish nullable reads from
string-ID creation without runtime parsing. Component/native UI tests retain
all rows, raw prototype-like labels, invalid reasons and nested keyboard actions.

## 7. Wrong Versus Correct

- Wrong: `input = 'note'` in a differential helper whose matrix includes
  explicit undefined. JavaScript silently replaces that diagnostic input.
  Correct: require `input: unknown`, and pass explicit undefined for no-input
  cases. Inspect the native argument trace, not just the test-case label.
- Wrong: derive raw projections for created_at/updated_at but let deleted_at use
  timestamp_ms decoding because the service later discards it. Correct: override
  all three columns; native bigint/out-of-Date values must reach the mapper raw.
- Wrong: discard anonymous rows or skip NULL batch entries before lookup.
  Correct: retain list rows, gate only their UI actions, and keep the actual
  equality lookup before the private missing/integrity boundary.
- Wrong: assume a library's min/max string lengths use JavaScript .length.
  Correct: compare against the installed public schemas with astral, malformed
  surrogate, combining and mixed boundaries; pin this behavior in regressions.
