# A5f Full-Read Design Review

2026-11-29 (Asia/Shanghai). Base4c5e346, branch codex/drizzle-notes-reads,
explicit C worktree. Sole reviewer write is this report. No production/spec/test
edit, native/type/global/build execution, state-changing Git or delegation. Read
the complete saved hook output, current task artifacts, A5f research/precheck,
applicable contracts and the actual service/callers/installed adapter sources.

## Recommendation

Recommend bounded implementation GO once parent persists the exact type, UI,
batch, lookup, frozen030 qualification and protected-test exceptions below.
No remaining native-feasibility or static design blocker was found. The coherent
three-read scope is preferable to a temporary getAllNotes-only mapper: it resolves
the actual live nullable-ID/type mismatch without hiding records or adding a
second detail binding. This is design approval, not implementation/application
acceptance; the final gates below remain required.

## Query And Output Boundary

- New query-only notes/reads.ts owns listNoteRowsByProblem(db, problemId),
  listAllNoteRows(db) and findNoteRow(db, noteId). Public builders, supplied
  lifecycle-owned handle, one prepare and all/all/get respectively; one/zero/one
  raw native arguments. No cached adapter, extra query, transaction, clock,
  UUID, events, files, validation or catches inside these helpers.
- Select all ten frozen030 fields in schema order. Derive NoteDatabaseRow from
  notes.$inferSelect, replacing created_at/updated_at/deleted_at with raw SQL
  number/number/number|null projections. All three decoders must be bypassed,
  including discarded deleted_at. Diagnostics for native bigint/TEXT/BLOB are
  runtime parity evidence, not relaxation of supported numeric IPC schemas.
- Keep service getDb acquisition, explicit nine-key rowToNote property order,
  all rows/tombstones/orphans, updated_at DESC only, and missing-detail null.
  Keep exact `if (!note.content)` file fallback and `readNoteFile(...) ?? ''`.
  Lists never read files; detail returns the stored id, not JS input or another
  bound id. No header/cache/count repair or new output parser.
- Main read types allow id:string|null and note_type:string. Existing Note and
  createNote retain string id and enum type/input; create body is unchanged.
  Conservatively nullable detail is safe: NotePanelModal selects by requested
  noteId, not returned note.id. No modal/editor/ProblemDetail rewrite is needed.
- Keep noteRecordSchema/NoteRecord as the created shape. Append only derived
  noteReadRecordSchema (override id nullable) and NoteReadRecord. Preserve every
  existing schema field, integer updated_at, SaveNoteImageResult and runtime
  extra file_path/created_at values. Preload list/get/getForDelete annotations
  use read type; create still uses NoteRecord. NoteItem derives read type and
  NoteCreatedItem keeps createProblemNote -> openNote statically string.

## Bounded Consumer Corrections

### Superseding Length-Metric Correction (2026-11-29)

The original UTF-16 assertion in item1 below is retained as historical evidence,
not the current approved contract. The frontend's permanent paired-schema test
found that installed Zod4.6.7 accepts101 astral code points (202 UTF-16 units),
while the initially specified length-only helper rejects them. Independent
inspection confirms core/checks.ts:571-572 uses util.codePointLength for maximum
string length; core/util.ts:1004-1016 counts each valid surrogate pair once and
each unpaired surrogate once. Combining marks, ZWJ, controls and NUL are ordinary
code points; no grapheme segmentation, trimming or normalization occurs.

Parent accepted an explicit amendment to preserve the unchanged notes IPC
schemas, not the erroneous UTF-16 interpretation. The pure ES2020 helper can
reject nonstrings, empty strings and more than400 UTF-16 units, accept strings
of at most200 units, and otherwise compare Array.from(value).length with200.
The400-unit fast rejection is exact because one code point occupies at most two
units; it also bounds the temporary array. No Zod import/parser or input-schema
change is required.101/200 astral points are accepted;201 are rejected. Lone
surrogates, combining sequences, mixed BMP/astral and control boundaries must be
paired with the actual unchanged schemas in permanent tests.

Independent probe under Volta Node22.23.2/Zod4.6.7 compared27 named boundary
cases and30,000 deterministically generated mixed strings with zero mismatches.
Initial terminal probing used the simple Array.from version; the recorded
rerun additionally verifies the recommended exact fast paths. Evidence:

