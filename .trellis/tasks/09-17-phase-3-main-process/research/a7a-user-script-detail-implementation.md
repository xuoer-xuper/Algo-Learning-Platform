# A7a User-Script Point Read Implementation

Date: 2026-12-04 (Asia/Shanghai).

## Accepted boundary

Implemented the point-read group specified in
[the A7a contract](../../../spec/project/drizzle-user-script-detail.md) and
[independent design review](./a7a-user-script-detail-design-review.md), after the
parent confirmed A6g integration `bd64aa4a36cdfbf0d875575230c6be9ba7686d8d` and
CI `47290889425` passed. This worker made no Git/runner/config/spec changes and
ran no native/UI/full/build gate. The parent owns those operations and final
acceptance. Existing test bodies and assertions were preserved.

## Production changes

All product/test paths below are relative to `algo-electron/`.

- `electron/db/repositories/userScript/detail.ts` adds two explicit-handle
  helpers covering the original three SELECT statements. The return type derives
  from `userScripts.$inferSelect`; only the three timestamps are overridden to
  existing scalar annotations. Public `getTableColumns` and raw SQL projections
  preserve the27 schema fields in order. Queries prepare/get once, preserve
  deleted-at filtering, use bare placeholders, keep exact JS null namespace
  branching and bind1/1/2 arguments in original order. No LIMIT, ORDER BY,
  additional ID binding, decoder, cache or lifecycle work was added.
- `userScript/queries.ts` keeps one current-handle acquisition and mapped absence
  behavior. By-ID lookup captures the returned ID, rejects only impossible null
  with `User script detail equality query returned a null id`, then maps the
  narrowed stored ID. Identity and legacy-name lookups retain matched null IDs;
  the latter still delegates directly to the null namespace branch.
- `userScript/types.ts` adds `UserScriptRead` and `UserScriptReadRow` using
  `Omit` plus a nullable ID. Existing string-row/string-result/write types remain.
  `rowMapper.ts` adds overloads with the original destructure/rest/three-flag
  mapper body unchanged. `userScriptRepository.ts` exports the read types.
- The two still-native lists use `map<UserScript>(normalizeUserScriptRow)` solely
  to preserve their existing type inference. Their queries/runtime behavior
  were not changed. The compiler evidence for this permitted adjustment is
  recorded below.
- `userScript/README.md` documents point-read behavior, separate identity
  nullability, the transitional list contract, frozen030 projection limits and
  focused verification.

No shared/preload/renderer/runtime service/mutation/schema/history file changed.

## Independent regression coverage

`tests/db/user-script-detail-oracle.ts` independently freezes the original three
SQL statements, query/wrapper behavior and mapper from
`bd64aa4a36cdfbf0d875575230c6be9ba7686d8d`. It imports no production query,
schema, mapper or DTO. Parent-preserved original Git blobs and provenance live
under `tmp/a7a-user-script-detail-2026-12-04/` as
`original-{queries,rowMapper,types}.ts` and `baseline-oracle-provenance.json`.

`tests/db/user-script-detail-reads.test.ts` has50 tests covering:

- Full raw27/mapped27 values, property order/descriptors, nullable metadata,
  unparsed JSON, strict flag mapping and inferred overload/result types.
- Null/empty/local/case-sensitive namespace differences, identity versus edited
  display name, legacy/canonical coexistence, repeated null IDs under legal
  distinct identities, stored empty/literal/Unicode/NUL/lone-surrogate IDs,
  partial unique indexes and tombstone duplicates.
- Diagnostic native parameter values, exact bind count/order/reference, one
  acquire/prepare/get, provider/prepare/get sentinel identity, absent JSON parse,
  writes/events/clocks and lifecycle effects.
- Query-only/readonly handles, savepoints and rollback, closed/replaced current
  handles, common damaged-column errors and explicitly disclosed altered-DDL
  shape/preparation differences.
- Reachable raw created/updated scalars with actual non-null deleted_at exclusion.
  A clearly labeled controlled materialization seam separately proves bypass
  of the third timestamp decoder. Another seam proves the by-ID invariant
  occurs before mapping. Neither seam is represented as a reachable active row.
