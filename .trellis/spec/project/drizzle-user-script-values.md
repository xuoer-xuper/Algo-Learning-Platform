# Drizzle User-Script Value Reads

## Scope and activation

Activated on 2026-12-08 after independent DESIGN_GO and exact A7g
integration acceptance: PR60, squash 30fdbaa, CI 47988710581. This slice migrates only the two
SELECTs in getUserScriptValue and listUserScriptValues. Keep value writes,
resources, permissions, update state, runtime behavior, schema and history out
of scope. Existing source ownership and connection lifetime stay unchanged.

## Query and type contract

Use a dedicated explicit-handle userScript/value-reads.ts module and the public
createDrizzleClient/select/from/where/orderBy/prepare/get/all APIs. Project the
six frozen columns in physical order: id, script_id, value_key, value_json,
created_at, updated_at. Derive the row from userScriptValues.$inferSelect and
replace timestamp types with the existing raw numeric boundary. Project both
timestamps through raw SQL scalars to avoid Date decoding.

The table-level TEXT primary key permits NULL id. Preserve id:string|null in
the exported read value type; neither query can prove child id non-null.
The existing mapper removes value_json, spreads the other five columns and
appends value from JSON.parse. Preserve its body and output property order.
No value coercion, validation, catch/default, parent join, active filter, clock,
notification, transaction, cache, extra query or connection belongs here.

Get uses exactly two raw bindings (scriptId, key), the existing equality
predicates and no LIMIT. Missing rows return null before mapping. List uses
one raw scriptId binding and value_key ASC with no additional ordering.
Both retain prepare/execution failures and JSON.parse errors. List maps in
returned order and stops on the first parsing error. Deleted parent records
remain readable. Empty and nullable child IDs remain in results.

Compatibility is for the frozen six-column schema. The original SELECT * and
rest/spread forward externally added columns, while an explicit projection does
not; do not claim arbitrary altered-DDL equivalence or strip the oracle's rows.

UserScriptRuntime.refresh consumes only value_key/value. Its existing per-script
error logging/empty Map branch and generation behavior must remain intact.
The setter's nullable existing-id debt is explicitly deferred to its own write
slice; do not silently repair its unrelated behavior here.

## Finite verification

### Signatures and cases

`findUserScriptValueRow(db: Database.Database, scriptId: string, key: string)`
returns `UserScriptValueDatabaseRow | undefined`; `listUserScriptValueRows(db,
scriptId)` returns `UserScriptValueDatabaseRow[]`. The exported wrappers remain
`getUserScriptValue(scriptId, key): UserScriptValue | null` and
`listUserScriptValues(scriptId): UserScriptValue[]`. The row is schema-derived;
only created_at/updated_at are overridden to number. No new environment key or
public input validation is introduced.

| Condition | Required result |
| --- | --- |
| Matching row with valid JSON and NULL id | Keep NULL id and parse the value |
| Missing get / empty list | null / [] without parsing |
| Deleted parent | Read its matching child rows |
| getDb, prepare or execution throws | Propagate the same error object |
| Malformed JSON in a diagnostic fixture | Propagate JSON.parse error; list stops at the first bad row |
| Runtime refresh cannot load one script's values | Existing logger and empty Map for that script; other scripts continue |

Good: a stored object with NULL child id reaches the runtime Map. Base: a
missing key returns null. Bad: diagnostic malformed JSON aborts that list call;
it must not be silently replaced with a repository default.

### Wrong vs correct

Wrong: selecting timestamp_ms columns directly decodes them to Date, and
filtering `row.id` drops legal NULL/empty child identities. Correct: use
`created_at: sql<number>\`${userScriptValues.created_at}\`` and the equivalent
updated_at projection; retain every matching row and the original mapper.

### Required assertion points

Keep an independent original SQL/mapper oracle pinned to the actual pre-slice
source. Compare raw and mapped full rows, keys/order, normal JSON values,
multiple scripts, Unicode keys, missing rows, NULL/empty IDs and deleted parents.
Cover zero/negative/fractional/out-of-Date-range times; any TEXT/BLOB/bigint
storage probe must be explicitly diagnostic, not a widened public promise.

Prove exact binding count/order, getDb/prepare/execution/mapper ordering,
preserved thrown object identity, and absence of reads through another handle
or any writes. Include readonly/query_only, transaction visibility and closed
handle boundaries. Use a labelled diagnostic fixture or seam for malformed
JSON; keep normal schema CHECKs intact. Causal counterexamples should detect
Date decoding, NULL-ID filtering, parent-active filtering, swallowed/early
parsing and dropped ordering. Do not copy the preceding write/COMMIT matrices
or create another large performance experiment for mature SELECT composition.

Wire the actual runtime to the actual list repository: NULL child identity
still delivers the GM value, one script's malformed JSON retains the error
branch without erasing other scripts, and generation behavior remains. Keep
subscriber assertions outside guarded callbacks. Preserve existing assertions.

Register precise focused/native tests and native exclusions, update repository
and test README files, then complete independent whole-slice review, both full
type programs, lint, related regressions, parent-serialized native/all/UI/build,
normal commit/immediate push hooks, exact feature CI, squash tree equality and
exact PR8 integration CI before acceptance. Preserve the original D workspace
and avoid user profiles, dependency rebuilds or release/version changes.

## Local acceptance checkpoint

2026-12-08: independent FINAL_GO; complete production/test type programs,
full lint and related UTC thirteen files/166 tests pass. Permanent focused27,
runtime3 and final actual native10/13closed pass. The only review fix retained
separate get/all signatures in new native test instrumentation; first diagnostics
and prior source are preserved. First all273files/4820tests, all native/Electron,
UI23 and build:check pass. 1252 sources and12 reviewed files remain frozen;
original D workspace is unchanged. Normal hooks and exact remote integration
remain separate acceptance gates.

Final acceptance: workadba3b2, PR61, featureCI48019353308,
squashd76f8a1, testedtree850f4c89 and exact PR8CI48021066473
all pass. A7h is integrated; Phase3 remains open.
