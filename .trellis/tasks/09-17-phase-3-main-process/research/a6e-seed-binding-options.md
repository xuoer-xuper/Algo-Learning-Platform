# Research: Can the seed UPDATE retain one native named binding object?

- Query: Can the stock Drizzle UPDATE builder execute the original named-object protocol? If not, what compatibility boundary is worth testing?
- Scope: installed library sources and the private startup service at handoff `5fa1dd7`; no candidate or runtime execution.
- Date: 2026-12-02 (Asia/Shanghai).

## Findings

**Recommendation: consider a private-payload qualification for isolated feasibility, not a claim of exact named binding.** Keep the product UPDATE native until that qualification is accepted and the candidate passes separate gates. No public input or persisted-data contract needs weakening. If driver-call shape or arbitrary binding-object diagnostics are required even at this private boundary, retain the native statement; do not simulate its binder.

### What the installed APIs actually do

Paths below are relative to `algo-electron/`. The versioned source and public declarations are the API references here; no online latest-version documentation is used.

| File and line | Consequence |
| --- | --- |
| `node_modules/drizzle-orm/sqlite-core/query-builders/update.d.ts:144`, `update.js:144` | Public `prepare()` compiles the UPDATE and delegates to the session; builder `.run()` instead prepares on that call. Only eager `prepare()` fits the service. |
| `node_modules/drizzle-orm/better-sqlite3/session.js:22`, `:69` | The native statement is prepared from `query.sql`. At execution the adapter fills `query.params`, logs, then returns `stmt.run(...params)`. The `Record` passed to public `run` is a lookup source, not a native named-binding argument. |
| `node_modules/drizzle-orm/sql/sql.js:137`, `:154`, `:361`; `sqlite-core/dialect.js:32` | Each non-inlined placeholder produces a `?` and a metadata entry. Before native binding, `fillPlaceholders` tests `name in values` and reads all referenced values; an encoder may transform one value but does not choose the call convention. |
| `node_modules/drizzle-orm/better-sqlite3/driver.js:15`, `node_modules/drizzle-orm/utils.d.ts:47` | The client constructor selects the built-in dialect and session. No named-binding mode or documented custom binder injection is exposed in the configuration. |
| `node_modules/better-sqlite3/src/objects/statement.cpp:34`, `src/util/binder.cpp:120`, `:163` | On first use the native statement builds its map by SQLite parameter index. For each name the driver checks own-property presence, reads it and binds it before the next key. An array argument is unpacked at top level, not when it is a named property's value. |

Eight ORM placeholders therefore reach the driver as eight arguments. Literal `@names` alone add no metadata and public `run(record)` forwards no record to bind them. A single genuine anonymous `?` holding the object alongside literal named keys still leaves that anonymous SQLite slot unbound. A CTE, SQL fragment, or public column encoder can change SQL/parameter order, not this argument protocol. Hidden placeholders, dummy or deliberately aliased parameter slots to smuggle metadata, an intercepted client/statement, direct `$client` or `toSQL()` plus native prepare are not supported solutions within this task. No documented exact route was found for this adapter; this is not a proof about every SQLite adapter or future release.

### Exactly what would change under qualification

`electron/db/repositories/site/builtins.ts:19` keeps seven seed records private. `:173` constructs a fresh ordinary object with eight own data properties *after* the retained INSERT. Neither caller nor IPC supplies the binding container. Under normal serialization the seven records currently produce strings, and the declared optional adapter has an explicit null fallback. The service reads seed fields and serializes before `run`; that sequencing, including any serialization error, remains part of the contract. An externally substituted binder object is a controlled diagnostic, not a supported seed API.

- **Retain:** original field-to-column mapping and original value order (seven SQL parameters then `id`); no additional binds, lazy prepares, normalization or Date conversion. Test raw allowed scalar/null/undefined diagnostics separately from actual seven-seed inputs. Preserve prepare/run errors, triggers, partial commits, result identity and per-iteration events for supported service executions.
- **Disclose:** inherited-only keys, missing keys, getters/proxies, non-plain containers or nested array/object bind values are not interchangeable. An earlier invalid native scalar stops before a later throwing getter; Drizzle may hit that getter first. A one-element array can flatten into a successful positional bind when native named binding rejected it; after an autocommitted INSERT this can change that iteration's event and whether later seeds run. Both unmodified paths ignore unreferenced extra keys. Spreading the input into a new object would read an extra getter if it is an enumerable own property, not if it is inherited or non-enumerable.
- **Keep the helper internal:** a proposed `prepareBuiltinSeedMetadataUpdate(db)` returns only `run(values): Database.RunResult`. Retain the object literal and argument evaluation at the original call site, INSERT-prepare then UPDATE-prepare before iteration, and the original delayed `inserted.changes > 0 || updated.changes > 0`. No third-party general binding helper or new public seed inputs.

A plain seven-field `.set` preserves column/value associations but iterates schema order (`sqlite-core/dialect.js:65`; `src/main/db/schema.ts:374`), moving cookie and adapter before login fields. An ordered constant-row projection could retain the original value order if separately authorized; it would still be positional. Compare prepare cost, reused execution and actual seven-row startup, including already-complete rows, before accepting that machinery. Discard it if maintenance/plan or startup cost outweighs conversion of this one constructor.

## Caveats / Not Found

Related specs: `.trellis/spec/project/drizzle-adoption.md`, `.trellis/spec/project/drizzle-site-update.md` (prior art, not seed approval). Pinned references: Drizzle ORM 0.45.4, better-sqlite3 13.0.3. The decision owner must explicitly accept the private diagnostic boundary or choose retention. Only after approval: complete production/test TypeScript and lint, fresh installed-Electron native controls demonstrating both parity and known divergence, DDL/plan/cost evidence, and independent review. This report runs none of those checks, grants no product GO, and leaves INSERT, lists, security policies and release state unchanged.