```text
algo-electron/tmp/drizzle-a5f-review-codepoints.cjs
algo-electron/tmp/drizzle-a5f-review-codepoints.log
algo-electron/tmp/drizzle-a5f-review-codepoints.exit (0)
```

Command from package cwd: `node tmp/drizzle-a5f-review-codepoints.cjs`, with
Volta22.23.2 first on PATH. This is predicate evidence, not native/application
acceptance. All other bounded design decisions below remain in force.

### Original Reviewed Decisions

These are deliberate accepted UI corrections, not a claim of identical old UI.
Keep rows, counts, ordering, refresh/drafts and the established design system.

1. A small pure shared/note-id.ts predicate accepts exactly typeof string with
   UTF-16 length1..200, matching existing notes input schemas. Do not import the
   stricter isInternalPageId or trim/reject whitespace/control strings. A paired
   schema-equivalence test is sufficient; no per-row Zod parser or input-schema
   rewrite is needed. This is action availability, not a new security boundary.
2. For null/empty/overlong IDs, guard both callbacks, disable the native delete
   button, exclude active highlighting even for activeNoteId=null, and show a
   persistent Chinese missing/invalid-ID reason explaining both blocked actions.
   aria-disabled or a tooltip alone is insufficient. Do not hide records, invent
   IDs, permit NULL mutations, or change batch deletion/counting policy.
3. Keep separate tagged key domains: JSON ['note-id', id] for EVERY string,
   including invalid strings; ['anonymous-note', index] only for null. Schema
   enforces uniqueness for nonnull IDs. NULL rows have no unique stable tuple;
   positional anonymous identity is an explicit limitation, not stable identity
   across reorders. No per-row editor state or exposed rowid is introduced.
4. Use Object.prototype.hasOwnProperty.call(NOTE_TYPE_LABELS, noteType), then
   known label/class or unknown raw text/base class. Object.hasOwn would require
   broadening the production ES2020 lib, which is not justified. Keep all three
   known labels/classes and the editor's existing three writable enum options.
5. The touched clickable card contains a nested delete button; frontend component
   guidance therefore supports div role=button, tabIndex0 and Enter/Space for
   valid rows, aria-disabled/tabIndex-1 for invalid rows. The key handler first
   rejects event.target !== event.currentTarget, then checks eligibility and
   handles Enter/Space with preventDefault. Do not cancel nested delete's native
   key activation or let it also open the row. Mouse clicks on row text still
   open; delete click retains stopPropagation and its own eligibility guard.

