# Drizzle User-Script Value Setter

## 1. Scope / Trigger

Activated on 2026-12-08 after independent A7j DESIGN_GO/DRAFT_SPEC_GO and
exact A7i acceptance: PR62, squash233f57c, CI48036493575. Convert setUserScriptValue's identity SELECT, UPDATE
and INSERT only, through userScript/value-set.ts on the existing handle.
Keep other child operations, runtime/bridge product, schema and dependencies.

## 2. Signatures

Public setUserScriptValue(scriptId: string, key: string, value: unknown) returns
string | null, truthfully declaring its existing null return for a NULL stored
child ID. No input/API payload expansion; actual runtime ignores the return.

Internal findUserScriptValueIdentityRow(db, scriptId, key) returns the schema's
id-only Pick or undefined. Eager prepareUpdateUserScriptValueRow(db) returns
run({ valueJson: string, now: number, id: string | null }): Database.RunResult.
Eager prepareInsertUserScriptValueRow(db) returns
run({ id: string, scriptId: string, key: string, valueJson: string, now: number }):
Database.RunResult. Both return native results directly; the wrapper ignores them.

## 3. Contracts

- Preserve script/key validation (trimmed-length check, original string return),
  one JSON.stringify before getDb/clock, one handle and one captured time.
- Lookup id only, script_id/key raw bindings; no parent-active/child-ID filter.
  Found object takes UPDATE even for NULL/empty id. Do not use full value reads.
- Eager UPDATE prepare precedes first existing.id read. Bind JSON, now, id;
  SQL equality with null stays a zero-row write. SET only value_json/updated_at.
  After any nonthrowing run emit scripts then independently read id for return.
- Missing row generates UUID after lookup; eager INSERT uses six raw bindings:
  id, scriptId, key, JSON, now, now, in schema order. Both timestamps reuse now.
  Ignore run result and emit scripts before returning the captured UUID.
- Use ordinary public builders, SQL expressions wrapping bare placeholders for
  fields, bare placeholders in comparisons. Avoid timestamp encoder conversion,
  ON CONFLICT/RETURNING/CTE, caching, new connections/transactions or prechecks.
- Preserve native failures, trigger IGNORE/ABORT and existing outer transaction
  buffering. Successful zero-row updates and IGNORE inserts still notify.
- Runtime first requires enabled script and calls repository, ignoring its return.
  Preserve `valuesByScript.get(scriptId)?.set(key, structuredClone(value))`:
  reentrant refresh during notification can remove the cache, skipping clone/set,
  and may advance generation. The setter itself does not advance generation.
  SQL failure preserves cache on the ordinary path; later clone failure leaves
  earlier persistence/event in direct autocommit. If the error escapes an existing
  outer transaction, that transaction rolls back and discards buffered topics.
  Direct notification is before ordinary cache update; outer scope delivers at commit.

## 4. Validation & Error Matrix

| Condition | Required outcome |
| --- | --- |
| Invalid script/key or JSON | Original error before connection/clock/query |
| Existing string/empty ID | Update matching ID, notify, return stored ID |
| Existing NULL ID | Execute equality-with-null UPDATE, no row change, notify, return null |
| Missing key | UUID after lookup, INSERT six raw values, notify, return UUID |
| Successful run with changes0/throwing result fields | Ignore result fields, preserve notification/return |
| getDb/clock/prepare/get/UUID/run error | Original error and preceding effects, no later wrapper action |
| ID accessor before run/after event fails | Preserve the corresponding failure boundary |
| readonly/query_only/constraints/trigger ABORT | Native error, no later notification/cache update |
| Existing outer transaction fails | SQLite rollback and discard buffered topics |
| Runtime disabled / SQL error | Reject before repository / retain old cached value |
| Runtime clone fails after repository | Direct autocommit persistence/event survives; escaping outer transaction rolls back |
| Reentrant refresh removes cached script during direct notification | Optional-chain skips clone/set; refresh owns any generation advance |

## 5. Good / Base / Bad Cases

Good: existing null ID executes a zero-row update and still notifies/returns null.
Base: first set creates a value and later set updates its JSON and timestamp.
Bad: conflict upsert, IS NULL matching, skipping zero-row writes/events, Date
coercion, early UUID or cache update changes observable behavior.

## 6. Required Tests / Ownership

Freeze independent old wrapper/helpers/three SQL statements with exact provenance.
Use finite focused/native/runtime evidence for these established builders. Include
exact 2/3/6 bindings, input/JSON/clock/UUID order, native identity/ignored results,
double ID access, NULL/empty/tombstone scope, readonly/query_only both branches,
finite constraint/trigger cases, current outer transaction success/rollback,
closed/reopened lifecycle and actual runtime/cache/clone behavior. Keep diagnostic
seams distinct from input contracts and assertions outside guarded subscribers.
Keep original bridge checks/assertions. Add targeted causal counterexamples.

Core owns helper/wrapper/oracle/focused, second implementer native/caller tests;
parent owns runner/README/spec/records/Git and serialized actual native/all/UI/build.
Independent whole-slice check includes both full type programs/full lint/related
tests. Normal hooks/immediate push, exact feature CI/tested squash tree/exact PR8
integration CI required. Max three active agents, no recursive delegation. Original
D workspace unchanged; Phase3/draft PR8 stay open. Preserve first diagnostics.

## 7. Wrong Versus Correct

Wrong: combine lookup/writes into an upsert, gate on changes, normalize returned
ID, read ID before prepare, move JSON after getDb, or compensate runtime cache.
Correct: three minimal query replacements and truthful nullable return declaration,
retaining original wrapper and runtime order on the current connection.

## Local acceptance (2026-12-08)

Independent FINAL_GO, both complete type programs/full lint/UTC271,
focused41/runtime11/native9 with74closed,
all277files4912tests/UI23/build pass.
1262sources/12reviewed and original D62 remain stable. The task ledger
preserves first diagnostics and exact hook/remote acceptance.

Final acceptance: workf4405a6, PR63, featureCI48046501965,
squashe74aa62, testedtree27dd4572 and exact PR8CI48048458121 all pass. Phase3 stays open.
