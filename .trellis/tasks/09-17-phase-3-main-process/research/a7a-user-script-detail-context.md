# A7a Implementation Research Excerpt

Source: [complete A7 inventory](./a7-user-script-queries.md). Generated as a bounded context excerpt; the source report remains authoritative.

## Findings

### Recommendation: A7a point reads, followed by a coherent list/caller slice

Implement **A7a: `getScriptById`, both `getScriptByIdentity` branches, and `getLegacyScriptByIdentityName`** as the next slice. These are three native SELECT statements plus a delegating API. Keep the two ordered list statements and all mutation statements outside A7a. This groups exact lookup behavior, one complete 27-column projection, one mapper, and honest identity-query nullability into a small reviewable change.

The reason for this boundary is concrete: identity queries have no production consumer beyond the repository facade, while list results feed execution, import identity selection, auto-update scheduling, shared output types, and renderer actions. A whole-read migration is feasible but requires several explicit consumer behavior decisions. Detail alone would unnecessarily leave identical identity SELECTs behind; migrating the complete point-read group is the smallest coherent next step.

Use established A6a/A6g projection and prepared-native patterns with permanent tests. Another temporary feasibility project is not automatically required. The actual behavioral proof still required for A7a is complete row/mapper equivalence, exact one/two native bindings, namespace branch behavior, prepare/get/error ordering, and lifecycle behavior on the installed Electron/native driver. These are engineering acceptance conditions, not a request for another user approval. Standing authorization covers continuing after the parent verifies A6g integration.

After A7a, plan **A7b: both lists plus their complete nullable-ID consumer closure**. Review that design independently before editing it; this report identifies candidate corrections but does not authorize a researcher-selected runtime skip policy. Then migrate writes in bounded, semantically coherent groups. The PRD's `.set(partial)` intent remains useful, but a direct `.set(data)` rewrite does not preserve current binding/getter behavior. `UPDATE OR IGNORE` also needs an explicit public-API solution or documented native-retention decision; neither is a blocker to A7a.

### Files found and responsibilities

All product/test paths below are relative to `algo-electron/` unless prefixed `.trellis/`.

