# A7k user-script resource reads candidate design

2026-12-08, Asia/Shanghai. Source-only authorship by `/root/a7i_design_check`.
This is an ignored planning draft, not an independent approval or implementation
authorization. Exact A7i acceptance, A7j implementation and exact A7j integration
acceptance precede A7k activation. The parent must obtain separate design/spec
review and reconcile the source hashes before activating this candidate.

## Boundary and verified source

Convert only the two SELECTs in
`electron/db/repositories/userScriptRuntimeRepository.ts:listUserScriptResources`
through a new `userScript/resource-reads.ts`. Correct this read result's nullable
ID declaration and retain the existing public kind/encoding names and binary
value type. Resource writes/deletion/replacement, GM values, host permissions,
update-state, schema/migrations/dependencies and runtime/bridge logic stay outside
the slice. No resource fetching, integrity-policy change or startup change.

Parent reports the examined A7i work commit as
`ff6d9cf50792b37708d6cbeda4cd83550b95c832`; no Git command was run to independently
fetch that identity. Current repository LF blob is
`183a1c58df6dd2a6d059d7da25eeb657dae4c7a5`. The resource list wrapper and all three
neighboring resource write functions match the saved A7h integration source
`d76f8a1a57248333c0201f61d02376784f62fee1`, whose saved normalized repository blob
is `584427372af6b247dbda2e9191aa60461bac5fbe`. A7j must leave these resource bodies
unchanged. Full wrapper/SQL text and file hashes are frozen in the companion
`a7k-resource-reads-source-audit.json`; recheck them against exact A7j integration.

## Original observable behavior

`listUserScriptResources(scriptId: string, kind?: UserScriptResourceKind)` tests
`kind` truthiness before calling `getDb`. Each selected branch acquires one handle,
prepares one statement and calls `all` once:

| Branch | Original SQL predicates/bindings | Exact ordering |
| --- | --- | --- |
| Truthy kind | `script_id = ? AND resource_kind = ?`; scriptId, kind | `declaration_order ASC, id ASC` |
| Falsy/omitted kind | `script_id = ?`; scriptId | `resource_kind ASC, declaration_order ASC, id ASC` |

There is no validation, trim, kind normalization, enabled/deleted parent lookup,
child-ID filter, clock, UUID, JSON operation, notification, transaction, cache,
second query or lifecycle management. Preparation and native all/binding errors
propagate; an empty result is an empty array. Raw caller arguments are bound as
provided. `undefined` is the ordinary omitted-kind input; empty/null kind probes
are explicitly diagnostic and retain the existing falsy branch without widening
the public signature. Truthy unsupported kind probes reach ordinary SQL equality.

The original SELECT-star result has thirteen keys in this order:

```text
id, script_id, resource_kind, resource_key, declaration_order, source_url,
content_blob, content_encoding, content_type, integrity,
fetched_at, created_at, updated_at
```

Keep every matching row, including NULL/empty child IDs and resources attached to
tombstoned parents. All fields are returned without application normalization.
`id` is nullable text with a table-level primary key. The table's kind and encoding
CHECKs constrain ordinary rows to `require | resource` and `binary | utf8`.
`fetched_at` is nullable; all three timestamp values remain native scalars at the
read boundary, normally numbers. No Date creation or conversion is permitted.

The compatibility claim is the accepted, frozen thirteen-column physical schema.
The old SELECT-star forwards externally added columns; an explicit projection
does not. Do not claim equivalence for arbitrary extended/reordered/damaged DDL,
and do not add introspection or SELECT-star fallback to support such layouts.
Diagnostic malformed cell values in the same non-STRICT table are a separate
test category, not a new public input/type contract.

## Proposed helpers and wrapper

```ts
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

Both helpers use `createDrizzleClient(db).select(resourceColumns)` and
`.from(userScriptResources)`, bare placeholders in equality predicates, the
exact branch-specific `.orderBy(asc(...))`, then eager `.prepare().all(...)`.
The first has one scriptId placeholder; the second has scriptId then kind.
Do not add `LIMIT`, parent joins, distinct, coalesce, casts or read caching.

The wrapper retains the conditional at its current level:

```ts
const rows = kind
  ? listUserScriptResourceRowsByKind(getDb(), scriptId, kind)
  : listUserScriptResourceRows(getDb(), scriptId)