- Negative controls for Date conversion, Boolean coercion, an extra ID binding,
  caller-ID substitution, namespace conflation and dropped null identity rows.

`tests/db/user-script-detail-native.test.ts` has12 actual-Electron-only cases
covering the same candidate on fresh initialized frozen030 databases and native
indexes/bindings/errors. Every diagnostic damaged-schema clone is written to a
fresh exclusive file inside its new contained run directory before mutation;
WAL snapshots are not mutated as in-memory deserialized databases. The suite
does not reopen retained fixtures. It keeps native active/tombstone evidence
separate from controlled materialization seams.

`tests/db/user-script-detail-callers.test.ts` has9 tests using the actual point
reads behind code-view/editor/delete IPC and `UserScriptUpdateService`. It checks
stored native IDs, missing/deleted records, managed/unmanaged/unreadable files,
the4MiB code cap and safe summaries, shared-file reference protection, disabled
update short circuits, current-version result/state IDs, exact native error
propagation and unchanged null-input rejection. All files are fresh synthetic
fixtures under `tmp/user-script-detail-callers/`; no retained fixture is opened.

## Worker checks and first failure

Logs below are ignored local evidence under `algo-electron/tmp/a7a-backend/`.

| Check | Result | Evidence |
| --- | --- | --- |
| First complete application type program | Failed with only2 list-map inference errors | `typecheck-first.log` |
| New focused point reads | 50/50 pass | `focused-first.log` |
| New caller suite | 9/9 pass | `callers-first.log` |
| Complete application type program after bounded correction | Pass | `typecheck-final.log` |
| Complete test type program | Pass | `typecheck-tests-first.log` |
| Scoped ESLint, all9 owned TS files | Pass | `lint.log` |
| Formatting,9 TS files and repository README | Pass | `format.log` |
| New and existing focused regression | 12files /121tests pass | `focused-final.log` |
| Scoped tracked diff whitespace check | Pass | `git diff --check` |

The first TypeScript errors were the precise overload inference issue anticipated
by design review: `rows.map(normalizeUserScriptRow)` inferred `UserScriptRead[]`
inside both still-native list APIs. The correction is the expressly allowed
`rows.map<UserScript>(normalizeUserScriptRow)`. No list widening, assertion cast,
overload priority reversal, mapper change or runtime behavior adjustment was used.

The final121-test focused run includes existing identity repository/migration,
runtime repository/migration, data-change notifications, scripts IPC, import,
service, runtime and update-service tests. No old assertions were altered.

## Parent actual native evidence

The parent executed the stable12-case suite with Electron43.4.0,
embedded Node24.18.1, modules148, SQLite3.53.4: **12/12 pass**, no failures or skips.

- Log: `algo-electron/tmp/a7a-user-script-detail-2026-12-04/native-first-node.log`.
- Bundle: `algo-electron/tmp/a7a-user-script-detail-2026-12-04/native-first.mjs`.
- Retained fresh run: `algo-electron/tmp/user-script-detail-native/case-48Wymi`.

The initial direct PowerShell GUI executable invocation returned0 with an empty
log. It was not counted as test execution or a pass. The parent then used an
explicit Node `spawnSync` with `windowsHide` and the same bundle to collect the
first actual12-case evidence. No assertion failed and no test was weakened.

## Limits and remaining acceptance

The promise remains frozen03027-column compatibility. Extra/missing/reordered
external columns may change returned shape/order or preparation errors because
the original rest mapper forwards arbitrary SELECT-star properties. JSON remains
unparsed, and every real point query filters non-null deleted_at. Identity
uniqueness does not imply non-null IDs.

Lists and their wider consumer nullability policy, writes, runtime child tables,
shared IPC DTOs and input rules remain later work. A7a does not claim full-domain
nullability closure.

Independent whole-slice review, parent serial full/build checks, protected-source
accounting, normal commit/push hooks, feature CI, squash tree equality and exact
integration CI remain required before acceptance. No release or whole-phase
completion is claimed by this implementation report.