| File | Role and useful anchors |
| --- | --- |
| `electron/db/repositories/userScript/queries.ts` | Five SELECT prepare sites: lists at 5/19, ID detail at 33, two identity branches at 46; legacy wrapper at 77. |
| `electron/db/repositories/userScript/types.ts` | Handwritten raw/mapped row and create/update input contracts; ID currently declared non-null at 2. |
| `electron/db/repositories/userScript/rowMapper.ts:3` | Full rest/spread row mapping; only three strict numeric flags are transformed. |
| `electron/db/repositories/userScript/mutations.ts` | Six prepare sites: create, dynamic update, physical delete, ignore-on-claim, transactional claim and content update. |
| `electron/db/repositories/userScriptRepository.ts` | Public facade reexports all main repository types/functions. |
| `electron/db/repositories/userScript/README.md` | Current domain/API documentation to keep accurate when implementing. |
| `electron/db/repositories/userScriptRuntimeRepository.ts` | Twenty-one prepare sites across values, resources, host permissions, and update-state tables. |
| `src/main/db/schema.ts:538` | `userScripts` schema; child tables at 625, 652, 698, 723. |
| `drizzle/0000_baseline.sql:351` | Frozen child table DDL; parent `user_scripts` at 418. |
| `src/main/db/client.ts:9` | Lifecycle-owned native connection wrapper; never opens or caches a second connection. |
| `electron/db/repositories/site/detail.ts:6` | Schema-inferred raw row and all-time-column projection precedent. |
| `electron/db/repositories/site/crud.ts:25` | Point lookup captures stored ID and checks only impossible null before unchanged mapper. |
| `electron/db/repositories/site/lists.ts:6` | Ordered whole-row lists with raw timestamp overrides and zero bindings. |
| `electron/db/repositories/site/update.ts:22` | Public CTE value-carrier technique preserves binding order independent of schema-ordered SET. |
| `electron/scripts/UserScriptService.ts:56` | Enabled scripts/sites, file reads, metadata parsing and cached script definitions. |
| `electron/scripts/UserScriptRuntime.ts:63` | Runtime values/resources maps and script snapshot construction. |
| `electron/scripts/userScriptRuntimeProtocol.ts:23` | String-ID execution snapshots and mutation admission; identifier predicate at 349. |
| `electron/scripts/userScriptCompiledCatalog.ts:30` | Converts runtime snapshots to compiled main-world catalog. |
| `electron/scripts/userScriptMainWorldRuntime.ts:149` | Script ID validation before the per-script catch; malformed ID can fail the whole build. |
| `electron/scripts/UserScriptRuntimeBridge.ts:376` | Runtime string IDs establish bootstrap and operation authority. |
| `electron/scripts/userScriptImport.ts:20` | Existing identity DTO, ordered canonical/legacy matching at 241/285, managed-file write/cleanup at 323. |
| `electron/scripts/UserScriptInstaller.ts:37` | Native transaction combines script/resource/update-state persistence and managed-file cleanup. |
| `electron/scripts/UserScriptRemoteInstaller.ts:84` | Staged previews, identity decisions, resource preparation and expiry. |
| `electron/scripts/UserScriptUpdateService.ts:112` | List-based scheduling, point-based update execution and string result IDs. |
| `electron/ipc/registerScriptsIpc.ts:79` | Summary/list, import/remote install, get-code/editor, toggle/delete and managed-file references. |
| `src/shared/types/scripts.ts:11` | Shared list/result output schemas, distinct from input contracts. |
| `src/shared/types/ipc/scripts.ts:18` | Scripts ID schema is max200 code points plus non-whitespace regex. |
| `src/preload/index.ts:393` | Scripts facade carries shared list DTO. |
| `src/features/scripts/scriptsApi.ts:14` | Loads script/site lists; action inputs stay strings. |
| `src/features/scripts/UserScriptList.tsx:81` | Rows keyed directly by ID; unguarded toggle/config/delete callbacks. |
| `src/features/scripts/UserScriptManager.tsx:44` | Edit/get-code, save, toggle, open-editor and deletion confirmation handlers. |
| `src/features/scripts/UserScriptEditor.tsx` | Editor receives selected row; site binding policy was updated by A6g and is separate from script-ID action policy. |
| `electron/scripts/UserScriptNetworkProxy.ts:44` | Runtime host permission lookup/last-used mutation consumers. |
| `electron/scripts/UserScriptHostPermissionBroker.ts:26`, `electron/main.ts:36` | Host grant callback returns unknown; public grant return string is not used for authority here. |
| `electron/scripts/UserScriptResourceCache.ts:2` | Depends on resource write-input shape; resource preparation feeds installer. |

There are **32 native prepare sites** in this domain: main queries5, main mutations6, runtime repository21. A7a converts3, not all32. No schema migration or directory move is needed.

### Parent-row storage, shape, and mapper contract

`user_scripts` has 27 fields in physical/schema order (`schema.ts:540-589`):

```text
id, name, description, version, match_urls_json, code, enabled,
created_at, updated_at, file_path, site_ids_json, deleted_at,
namespace, identity_name, auto_update_enabled,
include_rules_json, exclude_rules_json, exclude_match_rules_json,
grant_json, connect_json, noframes, run_at, update_url, download_url,
last_install_url, antifeature_json, icon_url
```

- `id` is nullable TEXT with a table-level PK. Native SQLite allows legacy NULL IDs; do not use column `.primaryKey()` or assert the schema is non-null.
- `namespace === null` means an unclaimed legacy canonical identity, `''` means explicit no-namespace canonical, and `local:<uuid>` means a local copy. Equality is case-sensitive and values are not trimmed or normalized.
- `identity_name` is non-null text defaulting to `''`. Partial unique indexes cover active `(namespace, identity_name)` for non-null namespaces and active `identity_name` for NULL namespace (`schema.ts:593-598`). They prove uniqueness in their domain; **they do not prove non-null ID**.
- `enabled` has default1 and no boolean CHECK. `auto_update_enabled` and `noframes` have 0/1 CHECKs. Schema stores all three as numeric integers, not Drizzle boolean mode.
- `include_rules_json`, `exclude_rules_json`, `exclude_match_rules_json`, `grant_json`, `connect_json`, `antifeature_json` have valid-array CHECKs. `match_urls_json` and nullable/default-array `site_ids_json` do not have those array CHECKs. Query mapping must not add JSON parsing or validation.
- `created_at`, `updated_at`, `deleted_at` are Drizzle `timestamp_ms` columns. Whole-row reads must override all three with raw SQL scalar projections so number/null output, diagnostic TEXT/BLOB/fractional/extreme/bigint values, and decoder/error order remain unchanged.
- `normalizeUserScriptRow` destructures numeric `enabled`, `auto_update_enabled`, `noframes`, spreads every other own property in original order, then appends those three boolean keys in that order (`rowMapper.ts:3-10`). Preserve both raw27 and mapped27 key order and exact values; numeric1 becomes true, diagnostic1n remains false. No fallback coercion, Date conversion, JSON parser or stripping of optional fields belongs in the mapper.
- `SELECT *` currently includes any externally added columns through rest/spread. Explicit schema projection has a frozen030 scope, like A6a/A6g. Altered DDL with extra/missing/renamed/reordered columns is a documented boundary, not a supported equivalence claim: this mapper forwards every raw property, so shape and property order can differ as well as prepare failures.

