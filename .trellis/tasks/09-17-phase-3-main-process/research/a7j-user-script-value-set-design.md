# A7j GM value setter candidate design

2026-12-08, Asia/Shanghai. Prepared while A7i undergoes final verification.
Research only; implementation waits for independent design/spec review and the
exact A7i squash integration CI. This remains part of the active Phase 3 task.

## Boundary and source

Convert only the identity SELECT and two ordinary writes inside
`electron/db/repositories/userScriptRuntimeRepository.ts:setUserScriptValue`.
The A7h integrated source is `d76f8a1a57248333c0201f61d02376784f62fee1`, repository
blob `584427372af6b247dbda2e9191aa60461bac5fbe`; A7i leaves this function unchanged.
Keep validation, serialization, clock, branching, UUID, notifications and caller
logic in the wrapper. Add `userScript/value-set.ts`; use public Drizzle APIs on
the existing handle. No schema, dependencies, other child tables, reads/deletion,
runtime/bridge behavior, or unrelated old test edits.

## Current behavior that must survive

1. Validate script ID, then key with `requireNonEmpty`. Validation checks trimmed
   length but returns the original string, retaining surrounding whitespace.
2. Serialize exactly once before acquiring the connection or clock. JSON errors,
   `toJSON` side effects and undefined results retain their original order/error.
3. Acquire one handle; capture one `nowMillis`; prepare and get identity by
   `script_id = ? AND value_key = ?`, two original bindings, no parent filter.
4. A found object takes the update branch even when `id` is NULL or empty. Prepare
   UPDATE before the first `existing.id` read; bind valueJson, now, existing.id.
   Set only value_json/updated_at; compare id with ordinary bound equality.
   NULL identity therefore matches no row but still executes, emits scripts and
   returns null. Empty identity matches. Do not switch to IS NULL or a key upsert.
5. Ignore every native RunResult. After any nonthrowing update, notify scripts,
   then read `existing.id` again to return it. A diagnostic trigger IGNORE or a
   row disappearing after lookup still notifies. Preserve both ID access points.
6. Only a missing identity creates a UUID, after the lookup. Prepare ordinary
   INSERT and bind id, original script ID, original key, JSON, now, now. Six
   columns match schema order. Ignore the result, notify, return captured UUID,
   including diagnostic IGNORE0. No ON CONFLICT, RETURNING or new transaction.
7. Native prepare/run/constraint/trigger/readonly/closed errors propagate at
   their original stage. Current outer transaction commit/rollback and event
   buffering remain authoritative; no compensation for partial autocommit.

## Proposed internal API and honest return type

`findUserScriptValueIdentityRow(db, scriptId, key)` returns
`Pick<typeof userScriptValues.$inferSelect, 'id'> | undefined`. Its SELECT
projects only id and uses two bare placeholders. A7h full-row JSON read is not
reused: serialization/parsing or extra columns would widen this lookup.

`prepareUpdateUserScriptValueRow(db)` returns an object with
`run({ valueJson: string, now: number, id: string | null }): Database.RunResult`.
Use `.update(userScriptValues).set({ value_json: sql placeholder expression,
updated_at: sql placeholder expression }).where(eq(id, bare placeholder))` and
eager `.prepare()` before returning the run closure. The wrapper calls the
factory before evaluating its run argument's `existing.id`.

`prepareInsertUserScriptValueRow(db)` similarly returns
`run({ id: string, scriptId: string, key: string, valueJson: string, now: number }):
Database.RunResult`. Use ordinary `.insert(...).values(...)`, every field a SQL
expression containing a bare placeholder, repeating now for the two timestamps.
No Date encoder, CTE, hidden defaults, result transformation or extra query.

The current exported `: string` declaration masks an actual null return for
nullable stored child IDs. Change only its return declaration to `string | null`
and remove the inaccurate `{ id: string }` cast. Inputs stay strings. All product
callers were searched: UserScriptRuntime ignores the return, and the bridge calls
that void method. No IPC payload changes. Type validation and a NULL-ID test must
show this is an honest declaration of existing behavior, not a behavior change.

## Installed-source feasibility

Drizzle 0.45.4 sqlite-core/dialect.js builds UPDATE fields in schema order;
value_json precedes updated_at here, matching the original. INSERT enumerates all
six schema fields in exactly the original order. Query-builders/insert.js and
utils.js keep SQL expressions without column encoders; SQL-wrapped placeholders
avoid timestamp Date conversion. better-sqlite3/session.js run returns the native
object; get maps the selected id without time/JSON processing. Existing
notes/title-type.ts demonstrates the same ordinary UPDATE pattern.

This is a finite three-query conversion using established constructions. Source
review and permanent focused/native/runtime tests should suffice; no new large
feasibility/cost project unless evidence reveals a specific incompatibility.

## Finite permanent validation

- Independently freeze full old wrapper, its validation/serialization helpers and
  three SQL statements with source provenance. Oracle imports no new helper.
- Focused: exact 2/3/6 bindings and native result identity; validation/JSON/getDb/
  clock/lookup/UUID/prepare/run/event/return ordering; update vs insert; truthy
  found object with null/empty ID; two existing.id reads around event; ignored
  result getters; whitespace/raw times; absence of extra queries/lifecycle.
- Actual Electron: frozen six-column schema, NULL/empty IDs, tombstoned parent,
  unrelated keys/scripts, FK/unique/CHECK and finite trigger ABORT/IGNORE,
  readonly/query_only both branches including NULL-ID no-op, actual outer
  commit/rollback with topic observations, close/reopen. Preserve synthetic
  fixtures and close every handle; assertions outside guarded subscribers.
- Actual runtime+repository: insert/update, NULL-ID no-op still updates cache,
  SQL error preserves old cache, disabled script fails before repository, direct
  notification sees committed DB before cache clone/set on the ordinary path.
  Preserve `valuesByScript.get(scriptId)?.set(key, structuredClone(value))`:
  reentrant refresh during notification can remove the cache entry, skipping
  both clone and set, and can itself advance generation. The setter does not
  advance generation. Retain this optional-chain guard and structuredClone
  timing. A later clone failure preserves earlier persistence/event in direct
  autocommit; if it escapes an existing outer transaction, that transaction
  rolls back and discards buffered topics. Do not add runtime compensation.
  Existing bridge tests preserve
  grant/generation/allowed-script validation and protocol JSON constraints.
- Small causal cases reject conflict upsert, NULL equality normalization, result
  gates, added validation/normalization, early UUID and reordered cache effects.
  Diagnostic inputs/seams do not widen the public input contract.
- Register focused/native and exact native exclusion; four README updates;
  independent whole-slice review; both full types/full lint/related regressions;
  serialized actual native/all/UI/build; normal commit/immediate push hooks;
  exact feature CI, tested squash tree and exact PR8 integration CI.

## Ownership after activation

Core implementer owns helper, minimal wrapper, oracle and focused test. Native/
caller implementer owns their two new test files. Parent owns runner/config,
README/spec/task records/Git and actual native/full/build gates. Independent check
reviews the whole slice. Maximum three active agents, no recursive delegation;
protected D workspace stays unchanged. Phase 3 and draft PR8 remain open.
