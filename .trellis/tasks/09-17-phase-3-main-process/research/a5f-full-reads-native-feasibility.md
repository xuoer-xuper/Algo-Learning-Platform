# A5f Full Reads - Installed Types And Actual-Native Feasibility

2026-11-29. Research-only execution on the explicit C worktree at base4c5e346.
No production, old test/oracle, schema, runner, specification or Git state was
changed by this worker. Sole tracked write is this report; executable candidates,
logs and synthetic databases stay under package `tmp/drizzle-a5f-*`. This is
candidate feasibility, not service/IPC/UI/application or full-slice acceptance.

## Result And Provenance

- Candidate strict typecheck succeeds with installed TypeScript6.0.3, extending
  the project's strict ES2020/bundler/noUnused configuration. No casts, `any`,
  assertion suppressions, fake schema or private Drizzle APIs are needed.
- Actual process: Electron43.4.0, its Node24.18.1, better-sqlite3 13.0.3,
  `SELECT sqlite_version()` reports3.53.4. Node22.23.2 launches tsc/esbuild and
  spawnSync; the native database run is Electron with ELECTRON_RUN_AS_NODE=1.
- Initial run:235 checks,230 old/new comparisons, zero parity differences;
  typecheck, esbuild and native process each exit0.
- Final expanded run:241 checks, comprising230 old/new comparisons with zero
  parity differences and11 state/negative-control/qualification checks. Four
  intentionally non-equivalent damaged projection schemas and the bound-ID
  alternative are counterexamples, NOT successful parity claims.
- Expanded run initially exits1 on a mistaken scratch diagnostic expectation:
  JS number123 bound to a TEXT ID stores/returns `'123.0'`, not `'123'`. Only
  that exact expected string is corrected; candidate source is unchanged. The
  initial failed output is retained. Final strict/esbuild/native rerun exits0.

Package-relative evidence:

```text
tmp/drizzle-a5f-candidate.ts
tmp/drizzle-a5f-candidate-tsconfig.json
tmp/drizzle-a5f-feasibility.mjs
tmp/drizzle-a5f-feasibility-run.mjs
tmp/drizzle-a5f-feasibility-first.log/.exit                 # 235, exit0
tmp/drizzle-a5f-feasibility-qualified.log/.exit             # wrong scratch expectation, exit1
tmp/drizzle-a5f-feasibility-qualified-fixed.log/.exit       # 241, exit0
tmp/drizzle-a5f-generated-sql.json
tmp/drizzle-a5f-feasibility-cases.json                      # 230 comparisons
tmp/drizzle-a5f-feasibility-counterexamples.json
```

Candidate SHA256:
`36462451050a8a899a804b148878b020e6bb0597b2a595f3552882db42f422f1`.
Final probe SHA256:
`bf7236d6f62f948bcdcc0570dcec8a3554f29c975dc304f4da70d806dd95520f`.
Frozen A5a oracle SHA256:
`e3228dd171067c49661938908c7c43d276d4a1c61f1635cb949e61e1d7682f2c`.
Full baseline SQL used to create each synthetic database SHA256:
`b92f46f0e3cf2258b73dd4c1845c4646640b2f7d98309ef96d681bbf2bc20216`.

## Strict Candidate Contract

```ts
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
findNoteFilePath(db: Database.Database, noteId: string | null):
  Pick<typeof notes.$inferSelect, 'file_path'> | undefined
```

The select object spreads public getTableColumns(notes) and overrides all three
time columns with raw `sql<number>` / `sql<number | null>` column references.
Ordinary field decoders are identity. Nullable IDs and arbitrary string type are
inherited from schema. Numbers describe supported storage, not a new bigint/TEXT/
BLOB IPC contract; diagnostic scalars are not coerced.

Per-problem and detail equality use named placeholders, eager `.prepare()`, then
`.all({problemId})` / `.get({noteId})`. All-list uses synchronous `.all()` with no
arguments. Path uses the same prepared named-placeholder equality and nullable
internal parameter. Exactly one supplied connection/native prepare and all/get
execute per operation; one/zero/one/one raw native arguments respectively. The
explicit undefined key remains present. Native argument identity is asserted,
including arrays, objects, buffers and Symbol: there is no JS flatten/coercion.

No candidate imports service/storage/events/clock, acquires a handle, opens or
closes a connection, caches an adapter, adds a transaction, joins, deletion filter,
LIMIT or secondary order. Lifecycle remains with the caller.

## Exact Generated SQL

All ten projected columns, including the raw timestamps, are unqualified by the
installed builder. Predicate and order columns are qualified. Do not infer SQL
spelling from template interpolation alone.

```sql
-- byProblem
select "id", "problem_id", "title", "file_path", "note_type", "created_at", "updated_at", "content", "word_count", "deleted_at" from "notes" where "notes"."problem_id" = ? order by "notes"."updated_at" desc
-- all
select "id", "problem_id", "title", "file_path", "note_type", "created_at", "updated_at", "content", "word_count", "deleted_at" from "notes" order by "notes"."updated_at" desc
-- detail
select "id", "problem_id", "title", "file_path", "note_type", "created_at", "updated_at", "content", "word_count", "deleted_at" from "notes" where "notes"."id" = ?
-- amended path helper
select "file_path" from "notes" where "notes"."id" = ?
```