### Exact main-query inventory

| API / source | Existing SQL behavior | Native execution |
| --- | --- | --- |
| `getAllScripts`, queries5 | `SELECT *`, active only, `ORDER BY created_at ASC, id ASC`; NULL IDs remain rows. | One getDb, prepare, `all()` with zero arguments; map afterward. |
| `getEnabledScripts`, queries19 | Same, with literal `enabled = 1 AND deleted_at IS NULL`; same ordering. | One getDb, prepare, zero-argument all, then map. |
| `getScriptById`, queries33 | `id = ? AND deleted_at IS NULL`; no order/limit. | One getDb, prepare, `.get(id)`, mapped row or null. |
| `getScriptByIdentity`, queries46, null branch | Branch only on exact JS `namespace === null`; SQL `namespace IS NULL AND identity_name = ? AND deleted_at IS NULL`. | One getDb, prepare, `.get(identityName)`. |
| `getScriptByIdentity`, non-null branch | `namespace = ? AND identity_name = ? AND deleted_at IS NULL`; no order/limit. | `.get(namespace, identityName)` in that order. |
| `getLegacyScriptByIdentityName`, queries77 | Delegates exactly to null namespace identity query. | Same one binding, no second getDb/read. |

Do not introduce `LIMIT 1`, a second ID projection binding, an ID validity filter, `IS NULL` for bound equality, a transaction, catch-to-null, event, clock or cache. Preserve the original namespace branch even for diagnostic undefined input: undefined uses the equality branch, not the legacy branch. Native placeholder binding is part of the proof, including missing/explicit undefined and container arguments.

Production consumers of ID lookup are `registerScriptsIpc.ts:322,340,362` and `UserScriptUpdateService.ts:154`. Identity/legacy lookup references are currently facade/README/tests only (`tests/db/userScriptIdentityRepository.test.ts`). Thus nullable identity outputs can be introduced in A7a without changing renderer or execution DTOs.

### A7a implementation outline and type boundary

This is a proposed design, not generated implementation:

1. Introduce a schema-derived raw read row from `typeof userScripts.$inferSelect`, overriding only the three timestamp types to the existing scalar number/null API types. Keep `id: string | null` inferred.
2. Select `{ ...getTableColumns(userScripts), created_at: raw, updated_at: raw, deleted_at: raw }` in original schema order. Overwriting existing object keys preserves their positions. Use the lifecycle-supplied handle and `createDrizzleClient` per call; a helper module may take the handle, matching `site/detail.ts`.
3. Implement exact point predicates with public Drizzle operators and bare `sql.placeholder` values, prepare, then get. Native execution remains synchronous and original errors propagate. No timestamp input is involved in these predicates.
4. Add a nullable mapped read DTO, e.g. `UserScriptRead`, and a raw nullable type. The minimal compatibility-preserving form is `Omit<UserScript, 'id'> & { id: string | null }`, with an analogous `Omit<UserScriptRow, 'id'>` mapper input; the new query helper's database row remains inferred from schema. This avoids rewriting the old27-field domain contract or breaking old string-row test fixtures solely to add nullability. Keep current `UserScript` string-ID output for equality-proven by-ID calls and still-unmigrated lists. Write input types must retain existing required/optional fields and defaults; they do not acquire nullable action IDs.
5. Mapper overloads should accept string-ID raw rows as `UserScript` and nullable raw rows as `UserScriptRead`, with a single nullable implementation preserving the current destructure/rest/append body. Derive raw/read types from schema where practical rather than adding another independently handwritten27-field interface. Freeze key order in tests before adjusting types.
6. `getScriptById`: no row returns null; otherwise capture `storedId = row.id`, throw a precise invariant error only for `storedId === null`, and map `{ ...row, id: storedId }`, following `site/crud.ts:25-31`. Do not replace it with input `id`, cast the column to string, add an ID projection placeholder, or use a truthiness test. Native text encoding can differ from the JS argument (e.g. lone surrogate).
7. Identity and legacy lookups return `UserScriptRead | null`, preserving an actual matched row whose ID is null. They must not apply the by-ID invariant or turn that row into no-match.
8. Export the read type from the facade and document that the list contract remains transitional until A7b. A7a does not claim to eliminate the known legacy list-ID lie across the whole domain.

