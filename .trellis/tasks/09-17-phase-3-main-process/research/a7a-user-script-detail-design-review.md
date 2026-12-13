# Independent Design Review: A7a User-Script Point Reads

- Date: 2026-12-04 (Asia/Shanghai).
- Active task: `.trellis/tasks/09-17-phase-3-main-process`.
- Workspace: `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`.
- Research: [A7 repository inventory](./a7-user-script-queries.md).
- Proposed contract: [Drizzle User-Script Point Reads](../../../spec/project/drizzle-user-script-detail.md).
- Initial source baseline supplied by parent: A6g work36efdfb. During review,
  parent switched to `codex/drizzle-user-script-detail` at squash
  `bd64aa4a36cdfbf0d875575230c6be9ba7686d8d`, reporting the identical tested
  product tree. Parent owns integration verification and product activation.

## Decision

**Recommend design GO for the complete point-read group:** `getScriptById`, both
namespace branches of `getScriptByIdentity`, and the delegating
`getLegacyScriptByIdentityName`. This is three SELECT statements plus one wrapper.
There is no unresolved product decision requiring another user question.

Implementation starts only after the parent's exact A6g integration gate passes,
as already specified in the plan. Permanent differential and actual native tests
can prove this straightforward public Drizzle SELECT implementation; another
temporary service/prototype is unnecessary. This design review does not claim
that A7a implementation, compilation, tests, or merge acceptance have occurred.

The proposed PRD/design/plan and executable spec align with the research. The
parent incorporated all four small clarifications below into the owned contract;
the reviewer checked those updates. They do not expand the slice or require a
new design round.

## Independently Verified Source Boundaries

Paths below are relative to `algo-electron/`.

1. `userScript/queries.ts` performs one current-handle acquisition and one
   prepare/get per point lookup. ID lookup binds `[id]`; exact-null namespace
   binds `[identityName]`; the other identity branch binds
   `[namespace, identityName]`. Every query keeps `deleted_at IS NULL`, with no
   LIMIT or ORDER BY. The legacy wrapper delegates directly with null namespace.
   Diagnostic undefined namespace must continue down the equality branch.

2. `schema.ts:538` defines a nullable TEXT primary-key ID, three timestamp_ms
   fields and27 columns. Its two active partial unique indexes distinguish
   non-null namespaces from legacy NULL namespace. They establish active
   identity uniqueness, not a non-null ID. A null-ID identity match is a found
   row, not absence. Canonical/legacy same-name coexistence and empty namespace
   semantics remain unchanged.

3. `rowMapper.ts` extracts enabled/auto_update_enabled/noframes, spreads all
   remaining properties, then appends those three flags with strict `=== 1`.
   It does not parse JSON or normalize scalar fields. This must remain the same
   body, including property order and strict1n-versus1 behavior.

4. Source searches find identity/legacy APIs only in their definitions, facade,
   documentation and tests. Live by-ID consumers are code view, managed editor,
   deletion and `UserScriptUpdateService`. Retaining the by-ID string contract
   avoids changing those public/service boundaries. No shared wire schema,
   preload, IPC registration or renderer change is needed for A7a.

5. Installed Drizzle0.45.4 `better-sqlite3/session.js` uses prepared
   `stmt.raw().get(...params)` and maps fields after native materialization.
   Bare Placeholder values in `sql/sql.js` preserve explicit undefined and raw
   values; a missing placeholder property is different. Use named dictionaries
   with every expected key present, including diagnostic undefined, and retain
   native one/two-argument order. Do not project a second ID placeholder or patch
   generated SQL/private builder state.

6. `createDrizzleClient` only wraps the supplied handle. It introduces no
   connection, import-time initialization, clock or cache. Public
   `getTableColumns(userScripts)` with raw overrides for all three timestamps
   supplies the required projection while leaving integers undecoded as flags.

## Exact Type and Mapper Boundary

Keep the existing string-ID `UserScript`, `UserScriptRow`, write/update types,
and list return contracts. Introduce the new query raw row from
`typeof userScripts.$inferSelect`, overriding only created_at/updated_at to
number and deleted_at to number|null. Keep its nullable ID inferred. Raw types
describe supported storage while diagnostic values pass through unchanged.

A separate internal `UserScriptRead = Omit<UserScript, 'id'> &
{ id: string | null }` and analogous nullable mapper input avoid another
handwritten27-field declaration. Reexport the read result through the repository
facade. String-row and nullable-row mapper overloads retain one unchanged body;
neither the mapper nor query performs a new runtime parse.

For by-ID results, first handle absence, then capture `storedId = row.id`, reject
only `storedId === null`, and map `{ ...row, id: storedId }`. Recommended precise
error text is `User script detail equality query returned a null id`. Empty IDs
remain legal internally; preserve the database-returned text rather than the
caller argument, including native Unicode encoding differences. This is an
equality invariant, not ID validation. Identity lookups do not use this guard.

**Overload inference clarification:** both still-native lists currently use
`rows.map(normalizeUserScriptRow)`. A nullable overload can affect generic map
return inference. The compiler gate should check this explicitly. If required,
allow the type-only form `rows.map<UserScript>(normalizeUserScriptRow)`, now
explicit in the governing spec. Do not resolve a
compiler error by widening the list API, casting results, reversing overload
priority so direct string calls widen, or changing either list query. No
compiler failure is asserted by this source-only review.

