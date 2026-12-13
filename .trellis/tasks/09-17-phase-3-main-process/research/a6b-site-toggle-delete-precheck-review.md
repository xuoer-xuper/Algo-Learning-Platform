# A6b Site Toggle/Delete Independent Static Precheck

2026-11-29. **NOT GO: research only, not implementation approval.** Reviewed
`a6b-site-toggle-delete-precheck.md` against current original mutation bodies,
callers, frozen030 schema, installed Drizzle0.45.4 sources and applicable
adoption/time/data-refresh/security contracts. Only this report is written.
No compiler, tests, native/SQLite process, Git operation or cleanup was run;
no original D worktree, user database or retained recovery evidence was touched.

## Verdict And Blocking Evidence

The proposed two-statement boundary is coherent and avoids the unresolved site
list/nullability policy. No concrete static incompatibility was found in the
exact proposed public-API expressions. This is not proof of native equivalence.
Implementation remains blocked on:

1. Exact helpers and service substitutions passing both complete strict
   TypeScript programs, with unchanged public string/boolean contracts and
   untouched `Database.RunResult` returns; no casts/private APIs/schema changes.
2. Independent old-SQL/service oracles and actual installed Electron/
   better-sqlite3 differential evidence for native binding, results, storage,
   errors, cascades, clocks and notification/transaction ordering.
3. A subsequent independent design review of that exact compiled/native-tested
   candidate, followed by explicit parent GO. A6a acceptance and the notes
   precedents do not satisfy these gates for A6b.

## Source-Verified Contract

Source paths in this section are relative to `algo-electron/`.

- `electron/db/repositories/site/crud.ts:102`: toggle order is **getDb ->
  nowMillis -> prepare -> enabled truthiness -> native run(flag, now, id)**.
  The clock is before preparation, not after truthiness. Retain the captured
  local and put `enabled ? 1 : 0` inside the helper's post-prepare run object.
  Argument locals have no new getters/defaults; objects remain truthy without
  invoking valueOf/Symbol.toPrimitive. There is no same-value or missing-row
  shortcut, detail read, JSON parse, builtin guard or tombstone filter.
- `electron/db/repositories/site/crud.ts:112`: delete is getDb -> prepare ->
  native run(id), with no clock. Keep physical deletion and the exact SQL
  `is_builtin = 0` predicate. The mapper's `=== 1` is not authorization:
  stored 2/-1/TEXT/BLOB flags may map false without being SQL-equal to zero.
  A prelookup or JS false-builtin check would change this security boundary.
- Both functions retain the original **changes > 0 -> conditional sites event
  -> changes > 0** tail. Never cache/destructure changes, copy the result or
  return a helper boolean. A first getter failure precedes any event; a second
  getter failure can follow the event. A stateful getter can emit but return
  false, or return true without emitting. These are controlled seam contracts,
  not claims that native result fields normally change.
- `src/main/db/schema.ts:364`: enabled precedes updated_at in schema order;
  both SET targets must remain present. There is no site onUpdate function.
  `src/main/db/schema.ts:394` retains the native credential FK ON DELETE CASCADE.
  Do not add an application cascade, toggle FK settings or emit a credentials
  topic: existing successful deletion emits sites only, with no secret payload.
- `electron/shared/dataEvents.ts`: listeners are guarded and synchronous outside
  an existing scope; scoped topics are buffered. Preserve caller transaction/
  savepoint ownership, including actual COMMIT inside withDataChangeTransaction.
  Do not add a transaction, buffer an autocommit batch or compensate prior writes.

## Installed Public-API Assessment

The proposed toggle SQL-wrapped placeholders for enabled/now plus
`eq(siteConfigs.id, sql.placeholder('id'))`, followed by explicit prepare/run,
are the appropriate static candidate for exactly three raw binds. The proposed
delete ``and(eq(id, placeholder), eq(is_builtin, sql`0`))`` is the appropriate
candidate for one raw ID bind and a literal zero, in that predicate order.