Proposed files: new point-read helper under `electron/db/repositories/userScript/`, existing `queries.ts`, `types.ts`, `rowMapper.ts`, facade and README; permanent independent oracle/tests plus runner registration; parent-owned task/spec documentation. No shared/preload/renderer or product service edits should be necessary for this bounded slice, barring compiler-proven test/type adjustments.


### Required verification: finite A7a acceptance matrix

The following are required evidence proposals, **not tests already run by this researcher**.

| Area | Evidence to add/run |
| --- | --- |
| Independent oracle | Freeze original3 SELECT statements, legacy delegation, and mapper independently from baseline. Oracle must not import production mapper/query/schema. Compare complete raw27/mapped27 values and own key order. |
| Namespace and lookup semantics | Exact null/empty/local/case-sensitive namespaces; stable identity name versus edited display name; canonical and legacy same-name coexistence; missing/tombstoned rows; stored NULL ID returned from both identity branches; repeated NULL IDs with distinct legal identities; empty/whitespace/quoted/SQL-looking/Unicode/NUL/lone-surrogate strings. Keep frozen030 lookup indexes and predicates. Valid active identity matches are unique under those partial indexes, so there is no supported active-identity tie to resolve; tombstones may duplicate identities but remain filtered. Preserve no LIMIT/order and do not add a tie-break. Any duplicate-active-identity diagnostic requires altered indexes and must be labeled outside frozen030 guarantees. |
| Binding and evaluation | ID lookup1, legacy/null branch1, non-null identity2 in original order. One getDb/prepare/get. Preserve driver diagnostic behavior for undefined/null/number/BigInt/Buffer/array/object when deliberately crossing type boundary, without claiming those as supported API input. Prove provider/prepare/get same sentinel identity and no extra bind introduced by ID narrowing. |
| Full row and raw scalars | Every27-field shape including nullable metadata and unparsed JSON; created/updated/deleted raw zero/negative/fractional/extreme/TEXT/BLOB/int64 values, with active filters understood for deleted_at; defaultSafeIntegers verifies strict1n flags remain false. Do not add JSON.parse in this slice. |
| Mapper and narrowing | Point-ID invariant uses returned stored ID only and preserves empty string. Controlled impossible-null detail seam tests invariant ordering separately from reachable SQL equivalence. Identity NULL-ID rows survive. Mapper overloads and strict type assertions prove raw nullable/mapped nullable/by-ID string contracts without assertion casts. |
| Lifecycle/read-only behavior | Owned native handle, closed/reopened/reinitialized connection, caller transaction/savepoint visibility, query_only/read-only reads, missing-table/error propagation; no writes/clocks/events. Explicitly qualify changed-DDL projection behavior. Pure reads do not need a sprawling unrelated trigger/commit matrix. |
| Real runtime | Parent serializes execution on installed Electron43.4.0 / better-sqlite3 13.0.3 with fresh frozen030 synthetic fixtures. Tooling Node22.23.2 is not native runtime evidence. No ABI rebuild or user-profile DB. |
| Existing integration | Identity repository, runtime repository, existing repository/IPC code-view/editor/delete/update-service tests; retain existing row/privacy/security assertions. App and tests TypeScript, lint and required project verification/build, then feature and exact integration CI under parent's merge process. |

Negative controls should demonstrate the suite detects a Date decoder, changed strict boolean conversion, second ID binding/JS input substitution, lost namespace distinction, and dropped NULL identity row. Keep controls focused on realistic regressions.

Existing coverage worth retaining:

- `tests/db/userScriptIdentityRepository.test.ts:16,44,115`: editable display versus stable identity, local/legacy/canonical behavior and atomic rollback.
- `tests/db/userScriptIdentityMigration.test.ts`: migrated identity behavior.
- `tests/db/userScriptRuntimeRepository.test.ts:29`: metadata/values/resource/host/state round-trip and parent deletion cascade; one broad test, not a binding/lifecycle oracle.
- `tests/db/userScriptRuntimeMigration.test.ts`: child schema/migration coverage.
- `tests/db/repositories.test.ts:1167`: existing main script CRUD behavior.
- `tests/db/dataChangeNotifications.test.ts:206,245,263,307`: nested script writes, deferred-FK COMMIT failure, caught inner savepoint failure, failed/successful claims. These become especially important for later write slices.
- `tests/ipc/registerScriptsIpc.test.ts:57-672`: import resources/rollback, legacy claim, staleness, safe summaries, managed-file reuse/deletion, save/toggle input validation.
- `tests/scripts/userScriptService.test.ts`, `userScriptRuntime.test.ts`, `userScriptUpdateService.test.ts`, `userScriptImport.test.ts`, `userScriptRemoteInstaller.test.ts`, `userScriptRuntimeBridge.test.ts`, `userScriptMainWorldRuntime.test.ts`, `userScriptRuntimeProtocol.test.ts`, resource/network/host-broker tests: current consumer boundaries for A7b and later groups.
- `tests/electron/userScriptRuntimeSmoke.test.ts`: real execution/invalidation smoke, relevant when list/runtime behavior changes.

Runner gap confirmed in source: `tests/verify.mjs:21-76` explicitly lists userScriptRuntimeMigration/Repository at73-74, but **not userScriptIdentityRepository or userScriptIdentityMigration**. Full Vitest discovers them; focused DB suite does not explicitly include them. A7a should register its new focused tests and identity tests in the intended targeted runner instead of assuming `verify db` covers them. Parent chooses exact runner ownership/change as part of implementation.

For A7b, additionally prove visible repeated-null rows and action guards; exact Zod predicate parity with Unicode; first canonical/legacy import match and copy/stale behavior; retained file reference protection; explicit update summary counts/order; and the chosen execution-boundary effect with a NULL-ID row plus valid siblings. For later writes, add real trigger/conflict/FK/commit/changes notifications and getter/error-order tests specific to the changed operations rather than reusing read evidence.

### Related specs and task constraints

- `.trellis/workflow.md`: plan-before-code, persisted research, bounded execution and verification phases. Researcher does not alter task status or context manifests.
- `.trellis/spec/project/drizzle-adoption.md:55-87`: existing lifecycle owner; frozen030 schema; table-level nullable PKs; synchronous per-call wrapping; native notification/transaction boundary.
- `.trellis/spec/project/drizzle-adoption.md:155-176`: truthful nullable outputs and preservation of raw scalar behavior; do not replace stored native text with JS input.
- `.trellis/spec/project/drizzle-site-detail.md` and A6a implementation: complete explicit projection and impossible-null point-read invariant precedent; A6g list design/implementation supplies separate read DTO and consumer-boundary precedent.
- `.trellis/spec/backend/database.md`: Drizzle/main-process layer conventions; timestamp_ms describes storage/schema, while the later domain adoption contract governs raw legacy read equivalence.
- `.trellis/spec/backend/type-safety.md`: no non-null assertions, avoid any, infer types and declare public return contracts.
- `.trellis/spec/project/domain-rules.md:107-114`: script source only on explicit getCode capped4MiB, safe list/preview, managed editor paths, minimal permission prompt fields.
- `.trellis/tasks/09-17-phase-3-main-process/prd.md:34`: bounded query-builder migration and dynamic `.set(partial)` goal. Implementation must satisfy this together with observed native contracts; it is not evidence that direct set already preserves them.
- `.trellis/tasks/09-17-phase-3-main-process/design.md:968`: eventual services/user-script directory move is a later phase; do not mix it into A7a.

### External references and versions

No network documentation was needed. Version-specific claims above come from installed source; upstream URLs are orientation references:

- Drizzle ORM **0.45.4**, drizzle-kit **0.31.11**: <https://orm.drizzle.team/docs/select>, <https://orm.drizzle.team/docs/update>, <https://orm.drizzle.team/docs/insert>, <https://orm.drizzle.team/docs/sql>.
- Better-sqlite3 **13.0.3**, Electron **43.4.0**; actual project-native validation remains parent-owned. A6a's recorded native environment was Electron embedded Node24.18.1, ABI148, SQLite3.53.4; no native version execution was performed for this report.
- Zod **4.6.7**: installed code-point string-length check is documented by the A6g research and local implementation; <https://zod.dev/api>.
- Tooling context supplied by parent: Node **22.23.2**, pnpm **12.8.1**. Do not confuse compiler tooling with Electron's native runtime.

