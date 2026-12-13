# Drizzle User-Script Resource Reads

## 1. Scope / Trigger

Activated on 2026-12-08 after independent DESIGN_GO / DRAFT_SPEC_GO,
exact A7j PR63 integration CI48048458121 and source reconciliation. Convert the two SELECTs inside
`listUserScriptResources` through `userScript/resource-reads.ts` on the existing
handle. Correct its nullable read type; preserve existing public names/imports.
Keep resource writes/deletes/replacement, other child operations, runtime/bridge,
resource preparation, schema, migrations and dependencies outside this slice.

## 2. Signatures

```ts
listUserScriptResources(scriptId: string, kind?: UserScriptResourceKind): UserScriptResource[]

listUserScriptResourceRows(
  db: Database.Database,
  scriptId: string,
): UserScriptResourceDatabaseRow[]

listUserScriptResourceRowsByKind(
  db: Database.Database,
  scriptId: string,
  kind: UserScriptResourceKind,
): UserScriptResourceDatabaseRow[]
```

`resource-reads.ts` is the single owner of the existing named unions
`UserScriptResourceKind = 'require' | 'resource'` and
`UserScriptResourceEncoding = 'binary' | 'utf8'`. Derive the row from
`typeof userScriptResources.$inferSelect`, replacing only kind, encoding, BLOB
and the three timestamp fields with the existing union aliases, `Uint8Array |
null`, nullable fetched_at number and nonnull created_at/updated_at numbers.
Schema-inferred `id: string | null` remains unmodified.

The wrapper imports needed local types and re-exports the two unions plus
`UserScriptResourceDatabaseRow as UserScriptResource` from its original module
path. A re-export alone is not a local binding: import the row under
`UserScriptResource` if preserving that wrapper return annotation. Remove the old
manual thirteen-field interface and original duplicate union definitions.
The helper has no import from the wrapper; no type cycle or extra type module.
Write-input fields/unions retain their signatures and meanings.

## 3. Contracts

- Preserve the wrapper's kind truthiness branch before getDb. Truthy kind uses
  one handle/prepare/all with raw scriptId then kind bindings; falsy/omitted kind
  uses one handle/prepare/all and only raw scriptId. No validation/normalization,
  parent/ID predicate, lifecycle work, clock, UUID, event, transaction or cache.
- Kind-filtered branch predicates are `script_id = ? AND resource_kind = ?`, ordered
  by declaration_order ASC then id ASC. No-kind branch predicate is script_id
  equality, ordered by resource_kind ASC, declaration_order ASC, id ASC.
  Use bare placeholders and ordinary public SELECT/order/prepare/all builders.
- Project all thirteen fields in frozen schema order: id, script_id,
  resource_kind, resource_key, declaration_order, source_url, content_blob,
  content_encoding, content_type, integrity, fetched_at, created_at, updated_at.
  Preserve NULL/empty child IDs, tombstoned parents, optional metadata and native
  cell values. No filtering or renaming of keys, JS sorting or wrapper mapping.
- Spread getTableColumns and replace six existing keys with plain `sql<T>` column
  expressions: kind and encoding retain nominal union types; BLOB uses
  `sql<Uint8Array | null>`; fetched_at uses `sql<number | null>`; created_at and
  updated_at use `sql<number>`. These expressions have no runtime transformation
  and add no parameters. Do not use the stock buffer or Date decoder here.
- Native Buffer cells remain the same object through helper result mapping;
  diagnostic TEXT/numeric/BLOB scalars and raw times remain unchanged. Public
  types describe normal contract data, not every diagnostic storage value.
  Drizzle maps raw rows internally; do not promise native array/object identity
  across different queries. Do not add another wrapper copy/conversion.
- Propagate getDb/prepare/all/binding failures at their existing boundary;
  return [] for no rows. The same connection and transaction snapshot govern
  reads, including readonly/query_only and reopen. Reads emit no data topics.
  The adapter's `.raw()` is an added internal row-mode step; let its errors
  propagate without claiming an original-wrapper `.raw()` call or error trace.
- Runtime refresh keeps its per-script resource error log/empty-array behavior,
  independent values hydration and sibling survival, generation advance and
  finally listeners. Materialization ignores child ID and retains declaration
  count/order/key/URL/integrity/fetched_at checks, require utf8/fatal decode,
  resource base64 and existing failure stages. A zero-length Buffer is truthy.
  No new catches or eager coercion of malformed content.
- Equivalence covers the frozen accepted thirteen-column schema. Explicit
  projection does not forward externally added columns like old SELECT-star.
  Do not widen the claim to arbitrary DDL or add schema introspection/fallback.

## 4. Validation & Error Matrix