After the old classifiers' quote removal/whitespace normalization, the precise
new per-problem branch can compare equality with:

```text
select id, problem_id, title, file_path, note_type, created_at, updated_at, content, word_count, deleted_at from notes where notes.problem_id = ? order by notes.updated_at desc
```

Do not match any SELECT mentioning notes/problem_id, project the service's nine
keys in place of these ten, or let all-list/detail/path satisfy this branch.
Parent must authorize old-observer edits separately and preserve every original
branch/assertion/injection and immediate-after-native-all timing.

## Compared Native Matrix

The three old full reads are literal original SQL independent of the candidate;
the path comparison imports the unchanged frozen oldFindNoteFilePath oracle.
Each comparison checks full raw rows, errors, prepare/step trace and argument
count/reference. Full-row results check physical ten-key order and explicit
nine-key service-shaped mapping order, not just counts or selected values.

- Empty/absent, cached/empty content, two duplicate NULL-ID rows, empty IDs,
  standalone/orphan parents, tombstones0/negative/nonzero, empty file_path,
  arbitrary types including `__proto__`, `constructor`, `toString`, and ties.
  Tie order compares both queries on the same unchanged connection.
-36 bindings across all three parameterized operations: ordinary/missing/empty,
  quote/percent/underscore, whitespace/control, Chinese/emoji/NUL/lone surrogate,
  NULL/undefined, number/fraction/negative/NaN/Infinity, bigint/integer max/overflow,
  booleans/Symbol/plain or named object/Date/function, Buffer/Uint8Array/ArrayBuffer,
  empty/single/two/nested arrays and arrays containing NULL/undefined/object.
- NULL and undefined reach native get/all and return no match, not an early
  return or IS NULL. `['note']` acts as the native argument container; two-element
  arrays cause the unchanged too-many-values error. Empty arrays/plain objects
  cause too-few-values; nested arrays/object elements, booleans, Symbol, Date,
  function and ArrayBuffer cause TypeError. Overflow bigint causes RangeError.
  Error class/name/message and failure stage match for these runtime bindings.
- All three time columns simultaneously store0,-1,1.75, +/-out-of-Date-range,
  9223372036854775807n, nonnumeric TEXT and BLOB, under defaultSafeIntegers false
  and true. Native values and word_count are preserved, including bigint returns
  and discarded deleted_at. No Date decoder runs in the candidate.
- Injected prepare and step thrown-object identity; query_only, actual readonly
  file connection, explicit transaction/savepoint read visibility, outer rollback,
  closed connection and new independent handle. Schema/legacy ledger/full notes
  and total_changes remain unchanged after the main read/binding matrix.
- Missing table and originally referenced predicate/order columns retain native
  class/code and preparation stage. Damaged identifier wording is qualified,
  not falsely required identical. Path file_path missing is likewise compared.

Synthetic readonly databases are retained under the workspace tmp prefix after
closing their native handles. There is no user-data access, recursive deletion,
real storage/service import or real-app lifecycle change in this feasibility run.

## Deliberate Negative Controls / Qualifications

1. Ordinary schema timestamp decoding truncates1.75 to Date millisecond1. Under
   safeIntegers, ordinary selected integer timestamps throw TypeError. Candidate
   raw columns preserve1.75 and3n. Overriding only created_at/updated_at still
   throws while decoding deleted_at before any public mapper can discard it.
2. Projecting a second bound ID produces two native arguments, violating this
   original one-argument contract. More concretely, binding number123 to the
   stored TEXT ID returns old id `'123.0'` but the bound-ID projection returns
   number123. Selecting the stored ID avoids this affinity/representation change.
3. Dropping each of word_count/deleted_at/content/created_at from the synthetic
   table leaves the original detail SELECT-star successful. Its raw row lacks
   that key; the unchanged explicit mapper can yield undefined for a removed
   mapped key, or simply discard missing deleted_at. The new explicit ten-field
   query instead fails at native prepare with SqliteError/SQLITE_ERROR:
   `no such column: "word_count" - should this be a string literal in single-quotes?`
   (respective name for each removed column). Actual control
   `SELECT "absent_column" AS value FROM notes` also fails; this installed native
   driver does NOT fall back to a DQS string literal. This is observed behavior,
   not a claim about every SQLite build/configuration.

Thus equivalence is for the frozen030 physical schema and the enumerated raw
scalar/binding diagnostics, not arbitrary damaged schemas or future extensions.
Preserve startup/recovery validation. Those guards are not per-query validation
of already-open handles/test overrides. Reassess any future notes schema change.

## Still Required

Parent approval of the full slice, consumer/read-create types, UI action/key/type
policy, private NULL-after-lookup deletion boundary, amended path helper and exact
protected exceptions is independent of this proof. No mutation body was tested
or changed here. In particular, this run does not prove the service file fallback,
batch null-before-guard timing, actual files, IPC/preload forwarding, renderer
keyboard/actions/keys or existing draft/delete behavior.

Production/frozen-oracle focused suites, formal appended native cases, contained
real-app tests, both full type programs/lint, independent implementation review,
protected hashes/ASTs, parent-serialized DB/full/UI/build and normal integration
gates remain necessary. No release, installer or phase-completion claim.
