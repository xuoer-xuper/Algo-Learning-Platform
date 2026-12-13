# Drizzle User-Script Point Reads

## Scope / trigger

A7a follows the integrated site domain and migrates three user-script point
SELECTs together: ID lookup and both namespace branches of identity lookup. The
legacy-name API delegates to the NULL-namespace branch. Independent design review
supports implementation and A6g's exact merged-head integration CI passed on
2026-12-04. This contract is implementation GO, not runtime acceptance. The maintainer's standing
authorization covers normal implementation, verification and reviewed merge.

The two ordered lists and the32-statement domain inventory's remaining statements
stay in later slices. Lists reach execution, import, updates, file cleanup and
renderer actions; their nullable-ID corrections need a complete design. A7a
changes no shared IPC DTO, input schema, runtime behavior, schema/history,
mutation, file storage or connection ownership.

## Signatures

```ts
getScriptById(id: string): UserScript | null
getScriptByIdentity(namespace: string | null, identityName: string): UserScriptRead | null
getLegacyScriptByIdentityName(identityName: string): UserScriptRead | null
```

New explicit-handle helpers return schema-derived raw rows with nullable IDs,
overriding only created_at/updated_at/deleted_at with raw scalar type annotations.
`UserScriptRead = Omit<UserScript, 'id'> & { id: string | null }` retains the
current domain shape. A matching nullable mapper input and string/read overloads
preserve current string fixtures and write inputs. Do not handwrite another
27-field row or widen still-unmigrated lists under this slice. If overload
selection requires it, `rows.map<UserScript>(normalizeUserScriptRow)` is the
only permitted type-only list adjustment; list SQL and runtime behavior stay.

## Contracts

Use the existing handle through the public Drizzle client per call. Project all
27 frozen030 columns in schema/physical order, with raw SQL overrides for all
three timestamps. The mapper's unchanged destructure/rest body removes numeric
enabled/auto_update_enabled/noframes, spreads every other property in order, then
appends those three strict `=== 1` booleans in that order. Keep JSON unparsed.

| Lookup | Predicate | Native get arguments |
| --- | --- | --- |
| ID | id equality AND deleted_at IS NULL | `[id]` |
| Identity, namespace exactly null | namespace IS NULL AND identity_name equality AND deleted_at IS NULL | `[identityName]` |
| Identity, otherwise | namespace equality AND identity_name equality AND deleted_at IS NULL | `[namespace, identityName]` |
| Legacy name | Direct delegation to identity null branch | `[identityName]` |

One current-handle acquisition, prepare and get; no LIMIT, ORDER BY, extra ID
binding, valid-ID predicate, cache, clock, write, transaction or event. Keep exact
JS `namespace === null` branch selection: diagnostic undefined uses equality.
Bare placeholders preserve native binding/encoder behavior. Use public APIs,
not private configuration or generated-SQL rewriting.

By-ID equality cannot return a stored NULL ID. After checking row absence,
capture its stored ID and throw
`User script detail equality query returned a null id` only if it is null;
pass the narrowed stored value into the unchanged mapper. Do not substitute
the caller's ID (native text encoding can differ), use truthiness, or assert the
schema's ID non-null. Identity uniqueness does not prove ID non-null; return
the complete nullable row from either identity branch.

The active partial unique indexes distinguish null/empty/local namespaces and
prove one active identity within each branch. There is no supported tie requiring
a new order or limit. Tombstone duplicates remain filtered. Preserve physical
connection/index behavior rather than repairing diagnostic data.

## Validation and error matrix

| Condition | Expected result / error |
| --- | --- |
| Missing or deleted match | null, without mapping or extra work |
| Empty string ID or namespace | Exact native equality behavior, no normalization |
| Identity matches a NULL ID | Mapped row with id null |
| Impossible by-ID NULL seam | Invariant error after get, before mapper |
| Native provider/prepare/get error | Exact original error and failure stage |
| Safe integer flags1n | Strict booleans remain false |
| Raw timestamp/JSON diagnostic | Original scalar value; no Date/JSON decoder |
| Altered DDL | Outside frozen030 shape guarantee; disclose projection differences |

The original mapper forwards externally added columns through rest/spread.
Explicit projection can change extra-column shape/order and missing-column
errors on modified DDL. Frozen03027-column compatibility is the promise; do not
claim arbitrary-schema equivalence or add row stripping to the old oracle.

## Good / base / bad cases

- Base: active ordinary script detail retains all27 values and mapped key order;
  normal code/editor/update callers keep string-ID contracts.
- Good boundary: NULL-ID canonical and legacy records remain found by identity,
  while a literal empty ID still works by ID; namespace null and empty differ.
- Bad: dropping NULL identity rows, replacing stored ID with the JS input,
  decoding returned times, parsing JSON, or adding `LIMIT 1` alters the contract.

## Tests required

Freeze original three SQL statements, wrapper and mapper independently with Git
provenance. Compare raw27/mapped27 values, own keys/descriptors and error ordering.
Cover nullable/empty/literal IDs, namespace null/empty/local/case distinctions,
stable identity versus renamed display, tombstones and original indexed lookup.
Use native diagnostic bindings without claiming them as valid public inputs.

Observe exact one/two argument order, one acquire/prepare/get, native sentinels,
readonly/query_only, transaction/savepoint visibility, close/reinitialize, absent
writes/events/clocks, and raw number/TEXT/BLOB/int64 time/strict-flag decoding.
All three timestamp fields remain in the mapped DTO. Non-null deleted_at values
are filtered by every real query, so native diagnostics prove exclusion and null
output. A controlled materialization seam can separately prove that the third
timestamp projection bypasses its decoder; do not claim a reachable active row
has a non-null deleted_at diagnostic.
Test the impossible by-ID invariant through a controlled seam separately.
Negative controls detect Date conversion, Boolean coercion, extra ID binding,
caller-ID substitution, lost namespace distinction and NULL identity filtering.

Permanent focused and actual Electron native tests can prove the implemented
public SELECT pattern; another duplicate throwaway service is unnecessary.
Run existing identity/runtime repository and relevant IPC/scripts callers, both
full TypeScript programs, lint, test:all and build:check, then normal hooks,
feature CI, tested squash tree equality and exact integration CI. Register the
new DB/native entries and the existing identity repository/migration tests in
the focused DB runner; preserve old assertions and precise native exclusions.

## Wrong vs correct

```ts
// Wrong: identity uniqueness says nothing about its stored ID.
return row && row.id ? normalizeUserScriptRow(row) : null

// Correct: identity lookup keeps the matched nullable read row.
return row ? normalizeUserScriptRow(row) : null
```

The ID lookup's stored-ID invariant is specific to its equality predicate; do
not copy it to identity/list queries. No new environment keys or API routes.