| Condition | Required outcome |
| --- | --- |
| Kind omitted/undefined | One scriptId binding; kind/order/id sorting |
| Kind require/resource | Two original bindings; declaration-order/id sorting |
| Diagnostic empty/null kind | Existing falsy branch; no new validation |
| Diagnostic unsupported truthy kind | Ordinary raw equality/binding behavior |
| No matches | Empty array; still performs original query |
| NULL/empty child ID or tombstoned parent | Matching resource retained |
| Null/empty/arbitrary-byte BLOB | Original null/bytes retained; no copy/coercion |
| Diagnostic TEXT/numeric content or raw time | Native value survives query mapping |
| getDb/prepare/all/binding failure | Error propagates; no later read/event |
| readonly/query_only or existing transaction | Same read behavior/snapshot; no write |
| Closed handle/reopen | Original native failure/new current handle semantics |
| Per-script resource load error on refresh | Log and empty resources; values/siblings continue |
| Missing/unfetched resource, invalid require UTF-8 | Existing snapshot suppression/warning |
| Diagnostic truthy numeric resource content | Retain later Buffer.from exception stage; no query-stage conversion |

## 5. Good / Base / Bad Cases

Good: a NULL-ID require with fetched_at zero and valid utf8 bytes loads, preserves
declaration order and materializes normally. An empty Buffer stays an empty
Buffer and keeps its existing truthiness behavior.

Base: no-kind lists require/resource groups with original ordering; explicit kind
lists only that kind. Native errors and normal empty results remain distinct.

Bad: select the stock BLOB/timestamp columns, trim or normalize kind/scriptId,
filter parent tombstones or child IDs, sort in JavaScript, turn a query failure
into [], or fix malformed runtime content behavior during this read migration.

## 6. Tests Required / Ownership

Freeze the original full wrapper, two SQL strings and public type source using
exact integrated provenance. The old oracle imports no candidate helper/projection
or schema-derived expected rows. Current source and original wrapper/SQL hashes
are recorded in `a7k-resource-reads-design.md` and its companion source audit.
Reconcile with exact A7j integration before freezing permanent test provenance.

Focused tests require thirteen keys/order, 1/2 bindings, both sort clauses,
branch-before-getDb, error/order/lifecycle/no-event behavior, kind truthiness,
raw Buffer cell identity/scalars and all three raw timestamps. Use the real
installed builder with a recording native adapter that supports `.raw()`.

Actual Electron tests use frozen synthetic schema and independent SQL to compare
NULL/empty IDs, tombstones, sibling isolation, both kinds/declaration order,
optional metadata, BLOB bytes/empty/null, finite malformed same-layout storage,
readonly/query_only, transaction visibility/rollback and close/reopen. Keep
fixtures and close all handles. ID tie-breaker remains in generated SQL; accepted
unique(script_id,kind,order) prevents same-kind ties. Label any relaxed-uniqueness
tie fixture diagnostic instead of inventing a supported schema variant.

Actual runtime/repository tests cover NULL/empty-ID materialization, require code
order and byte/base64 output, fetched_at zero, per-script query failure with prior
cache clearing/value/sibling survival, generation/finally behavior and missing/
unfetched/invalid-require suppression. Include one finite malformed-content case
that rejects early stock-BLOB coercion without changing runtime logic. Existing
resource, bridge, installer and IPC assertions stay intact.

Add small causal counterexamples for stock decoders, field/order/filter changes,
kind normalization and parent/ID filtering. Ordinary public builders require no
broad feasibility/cost project absent a new concrete incompatibility.

Core implementer owns helper/wrapper/type exports/oracle/focused test; second
implementer owns native/runtime tests. Parent owns focused/native registration,
exact native Vitest exclusion, four READMEs, specs/task records/Git and serialized
native/all/UI/build. Separate independent whole-slice review, full production/test
types, full lint, related regressions, normal hooks/immediate push, exact feature
CI/tested squash tree/exact PR8 integration CI remain required after activation.
Maximum three agents; no recursion. Protected D workspace and release artifacts
stay unchanged; Phase 3 and draft PR8 remain open.

## 7. Wrong Versus Correct

Wrong: use `.select()` with stock resource columns and assert the result as the
old nonnull-ID interface; feed malformed content through Buffer.from before the
runtime; define a second copy of each union; import wrapper types back into the
helper; or move kind selection after database acquisition.

Correct: keep the original ternary and 2/1 raw binding/order contracts, project
thirteen schema-ordered fields with raw BLOB/time expressions, derive nullable
identity from schema, re-export one canonical set of existing public types, and
leave the runtime's own materialization/error behavior unchanged.

## Local acceptance (2026-12-08)

Independent FINAL_GO, both complete type programs/full lint/UTC329,
focused37/runtime15/native9 with12closed,
all279files4964tests/UI23/build pass.
1267sources/12reviewed and original D62 remain stable. The task ledger
preserves first diagnostics and exact hook/remote acceptance.

Final acceptance: work3fd7510, PR64, featureCI48242160910,
squashacdbdbe, testedtreef02eaa13 and exact PR8CI48248189558 all pass. Phase3 stays open.