Installed `sqlite-core/query-builders/update.d.ts:26` permits SQL SET values;
update/delete expose prepare/run, and better-sqlite3/driver.d.ts carries native
RunResult. `utils.js:83` filters direct undefined and otherwise column-encodes
ordinary values; SQL-wrapped placeholders avoid both target omission and the
timestamp Date encoder. `sqlite-core/dialect.js:65` uses schema column order,
not object insertion order, so current enabled/updated_at preserves flag/now.

`sql/expressions/conditions.js` leaves Placeholder/SQL operands unencoded;
`sql/sql.js:361` returns a plain placeholder's original value if its key exists.
Keep all run-object keys even for diagnostic undefined. In contrast, direct
`eq(is_builtin, 0)` would introduce an unwanted second delete bind.
`better-sqlite3/session.js:22` prepares once, and its run at line69 returns
`stmt.run(...params)` directly. No result mapper/cache/transaction is needed.
These source observations predict behavior; they do not replace execution.

## Required Later Matrix

- Freeze independent original SQL and both complete services, not expected
  values produced by candidate helpers. Observe exactly one prepare/run and
  three/one arguments with original identity/order, native result identity/
  descriptors including safe-integer bigint fields, full rows/storage types,
  audit/cascade state, counters, PRAGMAs, errors and topic-only events.
- Cover existing/same/missing, custom/builtin, malformed JSON and tombstones;
  empty/literal/Unicode/NUL/lone-surrogate/NULL/undefined IDs; actual array/object
  binding containers and signed64 bounds. Include diagnostic enabled falsey/
  truthy values (0n, NaN, strings, arrays, boxed false) without widening IPC.
  Raw now must include zero/fraction/extreme/TEXT/BLOB/bigint/null/undefined,
  tested on matched and missing rows without a default parameter masking input.
- For delete, independently vary stored is_builtin 0/1/2/-1/REAL/TEXT/BLOB and
  safe-integer mode; distinguish the SQL predicate from rowToSite. Test real
  valid synthetic credential rows, cascade effects and rollback, without
  plaintext/user secrets or new topics. Preserve existing FK configuration.
- Pin both UPDATE OF targets and no extra SET column using triggers. Compare
  IGNORE0, FAIL partial effects, ABORT rollback, actual readonly/query_only
  including missing IDs, native prepare/step failures and damaged DDL. Qualify
  quoted identifier wording only; retain class/code/stage and injected identity.
- Inject getDb/clock/prepare/run/first-and-second-changes failures; prove clock
  before prepare, truthiness after prepare, event between reads and delete's
  absence of clocks/JSON/UUID/prelookup. Cover guarded throwing/reentrant
  listeners, nested caught savepoint failure, caller rollback, real deferred-FK
  COMMIT failure, partial autocommit and closed/replaced/explicit handles.
- Negative controls must detect Date encoding, dropped undefined SET, reordered
  or extra binds, prelookup/early-return, broad false-builtin deletion and cached
  changes. Existing native built-in/reseed/import guards and all A6a tests stay
  unchanged; successful prior slices do not establish these new distinctions.

## Caller Boundary And Handoff

`registerSitesIpc.ts:78`/`:84` refresh the user-script runtime only for true;
false or a thrown repository error must not refresh or become success. Keep
strict toggle `{id, enabled:boolean}`, bounded delete string input, sender and
payload guards, preload signatures and absent sites:update. Add focused IPC
true/false/rejection/schema cases later, separate from real stored authorization.

The settings adapters forward unchanged arguments; SiteManagementPanel refetches
after fulfilled mutations even when false and hides delete using the DTO flag.
That UI is not authoritative protection and is not repaired in this slice.
Keep nullable lists, details, create/update/seed/import, credentials/cookies,
parser/scripts/UI, schema/history/recovery and release/version out of scope.

If later authorized, use fresh contained synthetic fixtures and the existing
parent-owned runners. Parent retains A6a freeze/accounting/gates/Git. This
report neither schedules execution nor grants implementation or phase closure.