Existing global :focus-visible already supplies a token focus ring. CSS need
only cover the local disabled cursor/reason wrapping and, if needed, visible
disabled delete opacity (notes' opacity0 otherwise overrides the UI default).
No global IconButton, token, responsive layout or broader accessibility redesign.
Keep its existing icon/size/danger/className sequence so old governance assertions
remain valid without edits. Native wide/narrow acceptance must verify visible
reason/no clipping, retained valid interactions, row Enter/Space, independent
nested delete and invalid callbacks. A mocked renderer fixture proves UI, not
native DB/service integration; retain both kinds of evidence separately.

## Private Batch Boundary

Approve private deleteStoredNote(noteId:string|null), public unchanged
deleteNote(noteId:string) delegating to it, and batch calling the private helper.
The private body retains getDb -> native file-path lookup -> original missing
return. Only AFTER those stages add:

```ts
if (noteId === null) throw new Error('Cannot delete a note without an identifier')
```

Then retain original files -> DELETE -> changes -> conditional event -> changes
and return. SQL equality cannot produce a row for null in frozen030; this throw
is an explicit impossible-result/injected-seam diagnostic policy, not a newly
reachable normal error or a claim the mutation body is literally unchanged.
Test that seam independently, with no files/DELETE/events. Keep actual NULL list
lookup (and table-loss preparation failure), empty-ID deletion, partial batch
autocommits/events and actual caller COMMIT/rollback behavior unchanged. Do not
skip null before lookup, use IS NULL, cast it to string or introduce bulk writes.

findNoteFilePath's protected implementation needs the separately accepted
string|null input and named-placeholder .prepare().get({noteId}), preserving its
one raw bind and file_path row/undefined result. Other mutator/storage inputs
remain string. Reprove against the frozen raw-SQL oracle, not merely the current
Drizzle helper or another driver. The private extraction is the smallest type-
honest repair; extending schema/input validation or adding equality-witness
queries is unnecessary.

## Compatibility Qualification Found In This Review

Do not promise arbitrary missing-column behavior for SELECT* versus an explicit
ten-field projection. A manually dropped projection-only field such as
word_count or deleted_at can leave old SELECT* successful while the new query
fails during preparation; old mapping may return undefined or discard that
field. Actual native probes confirm this for word_count/deleted_at/content/
created_at: old detail succeeds, candidate throws SqliteError/SQLITE_ERROR at
prepare. DQS does not supply a literal fallback in the installed native driver;
even SELECT "absent_column" rejects. Missing predicate/order columns or the table
still fail both in the tested cases. Parent accepted this clarification.
Frozen030 is the supported schema. Startup/recovery
guards stay unchanged, and existing handles are not validated on every read.
Future physical-schema changes must reassess the projection contract; do not
translate errors or weaken guards to obtain a misleading parity result.

## Exact Protected Exceptions To Persist

- notes/file-path.ts: only input nullability, sql import, named equality
  placeholder and prepared get binding; no projection, return or lifecycle change.
- NoteService.ts: required imports/read types/mapper/three query substitutions,
  plus the specifically approved private delete extraction, post-miss null throw,
  public wrapper and batch call. Preserve create and all other mutation bodies.
- tests/db/notes-file-path-reads.test.ts: Scenario.lookup annotation becomes
  typeof oldFindNoteFilePath so the frozen string-only oracle remains assignable;
  no oracle or assertion change. Add only the exact full-list recognizer branch.
- tests/db/notes-delete-writes.test.ts and
  tests/electron/notes-file-path-storage.test.ts: add the same precise full-list
  recognizer at the existing classifier, with existing branches unchanged.
- src/shared/types/notes.ts: append derived read schema/type, replace only its
  top NoteItem documentation and the existing NoteRecord output documentation.
  Existing noteRecordSchema definition and image schema/type remain byte-stable.

Each original protected hash and prior exception remains in the chain. No
whole-file exemption or silent rebaseline. Observer additions must match the
captured full normalized projection plus problem_id equality and updated_at DESC,
not any SELECT from notes. Retain all prior tests, error injections, expected
bindings and afterList placement immediately after native all. Add positive and
negative classifier controls separately, without exporting/refactoring old local
observers merely for testing. A5a table-loss trace stays exactly
['db','prepare:list','all:list:["parent"]','db','prepare:lookup']; A5c retains its
matching method-only trace. The captured SQL now supports this exact addition:

```ts
if (
  normalized ===
  'select id, problem_id, title, file_path, note_type, created_at, updated_at, content, word_count, deleted_at from notes where notes.problem_id = ? order by notes.updated_at desc'
)
  return 'list'
```

Reuse quote removal/whitespace folding/trim/lowercase, adding that local
normalization only where kindOf does not already have it. No qualifier wildcard
or optional fields/predicates is needed. Positive cases include generated SQL,
case and whitespace; negatives include path/detail/all, missing/reordered fields,
wrong predicate/order and appended LIMIT. Existing broad legacy SELECT-star
branches remain unchanged; do not accidentally claim these negative controls
tighten those preexisting branches.

## Implementation Acceptance Still Required

New independent full-read oracle and focused tests cover nine output keys/order,
all10 source fields, NULL/empty/tombstone/orphan/type rows, raw times/counts,
native errors/binding/handles and no side effects. Pin query -> mapper -> optional
file fallback; injected storage exceptions propagate, real missing/unreadable
files yield the existing empty fallback, cached content avoids reads, and lists
never read. Actual contained-file cases preserve header/stale header/body, assets,
word count and DB cache unchanged; no unsafe real filesystem diagnostic paths.

Keep A5a-e protected tests/oracles and native/app AST subsequences except explicit
classifier edits. Read IPC tests prove exact result/error forwarding without
output parsing or read notifications; create IPC12 remains unchanged. Schema and
predicate tests cover NULL reads versus string create, arbitrary string types,
integer updated_at and exact UTF-16 eligibility boundaries. Component tests cover
all retained rows, keys/reordering, raw prototype labels, no invalid callbacks,
no NULL active highlight and keyboard event isolation. Existing note tabs/title/
body flush/refresh/governance and both native viewport scenarios remain required.

After writer freeze: independent complete implementation review, both full
typechecks/lint, focused/caller tests, parent-serial native/app/DB/full/UI/build,
protected hashes/ASTs and ordinary hooks/feature/integration CI. Ratchet3 ->0
only with the three real conversions; no scanner weakening. Phase3/PR8 remain
unfinished/draft; no release, archive or installer-acceptance authorization.

## Actual Candidate Evidence

Reviewed the completed research/a5f-full-reads-native-feasibility.md and scratch
files under algo-electron/tmp/ (all use the drizzle-a5f- prefix): candidate.ts,
candidate-tsconfig.json, feasibility.mjs, feasibility-run.mjs, generated-sql.json,
feasibility-cases.json, feasibility-counterexamples.json, and feasibility-first/
qualified/qualified-fixed logs and exit files. Native worker owns execution;
reviewer did not rerun. The candidate config inherits actual production strict/
noEmit/ES2020 settings, and its real imported schema/client compile without
diagnostics.

Actual Electron43.4.0 / better-sqlite3 13.0.3 reports SQLite3.53.4 via a live query
(Electron's Node24.18.1 differs from the Node22.23.2 build/typecheck launcher).
Initial strict/native run exits0:235 checks,230 differential operations. Expanded
final run exits0:241 checks, the same230 differential comparisons with zero
differences, plus intentionally separate negative controls/counterexamples.

The intermediate expanded run exits1 on one scratch negative-control expectation:
binding JS number123 to TEXT id stores '123.0', not the guessed '123'. Native
worker corrected that exact expectation; candidate production shape is unchanged.
The original failed log/bundle/exit are retained. This is not a candidate query
failure or permission to hide a previously failing permanent regression.

| Evidence | Observed result |
| --- | --- |
| Baseline full outputs | All10 schema-order fields and nine-key mapped outputs; empty/missing, repeated NULL IDs, empty/Unicode/NUL/surrogate/literal IDs, orphan/standalone, tombstones and unknown prototype type values match |
| Native boundary | One prepare/all or prepare/get; exactly one/zero/one full-read bindings and one path binding, same argument references including containers; no extra driver query |
| Invalid bindings | NULL/undefined/number/fraction/NaN/infinity/bigint/overflow/boolean/Symbol/object/function/Date/buffers/typed arrays/array containers retain results or native name/code/message and prepare/step order |
| Raw scalar decoding | Epoch/negative/fractional/out-of-Date/large integer/TEXT/BLOB across all three timestamps, both safeIntegers modes and raw count survive; discarded deleted_at is still raw |
| Errors/state/handles | Injected prepare/step thrown-object identity, missing table/common columns, query_only, readonly, closed/new handles, transactions/savepoint visibility/rollback and unchanged rows/schema/ledger/total_changes match |
| Negative controls | Ordinary Date decoding truncates fractions/throws on bigint; leaving deleted_at decoded throws before mapping; two-bound-ID projection adds a native argument and returns number123 rather than stored TEXT '123.0' |

This is query/factory feasibility, not service/IPC/filesystem/UI acceptance. The
all10 baseline schema is seeded from frozen0000_baseline.sql; no user database or
service/storage import under RUN_AS_NODE. Scratch readonly files remain safely
under workspace tmp as evidence; no recursive deletion was necessary.

Captured SQL uses unqualified double-quoted selected columns, then qualified
WHERE/ORDER columns. By-problem SQL normalizes to the exact observer branch above;
all-list omits WHERE, detail ends `where "notes"."id" = ?`, and path is exactly
`select "file_path" from "notes" where "notes"."id" = ?`. All-list `.all()`
prepares internally once; adding an explicit .prepare() is unnecessary.

The reviewed governing draft project/drizzle-notes-reads.md matches these
decisions. Parent has separately approved its exact normalized classifier branch
and protected schema/comment edits; final GO/status persistence remains parent-
owned. No test or product patch was made by this reviewer.

## Verification Status

- Findings fixed: no source fixes in this research-only review. Parent accepted
  the missing-column scope clarification and bounded keyboard/predicate choices.
- Findings not fixed: no remaining design blocker after accepted qualifications;
  implementation and permanent/application/global acceptance remain future gates.
- Lint: not run (design-only, execution explicitly reserved).
- TypeCheck: strict candidate pass inspected; not a full application typecheck.
- Tests: actual-native241 controls/230 differential operations inspected; reviewer
  did not rerun, and no application acceptance is claimed.
