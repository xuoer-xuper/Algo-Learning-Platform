# Native Builtin Site Seeding

## 1. Scope / Trigger

The maintainer accepted retaining both native statements in `seedBuiltinSites()`
on 2026-12-02: A6e covers UPDATE and A6f covers INSERT OR IGNORE. These are bounded
exceptions to phase 3 ORM adoption, not unfinished conversions. They apply to
`algo-electron/electron/db/repositories/site/builtins.ts`, including later moves.

Evidence: [A6e experiment](../../tasks/09-17-phase-3-main-process/research/a6e-seed-experiment.md),
[A6f experiment](../../tasks/09-17-phase-3-main-process/research/a6f-seed-insert-experiment.md)
and [A6f independent review](../../tasks/09-17-phase-3-main-process/research/a6f-seed-insert-experiment-review.md).
The experiments used Drizzle 0.45.4 and actual Electron/better-sqlite3 databases.

## 2. Signatures

```ts
// Existing synchronous service; no caller-supplied seeds or binding objects.
seedBuiltinSites(): void
```

The native INSERT targets fifteen columns with thirteen positional bindings,
literal `enabled=1` and `is_builtin=1`, and an omitted `deleted_at`. The UPDATE
accepts one named object with eight fields and retains all seven COALESCE
assignments plus `WHERE id = @id AND is_builtin = 1`.

## 3. Contracts

- Acquire the existing connection and one millisecond clock value, then prepare
  INSERT followed by UPDATE before iterating the seven fixed seed constants.
- Per site, run INSERT, separately serialize the UPDATE fields, run UPDATE, then
  evaluate `inserted.changes > 0 || updated.changes > 0` and emit `['sites']` when
  true. Preserve the short-circuit, repeated serialization and execution order.
- Preserve raw bindings, native results and synchronous errors. Do not introduce
  normalization, a transaction, catch-and-continue, caching or additional reads.
  Caller-owned transaction and notification scopes retain their existing behavior.
- Keep the INSERT's column omission and conflict policy. Drizzle's
  `.onConflictDoNothing()` does not preserve all `INSERT OR IGNORE` behavior.
- Keep the UPDATE's named-object binding. Matching the actual private payload
  does not establish parity for arbitrary objects or positional arguments.
- The exceptions do not change list outputs, credential lookup scope, IPC,
  schema or recovery rules. A raw-SQL count must not force these conversions.

## 4. Validation & Error Matrix

These are bounded experimental observations, not additional supported inputs or
schemas. The real seeds have non-null names; the frozen baseline has NOT NULL
constraints but no CHECK on `site_configs` and no default on `deleted_at`.

| Observed case | Native INSERT OR IGNORE | Tested DO NOTHING candidates |
| --- | --- | --- |
| Normal seven seeds, repeat initialization, existing custom collision | Original rows and notifications | Same observed results |
| Isolated primary-key or diagnostic UNIQUE conflict | `changes=0`, prior `lastInsertRowid` retained | Same observed results |
| Artificial `name=null`, including a duplicate primary key | `changes=0`, no row change | `SQLITE_CONSTRAINT_NOTNULL` |
| Diagnostic CHECK blocks the fourth seed, original autocommit service | Six rows and six notifications; continues | Throws CHECK error; first three rows and notifications remain |
| Same CHECK inside an explicit test caller's transaction and event scope | Six rows committed, one combined notification | Caller rolls back; zero rows and notifications |
| Diagnostic AFTER INSERT trigger writes NULL to another NOT NULL table, then a marker | Site and later marker remain; NULL write ignored | Throws NOT NULL; current statement's effects roll back |
| Diagnostic `deleted_at DEFAULT 731` | Omitted column stores 731 | Clause-only control stores 731; actual builder stores explicit NULL |

The clause-only control isolates conflict semantics from builder column ordering.
Do not present diagnostic DDL or artificial parameters as normal startup failures.

## 5. Good / Base / Bad Cases

- Good: retain both native statements and the original seven-site orchestration.
- Base: normal seeds match in the tested frozen schema; this alone does not
  authorize a replacement or prove equivalent error behavior.
- Bad: equate OR IGNORE with DO NOTHING because duplicate primary keys match,
  or add a catch/transaction to conceal the observed differences.

## 6. Tests Required

Recording this retention decision requires document/context consistency checks;
it introduces no runtime change. Before revisiting either statement, independently
compare original SQL and the exact candidate on fresh actual native databases:
whole rows/storage types, returned results/errors, ordered writes/notifications,
partial commits and explicit caller rollback. Distinguish real seeds and baseline
from artificial bindings and diagnostic DDL. Preserve failed evidence and identify
any observer-only correction. Existing experiments do not prove arbitrary binding
or DDL parity, full application startup, or real COMMIT-failure behavior.

The A6f seven-site timings showed no stable benefit from the candidate; they are
not application cold-start measurements. Performance does not override semantics.

## 7. Wrong vs Correct

```ts
// Wrong as an assumed equivalent replacement for the existing seed INSERT:
createDrizzleClient(db).insert(siteConfigs).values(values).onConflictDoNothing()

// Correct: retain the existing prepared native statement and its exact inputs.
// INSERT OR IGNORE ... (original fifteen columns) VALUES (... thirteen bindings)
// Run the original named-object UPDATE afterward, then inspect both results.
```
