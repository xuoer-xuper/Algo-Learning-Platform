# A6b Site Toggle/Delete Static Precheck

2026-11-29. **NOT GO: next-candidate research only.** A6a source/tests remain
frozen while parent runs acceptance gates. Only this report is written; no
compiler, tests, native/SQLite, runtime, Git operation or cleanup was executed.
No original D worktree, user database or retained recovery evidence was accessed.

## Recommendation

Toggle and delete are a coherent two-statement candidate after A6a acceptance:
both return native mutation results to the same two-changes-read/event pattern,
need no output-ID widening and have bounded caller-facing boolean contracts.
This is a feasible alternative to the separately unresolved nullable site lists,
not an authorization to implement or a claim the remaining site domain is done.

Reuse the A6a inventory rather than broadening this study: after these proposed
two conversions, both lists and create/update/two seed prepares remain native.
No site entry exists in the outside-DB BARE_SQL_BUDGET to reduce or relax.

## Exact Original Semantics

Source: `algo-electron/electron/db/repositories/site/crud.ts`.

| Operation | Native SQL | Native argument order |
| --- | --- | --- |
| toggleSite(id:string, enabled:boolean) | `UPDATE site_configs SET enabled = ?, updated_at = ? WHERE id = ?` | `[enabled ? 1 : 0, now, id]` |
| deleteSite(id:string) | `DELETE FROM site_configs WHERE id = ? AND is_builtin = 0` | `[id]`; zero is a SQL literal |

Toggle evaluates getDb -> nowMillis once -> prepare -> native run arguments
(truthiness conversion, captured now, raw id) -> run -> first result.changes read
-> conditional sites event -> second result.changes read -> boolean return.
Delete has getDb -> prepare -> run(raw id) -> the same result/event/return tail;
it has no clock. Neither reads a site first, parses JSON, checks tombstones,
validates input, starts a transaction, catches errors or compensates writes.

- Preserve both `result.changes > 0` evaluations. Do not cache/destructure changes
  or turn the helper result into a boolean. A controlled stateful getter can make
  the two comparisons differ; a later getter failure happens after any event.
- Successful no-match or trigger IGNORE normally returns false without an event.
  A matched same-value toggle still executes both SET targets, updates the time
  and follows the native changes count. Never add a same-value shortcut.
- Built-in toggles are permitted. Deletion permits only SQL `is_builtin = 0`, not
  any value mapping to false under rowToSite's `=== 1`. Stored 2/-1/BLOB flags must
  not become deletable merely because the DTO says non-builtin.
- Deletion is physical, not a tombstone write. With foreign_keys enabled the
  existing `site_credentials.site_id` ON DELETE CASCADE remains native behavior;
  do not add credential reads, secret logging, application cascades or new topics.
- Direct NULL/undefined predicate diagnostics still execute equality, normally
  matching no NULL IDs. Empty IDs may match. Malformed JSON does not block either
  mutation today. Never import the detail mapper/invariant into these writes.
- Native prepare/run failures propagate before the result tail. Existing caller
  transaction/savepoint and withDataChangeTransaction ownership stays unchanged;
  autocommit effects/events are not retroactively undone by a later failure.

## Proposed Minimal Helper Shape (Uncompiled)

Two internal explicit-handle helpers, returning untouched `Database.RunResult`:

```ts
toggleSiteRow(db: Database.Database, id: string,
  enabled: boolean, now: number): Database.RunResult
deleteCustomSiteRow(db: Database.Database, id: string): Database.RunResult
```

Toggle's proposed builder:

```ts
createDrizzleClient(db).update(siteConfigs).set({
  enabled: sql`${sql.placeholder('enabled')}`,
  updated_at: sql`${sql.placeholder('now')}`,
}).where(eq(siteConfigs.id, sql.placeholder('id')))
  .prepare().run({ enabled: enabled ? 1 : 0, now, id })
```

The boolean parameter keeps the existing truthiness expression after preparation
inside the run-argument object, rather than moving it before prepare. It does not
introduce boolean validation or a Drizzle boolean decoder. Service still owns the
clock; substitution passes already-captured locals without getters/defaults.

Delete's proposed builder:

```ts
createDrizzleClient(db).delete(siteConfigs)
  .where(and(eq(siteConfigs.id, sql.placeholder('id')),
    eq(siteConfigs.is_builtin, sql`0`)))
  .prepare().run({ id })
```

