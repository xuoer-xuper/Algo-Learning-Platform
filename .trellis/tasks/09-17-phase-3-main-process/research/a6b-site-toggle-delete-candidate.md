# A6b Site Toggle/Delete Feasibility Candidate

2026-12-01. Continuation starts from integrated fc34a52 after PR43 and latest
PR8CI46264275138 pass. C worktree is clean; original D62dirty and retained
recovery evidence are unchanged. Branch: codex/drizzle-site-toggle-delete.

## Authorization And Boundary

Parent authorizes isolated feasibility only, using the existing static inventory
and independent precheck. Production remains NOT GO until exact complete strict
compilation, actual installed Electron/better-sqlite3 evidence and independent
design review pass. No existing product/config/test file changes at this stage.

The smallest gap is two remaining native mutation constructors. Proposed final
production scope is one internal site/toggle-delete.ts plus the two exact query
expression substitutions/import in site/crud.ts. All other service statements,
A6a helper, mapper/types, lists, create/update/seeds/import, public/shared/IPC/UI,
credential/cookie policies, schema/history/recovery/version remain unchanged.

## Exact Candidate

```ts
toggleSiteRow(db: Database.Database, id: string,
  enabled: boolean, now: number): Database.RunResult
deleteCustomSiteRow(db: Database.Database, id: string): Database.RunResult
```

Toggle uses public createDrizzleClient(db).update(siteConfigs), SQL-wrapped
named placeholders for enabled and updated_at, equality placeholder for id,
then prepare().run({ enabled: enabled ? 1 : 0, now, id }). Both SET targets stay
present. Schema order already yields [flag, now, id]; no CTE or schema reordering.
Delete uses public delete/and(eq(id, placeholder), eq(is_builtin, sql`0`)),
then prepare().run({ id }). Exactly one raw bind; zero is a SQL literal.

Services preserve getDb -> nowMillis (toggle only) -> prepare -> truthiness ->
native run -> first changes read -> conditional sites event -> second changes
read -> boolean. Replace expressions only. Helpers return the native object
directly; no clock/event/validation/lifecycle/cache/prelookup/transaction/catch.
Do not use DTO false to authorize deletion: only native SQL is_builtin=0 and
existing physical credential FK cascade govern it. No additional topic.

## Proof And Ownership

- Implementer owns only ignored tmp/a6b-site-toggle-delete-feasibility/ candidate,
  independently frozen original helpers/services, complete-program extended
  configs/type contract and contained native probe, plus its research report.
- Compile both complete existing strict programs with the exact candidate added,
  not reduced compiler options/programs. Use pinned Node22.23.2, installed tools;
  no dependency install/rebuild/ABI change. Retain failed attempts as evidence.
- Parent reviews the probe, freezes hashes, bundles/launches actual installed
  Electron with ELECTRON_RUN_AS_NODE=1 and serializes native/global gates.
  Use fresh synthetic frozen030 fixtures beneath this candidate tmp directory,
  retain them after closing; no original databases, recursive cleanup or repair.
- Differential matrix covers original3/1bind vectors, raw values/storage/results/
  errors, both SET targets, builtin SQL predicate/cascades, clock/result/event
  order, readonly/missing/NULL, triggers, nested transactions/deferred COMMIT,
  lifecycle and IPC-related service booleans. Controlled seam versus actual
  native evidence must be labeled separately. Include unsafe negative controls.
- Independent checker owns only a separate design review, inspecting exact
  candidate/compiler/native evidence before recommending GO. Parent records
  implementation authorization only after all blockers are resolved.

All854 original product/config/test hashes are frozen at
tmp/drizzle-a6b-before-gate-source.json. Existing A6a, original70 protection and
retained incident inventories remain authoritative; do not overwrite/rebaseline.
No old native/IPC assertion changes or new source-text unit tests are approved.
Total concurrency at most3 including parent; no recursive delegation.
