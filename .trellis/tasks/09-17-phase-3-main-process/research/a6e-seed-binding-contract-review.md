# A6e: independent review of the builtin seed UPDATE binding decision

**Recommendation to the decision owner:** keep the product UPDATE native. If
the user accepts the private binding-container qualification below, authorize
only an isolated test of an ordered public Drizzle representation. If exact
native `.run(record)` is required, retain the native UPDATE and move to another
slice. No executable candidate or implementation is approved by this review.

Reviewed `a6e-seed-binding-options.md`, SHA256
`69CAF1E53B000848F7C147D16347F02681645D6045AE8D2593A866D0BC07EBC1`.
The author corrected the extra-getter wording to distinguish enumerable own
properties from inherited/non-enumerable properties. No factual disagreement
remains in the source assessment; the compatibility choice is still open.

## What the application actually exposes

`algo-electron/electron/app/mainServices.ts:25` calls `seedBuiltinSites()` after
`initDb` and before dependent services. The function accepts no arguments;
neither IPC, imported configuration nor existing rows can supply its binding
object. In `algo-electron/electron/db/repositories/site/builtins.ts:173` it
constructs a new ordinary object after each INSERT. All eight properties are
own data properties, created in order with `id` first. The five repeated JSON
serializations must not be hoisted or shared: an inherited `toJSON` on a seed
array can throw or make `JSON.stringify` return `undefined`. The latter is a
*present* value, not a missing key. A serialization failure here occurs after
the INSERT but before UPDATE execution or this iteration's notification. This
service-stage control differs from fabricating a getter/Proxy binding container.

## What would and would not be qualified

- The installed Drizzle 0.45.4 adapter produces `?`, resolves all placeholders
  with `name in values`, and calls `stmt.run(...params)` (`sql/sql.js:361`,
  `better-sqlite3/session.js:69`). Better-sqlite3 13.0.3 instead checks an own
  property, reads it and binds it before encountering the next SQL name
  (`src/objects/statement.cpp:34`, `src/util/binder.cpp:120`). No exact public
  one-object route was found in this inspected adapter. An ordered projection
  can preserve value order but cannot restore the native protocol. Do not use a
  raw/native bridge, synthetic parameters, a patched driver or reordered schema.
- Retain the mapping **and** the legacy bind encounter order: problem patterns,
  submit patterns, login patterns, username selectors, password selectors,
  cookie policy, adapter, then ID. This is not literal construction order. A
  direct seven-field `.set` would move cookie policy and adapter ahead of login
  fields (`sqlite-core/dialect.js:65`, `src/main/db/schema.ts:374`); that would
  be a second concession. Do not include direct SET in the proposed exception.
- Disclose the one-object versus eight-argument call, not just the successful
  seven rows. Keep controlled missing/inherited-property and early-invalid-
  value/later-throwing-getter witnesses; a fabricated one-element array value
  may even flatten at the positional boundary instead of causing a bind error.
  Both unmodified binders ignore an unused extra getter; spreading an object
  could incorrectly invoke an enumerable own getter. Do not change expected
  diagnostics into assertions of parity or add a general-purpose binder API.
- Do not qualify service behavior: retain both eager prepares, original INSERT
  and literals, repeated object construction, seven COALESCE targets, SQL-only
  builtin check, native result identity and delayed `changes` short-circuit.
  Preserve failure timing, matched updates/triggers, partial autocommit, caller
  rollback/real COMMIT and per-iteration events. Both lists, credentials, public
  types and previously accepted A6d tests remain separate and unchanged.

## Evidence still needed

Only after an explicit decision: freeze the exact candidate and a legacy oracle,
pass complete production `tsconfig.json` and `tsconfig.tests.json` with original
includes/references and full lint, then use fresh installed-Electron/native
fixtures. Verify all sixteen cells, triggers, DDL/prepare failures, transaction
and event timing; distinguish the approved divergence controls from native
parity. Measure prepare, reused UPDATE and the actual fresh/partial/complete
seven-site startup; A6d timings and source inspection cannot establish that
cost. Fall back to native if behavior, cost or maintainability is unacceptable.
Independent evidence review is required before any product approval.

**Verification:** source and report review only. No A6e candidate, lint, type
check, test, SQLite connection or native probe was run. No production, test,
schema, configuration, retained fixture or original D-worktree files changed.
