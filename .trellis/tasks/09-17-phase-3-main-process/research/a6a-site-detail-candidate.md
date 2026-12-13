# A6a Site Detail: Bounded Feasibility Authorization

2026-11-29. Continuation starts from integration cc5bb64 on
codex/drizzle-site-detail. Parent accepts the independent site precheck for
**isolated type/native feasibility only**. Production implementation stays
NOT GO until exact candidate evidence and independent review are accepted.

## Boundary

The gap is one native full-row SELECT and its hand-written row assertion in
getSiteById. Its owner is site/crud.ts, not IPC, shared types or credentials.
Prove the following candidate without changing production files:

1. A caller-owned-handle helper derives its full row from
   typeof siteConfigs.$inferSelect, with numeric raw overrides for created_at,
   updated_at and deleted_at. Preserve nullable id and all sixteen columns in
   frozen030 order. Use getTableColumns, eq and a named sql.placeholder('id').
2. Prepare once, then get({ id }); the property exists even for diagnostic
   undefined input. Exactly one raw native argument; no additional projection
   binding, coercion, validation, cached client or connection ownership.
3. The service's exact candidate is missing row -> null; otherwise capture
   const storedId = row.id; if (storedId === null), throw
   new Error('Site detail equality query returned a null id'); then return
   rowToSite({ ...row, id: storedId }). Public SiteConfigData|null stays unchanged.
4. The invariant branch is a proposed new unreachable diagnostic, not native
   old-query parity. Test it separately through a controlled seam. SQL equality
   excludes NULL, but does not justify falsy/string filtering. Keep stored ID,
   including native encoding differences; never substitute the input.

Existing site/types.ts, all shared/input schemas, both lists, every write/seed,
import parser/preview/confirm and credential/cookie/script/UI policy stay exact.
No schema, historical migration, recovery, version, release or phase closure.
Explicit projection parity is limited to frozen030. A missing discarded column
can differ from SELECT-star and must be disclosed, not repaired or hidden.

## Ownership And Evidence

- Prototype worker owns only new ignored tmp/a6a-site-detail-feasibility files
  and research/a6a-site-detail-feasibility.md. No production/test/config edits.
  It may compile and bundle; parent alone runs actual Electron/native gates.
- Independent reviewer owns only research/a6a-site-detail-design-review.md and
  checks the exact proposal/probe independently; no recursive delegation.
- Parent owns artifacts/context, evidence runners, protected-source accounting,
  native execution, scope decisions and Git. Concurrency stays at most three
  total. Original D changes and all recovery incident/rejected/accepted proof
  evidence remain untouched; only fresh contained synthetic databases are used.

Compile the candidate in both complete strict type programs via temporary
extended configs, retaining nullable helper inference and unchanged mapper.
Use an independent frozen original SQL/mapper oracle, never a production mapper
for expected results. Compare sixteen raw keys and thirteen DTO keys/order,
values/errors, native prepare/step timing and one actual binding. Exercise
literal/empty/NULL/undefined/NUL/Unicode/surrogate and malformed container binds,
all three raw timestamp storage classes/extremes/safe integers, strict numeric
booleans, required/optional/multiple malformed JSON and nullish/empty options.
Include transaction rollback, query_only/readonly/reopen, missing table and
qualified missing-column differences, unchanged connection/effect ownership,
error identity, and negative controls for Date/Boolean decoding, input-ID
substitution and extra binds. No default argument may mask explicit undefined.

Native success only supports design GO, not final acceptance. Permanent
independent-oracle/caller/update/import/IPC/security tests and unchanged existing
native site cases, types/lint/full/native/build gates are still required after
any production implementation. There is no site SQL-budget entry to decrement.