No extra bind for zero, RETURNING, limit, prelookup, null shortcut, cache, clock,
event, transaction or lifecycle method belongs in either helper. The public
functions should change only their prepare/run expression and imports, retaining
the exact two-comparison tail. Helpers need not be added to the compatibility
repository export surface. File grouping/names require parent acceptance.

## Installed API Evidence And Hazards

Read-only inspection of installed Drizzle0.45.4 and existing notes helpers:

- `sqlite-core/query-builders/update.d.ts` allows SQL in SET; public update/delete
  provide prepare/run. `better-sqlite3/session.js` fills placeholders then returns
  `stmt.run(...params)` directly, preserving the native object and exceptions.
- `utils.js` mapUpdateSet filters direct undefined and column-encodes ordinary
  parameters. SQL-wrapped placeholders keep both assignments present and avoid
  updated_at's Date encoder; every run object key must exist even for undefined.
- `sqlite-core/dialect.js` buildUpdateSet uses schema column order. In current
  siteConfigs enabled precedes updated_at, so this two-target SET has the original
  `[flag, now, id]` order without a carrier/CTE. Do not assume object key order is
  controlling it or reorder schema to make a future mutation fit.
- A direct `eq(is_builtin, 0)` adds a native parameter to DELETE. Literal ``sql`0` ``
  avoids changing its one-argument contract. Predicate order remains ID then flag.
- Native arrays/objects can act as binding containers; extra bind, changed order
  or encoder differences can alter errors and matched rows. Preserve raw ID/now;
  diagnostic truthy/non-boolean enabled values keep old `? 1 : 0` semantics.
- notes/title-type.ts and notes/delete.ts are relevant public-API precedents, not
  automatic approval or native proof for these site predicates/cascades.

No exact candidate has been compiled or executed. Frozen030 is the proposed
schema boundary; damaged-column errors require class/code/stage comparison with
quoted-wording qualifications, not silent error translation or weaker startup.

## Public And Security Controls

Current site IPC requires strict `{id, enabled:boolean}` for toggle and a bounded
string ID for delete. Guarded handlers refresh the user-script runtime only when
the repository returns true; exceptions do not become false or trigger refresh.
Keep schemas, trusted sender/structure checks, preload signatures and UI unchanged.
Built-in deletion must be rejected by the SQL predicate, not renderer state or
an earlier preview. Keep sites:update absent and import's stored built-in guard
unchanged. No nullable-to-undefined credential lookup or secret export is involved.

Existing native repositories tests already cover built-in delete refusal,
disabled built-in reseed preservation and forged import refusal; retain them
byte-for-byte. Existing data-change tests cover missing delete/no topic. These
are useful regressions but insufficient for full mutation equivalence.

## Required Evidence Before Implementation Approval

1. Compile exact helpers in both complete strict programs; prove native RunResult
   typing and public string/boolean signatures without assertions or private APIs.
2. Freeze independent original SQL and complete two services, including clocks
   and both changes accesses. Compare raw storage types/full rows, audit/cascade
   effects, native result identity/descriptors, errors, traces and topics.
3. Actual Electron/better-sqlite3 matrix: present/same/missing/builtin/custom,
   malformed JSON, tombstone, empty/literal/encoded/NULL/undefined IDs; raw now
   zero/fraction/extreme/TEXT/BLOB/bigint/undefined; invalid containers and signed
   integer bounds. Observe exactly three/one native arguments and reference/order.
4. Retain both SET targets using UPDATE OF triggers; distinguish IGNORE, FAIL,
   ABORT, native read-only/query_only even when no row matches, FK cascade and
   real deferred-FK COMMIT failures. No new transaction or compensation.
5. Inject getDb/clock/prepare/run/changes failures and a changing changes getter;
   verify event-between-reads, listener-error isolation/reentrancy, nested rollback,
   partial autocommit and handle replacement. Assert delete never acquires a clock.
6. Negative controls must reject Date encoding, omitted undefined SET, altered
   binding order/extra builtin bind, prelookup/early return, broad false-builtin
   deletion and cached changes. IPC regressions retain strict input and true-only
   runtime refresh without exposing raw native errors as success.

Only fresh contained synthetic fixtures may be used if later authorized. Preserve
A6a and all old native cases; parent owns native/global gates and registrations.
No execution or scheduling is authorized by this static report.

## Exclusions

No lists/nullability, detail redesign, create/update/seed/import conversion,
credential/cookie policy, parser/scripts/UI behavior, IPC/public schema, database
schema/history/default/index, migration/recovery, release/version or phase closure.
This report recommends a bounded future decision; it does not approve it.