## Projection and Diagnostic Qualifications

The raw27 order is:

```text
id, name, description, version, match_urls_json, code, enabled,
created_at, updated_at, file_path, site_ids_json, deleted_at,
namespace, identity_name, auto_update_enabled,
include_rules_json, exclude_rules_json, exclude_match_rules_json,
grant_json, connect_json, noframes, run_at, update_url, download_url,
last_install_url, antifeature_json, icon_url
```

The mapped order removes the three flag positions and appends enabled,
auto_update_enabled, noframes. Object-spread timestamp overrides must retain
existing key positions. Tests should compare all raw/mapped values, own keys
and descriptors, not only a subset of convenient fields.

The compatibility promise is frozen030. Unlike the site DTO mapper, this mapper
forwards arbitrary extra raw properties. Externally added, missing, renamed or
reordered columns can therefore change output shape/order or prepare errors
under explicit projection. Disclose that boundary; do not strip old-oracle
properties or claim arbitrary-DDL equivalence.

Two wording/test clarifications:

- These timestamps are **retained** in the mapped user-script result, not
  discarded. Raw projection prevents Date decoding of the returned values.
- All point predicates require deleted_at IS NULL. Native non-null deleted_at
  diagnostics prove exclusion, not returned-value preservation. Native active
  rows expose null deleted_at and diagnostic created_at/updated_at. If a test
  needs to demonstrate bypass of the third decoder on non-null values, use a
  clearly labeled controlled materialization seam; do not weaken the tombstone
  predicate or present an unreachable row as actual-query evidence.

## Deferred Scope Is Coherent

Keep both lists, all main mutations, runtime child repositories and shared IPC
DTOs outside A7a. Their existing inaccurate list-ID types remain a documented
transitional limitation, not a claim of complete domain nullability closure.

The research correctly identifies why A7b needs a single consumer design:
`userScriptMainWorldRuntime.ts:150` validates the ID before its per-script try,
so a null row can reject the whole catalog; it does not already degrade to a
per-row skip. Import selection retains canonical first-match precedence, then
legacy fallback. Filtering null rows before matching can alter create/update or
claim decisions. Auto-update results and runtime authority also carry string
IDs. No skip, fallback, file cleanup or nullable-result policy for those paths
is approved by this A7a review. Later dynamic writes and UPDATE OR IGNORE
construction are separate concerns and do not block point reads.

## Finite Acceptance Matrix

- Freeze the original three SELECTs, wrapper and mapper independently with Git
  provenance. Keep existing test bodies and oracles. No source-text matching
  test, broad exemption, new SQL budget or duplicate temporary service is needed.
- Cover null/empty/local/case-sensitive namespaces, stable identity versus
  editable display name, missing/tombstoned rows, canonical and legacy same-name
  coexistence, nullable IDs in both identity branches, repeated null IDs under
  distinct legal identities, stored empty/literal IDs and Unicode encoding.
  Frozen indexes make active identity matches unique; do not invent a supported
  duplicate-active-identity tie matrix requiring removed indexes.
- Observe exact bind count/order/reference, one acquire/prepare/get, provider/
  prepare/get sentinel identity, and diagnostic native bindings without changing
  input contracts. Prove the by-ID impossible-null invariant separately from
  actual native equality behavior.
- Compare raw27/mapped27 values/order/descriptors, unparsed JSON, nullable
  metadata, strict booleans and raw time diagnostics. Negative controls should
  detect Date/Boolean conversion, extra ID binding, input-ID substitution,
  namespace conflation and null identity suppression.
- Cover readonly/query_only, transaction/savepoint visibility, closed and
  reinitialized handles, no writes/clocks/events, and the disclosed projection
  qualification. These pure reads do not need unrelated trigger/COMMIT matrices.
- Run permanent tests in the installed Electron/better-sqlite3 runtime using
  fresh synthetic frozen030 fixtures. Run both full TypeScript programs, lint,
  existing identity/runtime repository and relevant code/editor/delete/update
  caller tests, plus normal project full/build/CI gates. Keep native execution
  serialized under parent ownership.
- Register the new focused/native entries precisely. The targeted DB list
  currently omits `userScriptIdentityRepository.test.ts` and
  `userScriptIdentityMigration.test.ts`, though full Vitest discovers them;
  add those existing suites without modifying their assertions.

## Findings (fixed)

No product or test changes. The researcher incorporated the broader rest/spread
DDL qualification. The parent incorporated and the reviewer checked the four
spec clarifications: bounded type-only list map, retained timestamps, actual
deleted_at filtering versus controlled seam, and precise by-ID invariant text.

## Findings (not fixed)

No design blocker. The implementation and exact compiler/native/caller evidence
remain future work. A6g integration confirmation is parent-owned and remains
the recorded start condition, not a new user approval requirement.

## Verification

- Source/design review: complete; bounded design GO.
- Lint: not run; no A7a implementation was reviewed.
- TypeCheck: not run; overload inference is an explicit implementation check.
- Tests/native/UI: not run; no A7a runtime acceptance is claimed.
- No product edits, Git mutations, new delegation or user-profile access.