return rows
```

This preserves branch selection before handle acquisition and removes the final
inaccurate result assertion. Helpers receive the existing handle and never import
`getDb`. The wrapper performs no additional mapping or copy. Drizzle internally
maps raw result arrays into objects; equivalence concerns ordered fields/values
and unmodified cell values, not identity with a separate native result array or
object from another query.

## One type owner, unchanged public names

Define both existing literal unions once in `resource-reads.ts`:

```ts
export type UserScriptResourceKind = 'require' | 'resource'
export type UserScriptResourceEncoding = 'binary' | 'utf8'

export type UserScriptResourceDatabaseRow = Omit<
  typeof userScriptResources.$inferSelect,
  | 'resource_kind'
  | 'content_blob'
  | 'content_encoding'
  | 'fetched_at'
  | 'created_at'
  | 'updated_at'
> & {
  resource_kind: UserScriptResourceKind
  content_blob: Uint8Array | null
  content_encoding: UserScriptResourceEncoding
  fetched_at: number | null
  created_at: number
  updated_at: number
}
```

The seven untouched fields, including nullable `id`, come directly from schema
inference. Six overrides retain the existing public unions, Uint8Array boundary
(which accepts native Buffer) and raw number times. Do not tighten the public
BLOB type to Buffer or duplicate all thirteen columns in a manual interface.

The original repository imports the helpers and the two union types for its
local signatures, and re-exports types from the helper:

```ts
export type {
  UserScriptResourceKind,
  UserScriptResourceEncoding,
  UserScriptResourceDatabaseRow as UserScriptResource,
} from './userScript/resource-reads'
```

Its old union definitions and manual `UserScriptResource` interface disappear.
No other repository statement uses that interface internally once the list
wrapper's return type uses an imported type alias or an explicit type import.
If retaining the existing public annotation `: UserScriptResource[]`, import
`type UserScriptResourceDatabaseRow as UserScriptResource` alongside the helpers;
a re-export alone does not introduce a local binding. The write-input interface
continues using the same named kind/encoding aliases and keeps every field and
parameter unchanged. There is no runtime value export for these types.

Dependency direction is wrapper -> resource-reads -> schema/client; the helper
never imports the wrapper, even for types. This needs no third type file, schema
enum alteration, duplicated union declaration, runtime assertion, new type cycle
or change to existing consumer import paths. Repository-wide symbol search found
no declaration merging of the old interface.

## Raw projection and installed-source justification

```ts
const resourceColumns = {
  ...getTableColumns(userScriptResources),
  resource_kind: sql<UserScriptResourceKind>`${userScriptResources.resource_kind}`,
  content_blob: sql<Uint8Array | null>`${userScriptResources.content_blob}`,
  content_encoding:
    sql<UserScriptResourceEncoding>`${userScriptResources.content_encoding}`,
  fetched_at: sql<number | null>`${userScriptResources.fetched_at}`,
  created_at: sql<number>`${userScriptResources.created_at}`,
  updated_at: sql<number>`${userScriptResources.updated_at}`,
}
```

Spreading schema columns establishes their thirteen-field order; overwriting
existing property names keeps that order. The kind/encoding SQL generics retain
their existing nominal union contract based on table CHECKs, without converting
or checking returned data. They add no bound values. Do not use them to hide
nullable `id`; that column remains schema-derived.

Installed Drizzle 0.45.4 facts checked directly:

- `sqlite-core/columns/blob.js:69` returns Buffer unchanged but calls
  `Buffer.from(value)` for any other nonnull value. Selecting this column without
  the SQL override would turn diagnostic TEXT content into bytes or throw on
  a native numeric scalar before the existing consumer sees it.
- SQL expressions start with the no-op decoder (`sql/sql.js:52,255`). In
  `utils.js:7`, result mapping preserves null directly and otherwise calls the
  selected expression's decoder. The raw BLOB projection preserves a driver's
  Buffer reference and other returned scalar values; there is no copy, string
  conversion, JSON decoding or Buffer construction in the helper.
- Timestamp columns otherwise call the Date decoder in
  `sqlite-core/columns/integer.js:65`. All three need raw SQL overrides even if a
  particular caller ignores two of them. Text and plain integer columns use the
  identity decoder inherited from `column.js`, so other native scalars survive.
- `utils.js:54` orders fields with `Object.entries`.
  `sqlite-core/query-builders/select.js:610` passes that field list to preparation.
  `better-sqlite3/session.js:22` prepares on the supplied native handle; its
  `.all()` calls `stmt.raw().all(...params)` then maps the selected cells.
- Bare comparison placeholders bypass column encoding; `fillPlaceholders`
  returns the original value. `.orderBy(asc(...))` adds SQL ordering, with no
  JavaScript sort or new bindings. Existing `userScript/value-reads.ts` and
  `userScript/lists.ts` demonstrate the ordinary prepared SELECT pattern.

This is a finite two-query conversion using established public builders. The
one concrete decoder mismatch has a bounded public SQL-expression solution.
No broad feasibility, cost, SQL-rewrite or benchmark project is proposed.

## Actual callers and runtime boundaries

The sole product reader is `UserScriptRuntime`: the dependency type derives from
`typeof listUserScriptResources`, and refresh calls it without kind. It stores
`UserScriptResource[]` and never uses a child resource ID. Nullable output therefore
needs no runtime policy or product consumer edit. Resource fetching/installer
code depends on `UserScriptResourceWriteInput`; its signature is unchanged by
moving/re-exporting the union aliases.

During refresh, resources and values are loaded in separate per-script try/catch
blocks. A resource-list error is logged as `userscript.runtime-resources-load-failed`
with scriptId/error message; the resource cache for that script becomes empty.
Values hydration and siblings continue. Refresh advances generation itself and
notifies its generation listeners in finally. A resource read alone has no data
notification or generation side effect. Do not reuse the setter's generation
contract for refresh.

`materializeResources` filters cached require/resource arrays while preserving
their order, matches declaration counts, then checks key/order/source URL,
canonical integrity and `fetched_at !== null`. Require content must be truthy,
utf8-encoded and pass fatal TextDecoder; decoding failure returns null and
`buildScriptSnapshot` suppresses the script with its existing warning. A zero
length Buffer is truthy and must not be replaced with a length-based test.
Resource content must be truthy and is converted to base64 through the current
`Buffer.from` call. Empty/null child ID is never a materialization criterion.

Do not generalize the require decoder's catch to every diagnostic cell: a truthy
numeric resource content scalar reaches the existing uncaught resource
`Buffer.from` call during snapshot construction, whereas a native TEXT resource
value can be base64-encoded there. The query helper must preserve the raw value
and the stage of existing consumer behavior, not eagerly coerce it or add catches.
Normal input paths still produce bytes; malformed storage probes are diagnostic.

Direct test readers are the repository round-trip test and existing registered
IPC/create/update/legacy-claim caller suites. They inspect fields, content and
row counts. The update caller suite asserts string IDs for freshly inserted
resources; retaining that valid case does not require pretending every stored
ID is nonnull. Full production/test type checks will verify the nullable alias.
Existing bridge, resource cache and installer assertions remain unchanged.

## Finite permanent validation after activation

1. Freeze the full old list wrapper, both original SQL strings and relevant public
   type text independently of the candidate helper. Record exact integrated
   provenance; use the saved A7h/working-source hashes only after reconciliation
   with A7j. The oracle must not import the new helper, its projection or schema
   type to generate its expected SQL/rows.
2. Focused comparisons: thirteen keys/order, exact 2/1 bindings, original strings,
   both sort clauses, ordinary and diagnostic kind truthiness, single getDb/
   prepare/all sequence, empty/multiple results, throwing acquisition/prepare/all,
   and absence of clock/UUID/event/transaction/lifecycle work. Use a recording
   native adapter with `.raw()` support, not only a chain-builder mock. Assert raw
   BLOB cell identity with a supplied Buffer, native scalar values and all three
   times. `.raw()` is the installed adapter's additional row-mode step, not an
   original wrapper call; do not invent an old-wrapper `.raw()` error trace.
   Do not assert native result-array identity across the adapter mapping.
3. Actual Electron/native comparisons on frozen synthetic thirteen-column schema:
   NULL/empty/string child IDs, tombstoned parent, sibling script isolation,
   both kinds and intentionally shuffled insert/declaration order, null/empty/
   arbitrary-byte BLOBs, unchanged optional metadata, normal and finite raw time
   cases, and a few same-layout TEXT/numeric BLOB cells proving no eager decoder.
   Check readonly/query_only reads, transaction visibility before/after rollback,
   native binding failures, closed handle and close/reopen. No mutation/event
   should originate from reading. Keep every handle closed and fixtures retained.
4. Exact sort SQL includes the ID tie-breaker even though accepted uniqueness on
   `(script_id, resource_kind, declaration_order)` prevents same-kind order ties.
   Any relaxed-uniqueness tie fixture must be explicitly diagnostic; it is not
   necessary to invent another supported schema to assert the ORDER BY contract.
5. Actual runtime + actual repository with a synthetic service: materializable
   NULL/empty-ID rows; multiple requires in declaration order; exact byte/base64
   resource output; raw fetched_at zero; resource-load failure after a previous
   successful refresh with sibling/value survival and existing generation/finally
   behavior; missing/unfetched resource and invalid require UTF-8 suppression.
   Include one malformed content distinction that rejects eager stock-BLOB
   decoding (for example TEXT in a require slot stays a later decode failure,
   rather than becoming executable bytes). Preserve existing snapshot exception
   behavior for resource diagnostics if exercised; do not repair the runtime.
6. A small set of causal counterexamples rejects stock BLOB/Date decoding,
   dropped/reordered columns, changed filter/order, kind normalization, child-ID
   or parent filtering, and missing-row short circuits. These are bounded tests,
   not a separate feasibility or exhaustive mutation project.
7. Register focused DB suite plus exact Electron-native suite/exclusion, and let
   the ordinary all-suite discover the runtime test. Update four README files.
   Separate independent whole-slice review; complete production/test types and
   full lint; relevant existing repository/runtime/bridge/resource/installer/IPC
   suites; serialized actual native/all/UI/build; normal hooks/immediate push;
   exact feature CI, tested squash tree and exact PR8 integration CI. No release.

## Ownership and handoff

After separate design/spec approval and exact A7j integration, a core implementer
can own `resource-reads.ts`, minimal wrapper/type re-export, old oracle and focused
test. A second implementer can own new native and actual-runtime tests. Parent
owns runner/exclusion, four READMEs, spec/task records, Git and serialized full
gates; an independent checker reviews the whole slice. Keep maximum three active
agents and no recursive delegation. Expected product/test/integration scope is
twelve files, excluding the usual Trellis records; no extra shared type module.

Suggested new test paths:

```text
tests/db/user-script-resource-reads-oracle.ts
tests/db/user-script-resource-reads.test.ts
tests/db/user-script-resource-reads-native.test.ts
tests/scripts/user-script-resource-runtime.test.ts
```

Unresolved design questions: none identified from inspected sources. Separate
review must evaluate the proposed type relocation and raw projection; compilation
and runtime equivalence remain future tests, not claimed results. A7j reconciliation
and all activation/delivery gates remain pending. Phase 3 and draft PR8 stay open.

## Frozen source hashes

SHA-256 of original bytes unless explicitly described otherwise:

| Input | Hash |
| --- | --- |
| Current runtime repository | `d790158320715869ef20409b7ef41e0adfea90c1f697004ae74c87db89c27cb6` |
| List wrapper, LF/no final newline | `cbf6b6b277af113b46b97fd6e164b22b3227deb9353f715cefdd7cd6f1112b41` |
| Truthy-kind original SQL content | `94774c12ece80a7828a6b8db090059c05efae23700784e393e84a17bf35fc354` |
| Falsy-kind original SQL content | `1f308011a20c2119b4f60c289a366550f050564f709f49284c856373edc56046` |
| Drizzle schema | `b7d8bd0cff2ed9409f29685ee25ccd18c8e5808a867f8465c056caef7849165e` |
| Frozen baseline SQL | `b92f46f0e3cf2258b73dd4c1845c4646640b2f7d98309ef96d681bbf2bc20216` |
| Drizzle client | `c304616c212b22c24609812999ce836c0b3e9bf43e972247723fb00c0e3a301e` |
| UserScriptRuntime | `c9509c792e942d090e243e4b45040b7075fb5bc075eb789b32efb6fbeb33702c` |
| UserScriptResourceCache | `0160f45203a0c62a8b5c73180f16560924bde263d39ad7a1329c1d7cb5d6675b` |

The audit includes 22 product/test/integration files, 12 installed Drizzle files,
the parent notes, frozen resource bodies and both SQL strings. No product code,
tracked document, tests or dependencies were changed; no Git, lint, type-check,
test, native DB or UI process was run for this draft.
