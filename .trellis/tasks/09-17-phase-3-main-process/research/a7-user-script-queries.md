# Research: A7 user-script repository migration

- Query: Identify the next coherent repository migration after A6g; inventory user-script reads/writes, nullable rows, consumers, installed Drizzle support, observable contracts, and required verification.
- Scope: Internal source research plus installed dependency implementation; no implementation or execution proof.
- Date: 2026-12-04 (Asia/Shanghai).
- Workspace: `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`.
- Active task: `.trellis/tasks/09-17-phase-3-main-process` (explicit parent dispatch).
- Baseline supplied by parent: A6g `36efdfb97f954ab0ec31fba0e1e412c259415ff4`, branch `codex/drizzle-site-lists`. Parent owns PR53 and its feature/integration CI. No Git command was used to independently inspect or alter this state.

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

### A7b list consumers: complete closure and open design decisions

This subsection supports the next design review. It must not be treated as an already accepted product behavior change.

| Consumer | Current behavior and required design consideration |
| --- | --- |
| List IPC/shared DTO | `registerScriptsIpc.ts:65-70,79,420-427` projects only ID/name/enabled/site_ids_json/has_file. `src/shared/types/scripts.ts:11-21` assumes string ID. Both should honestly accept nullable read IDs if lists migrate. Retain every row; never expose source or absolute path in the list, and do not introduce an output parser. |
| Renderer list/actions | `UserScriptList.tsx:81-119` keys and invokes actions with raw ID. Manager44/89/100/159/189 sends get-code/save/toggle/open-editor/delete. Keep rows visible and action callback inputs string. Design disabled actions plus persistent accessible explanation for IDs rejected by the actual script IPC predicate; handler/confirmation guards also needed. Use tagged real-ID keys and separately tagged positional null-row keys, with the same anonymous-row reorder caveat as A6g. |
| Actual action-ID predicate | `src/shared/types/ipc/scripts.ts:18` is `z.string().max(200).regex(/\S/)`. Installed Zod4.6.7 counts code points for max. Whitespace around a non-whitespace character is allowed; controls are not generally forbidden. Do not reuse site/note/internal-page predicates or silently tighten Unicode acceptance. File/code management APIs continue accepting strings under their current input schema. |
| Runtime service | `UserScriptService.ts:60-88` first loads both lists, parses match/site rules, may read the file, parses metadata, then caches rows. It does not check script IDs. Keeping the nullable service read type alone would carry null into runtime maps and snapshots. Cache reset/error/file-read order matters if a new guard is placed here. |
| Runtime maps/snapshots | `UserScriptRuntime.ts:71-99` uses script ID as Map key and as child-repository input; snapshots122/185 carry the ID. `scriptRevision`203 assumes string. String snapshot/protocol/GM authority types should not casually become nullable. A candidate correction is to stop only NULL-ID rows at a chosen execution boundary while retaining list visibility; its exact placement and effects require independent design review. |
| Important catalog failure | `userScriptCompiledCatalog.ts:39-45` feeds snapshots into `buildUserScriptMainWorldRuntime`. That builder calls `requireString(script.id, 'script.id', 200)` at `userScriptMainWorldRuntime.ts:150` **before** its per-script try at161. A null ID can reject the whole catalog, not merely that script. Do not claim existing graceful per-row suppression. A candidate null-row guard would therefore change valid-sibling execution and needs explicit tests and documented acceptance. |
| Distinct execution validation | Main-world initial IDs use requireString with a200 UTF-16 bound/trim-nonempty semantics; dynamic candidate checks533 use nonempty/length200. Runtime command IDs use string UTF-16 length1..256 (`userScriptRuntimeProtocol.ts:349`). These are distinct from renderer IPC code-point max200. Nullability work must not silently unify or broaden these existing policies. |
| Import identity selection | `userScriptImport.ts:260-282` keeps the first exact canonical identity match. `resolveUserScriptImportDecision:285-308` attempts first legacy same-name match only if no canonical. `registerScriptsIpc.ts:113-169,238-270` maps list rows to that identity DTO. **Retain nullable rows during matching.** Filtering first can change update to create, choose legacy incorrectly, change copy conflicts, or bypass the first match. Widen existing identity ID honestly, then handle failure at an appropriate operation boundary. |
| Install persistence | `UserScriptInstaller.ts:125-134` calls update/legacy-claim then throws `User script update failed` if false. Runtime NULL bound equality currently produces no successful update, and the surrounding `runUserScriptTransaction` plus `writeUserScriptImport` cleanup handles failure. A candidate explicit null guard must preserve canonical/legacy selection, transaction/resource/event and newly-created-versus-reused-file cleanup behavior. Decide placement with proof, not by filtering import input. Copy should remain available. |
| Remote previews/staleness | `UserScriptRemoteInstaller` retains nullable `existingScriptId` in its preview already; `action` distinguishes create/update. `registerScriptsIpc.ts:263-270` compares identity/action/id/version/relation before persistence. Null may mean a matched unaddressable row or no existing row, so preserve action/matching evidence and do not use ID-null alone to reinterpret the decision. |
| Auto-updates | `UserScriptUpdateService.ts:112-150` passes list IDs into scheduling and state queries; force=true bypasses state gating. `checkScriptOnce:154` uses the point getter and mutation methods. `toResult:415` and shared result schema89 currently assume string IDs. A candidate null-row skipped result requires nullable read-result ID and explicit accounting behavior; filtering would change counts/order. It also changes when state/fetch/clock dependencies run. Review before selecting that policy. |
| Managed-file references | Delete IPC371 and installer183 inspect all surviving file paths. NULL-ID rows can still reference a file and must remain in those checks. Do not narrow/filter a shared list helper used for cleanup, or a live file could be removed. |
| Site bindings | Stored string-array matching in service193 and save validation in IPC484 are distinct from script ID validity. Keep the A6g site-binding behavior and string payloads; null script ID work must not change binding acceptance. |

An acceptable A7b plan should name the consumer correction precisely, show first-match/copy/error consequences, retain string action/execution inputs, and prove valid rows still work. No unresolved user preference is needed to prepare that review under standing authorization, but this researcher has not chosen or implemented the final policy.

### Main mutation inventory and observable ordering

| Function / source | Binding, sequencing, result and notification contract |
| --- | --- |
| `createScript`, mutations7 | getDb -> UUID -> clock -> namespace/identity/auto-update derivation -> prepare -> remaining field getters -> run26 binds -> unconditional `emitDataChanged(['scripts'])` -> UUID. Namespace supplied branch reads getter twice. Identity defaults with `?? data.name`; auto-update defaults according to local namespace. Metadata arrays use `?? '[]'`, URLs `?? null`, run_at document-idle; file_path/site_ids use `|| null`; flags use truthiness. deleted_at is literal NULL. |
| `updateScript`, mutations66 | getDb -> clock -> fixed sequential field checks/getters -> if no fields return true (no prepare/write/event) -> append now and ID -> prepare -> run -> changes>0 event -> second changes read return. Each provided field is read once for undefined check and again for value; getters may change or throw. Bound ID equality includes active-only predicate. |
| `toggleScript`, mutations177 | Delegates to `updateScript(id, { enabled })`; inherits getDb/clock/change/event behavior. |
| `deleteScript`, mutations181 | Physical `DELETE ... WHERE id = ?`, includes tombstones; one bind; no clock; changes gates event/result; FK cascades child tables. Do not add active-only filter or replace with soft delete. |
| `claimLegacyScriptIdentity`, mutations188 | `namespace.startsWith('local:')` returns false before getDb. Otherwise prepare `UPDATE OR IGNORE` before clock; binds namespace, now, ID; predicates ID equality/namespace IS NULL/active. Conflict is native ignore; changes gate result/event. |
| `updateScriptWithLegacyClaim`, mutations211 | Same early local return. getDb and native transaction construction occur outside catch. Callback prepares ordinary claim UPDATE before first clock, requires changes===1; then gathers imported-content fields, rejects empty changes, second clock, prepares dynamic update, binds values+now+ID+namespace, requires changes===1, emits once. `withDataChangeTransaction(() => transaction())` is inside catch-to-false. Preserve construction/commit/savepoint/rollback distinction. |
| `runUserScriptTransaction`, mutations330 | Existing native transaction inside notification scope; preserve real commit and nested savepoints. No switch to an independently managed Drizzle transaction is needed. |

Dynamic update source order (`mutations.ts:73-155`):

```text
name, description, version, match_urls_json,
include_rules_json, exclude_rules_json, exclude_match_rules_json,
grant_json, connect_json, noframes, run_at,
update_url, download_url, last_install_url, antifeature_json, icon_url,
code, file_path, site_ids_json, enabled, auto_update_enabled,
updated_at, [WHERE] id
```

Legacy-claim content update uses the corresponding order **excluding name, site_ids_json, enabled, auto_update_enabled**, then timestamp/ID/namespace (`mutations.ts:235-317`). Preserve the exact SET target subset for UPDATE OF triggers; do not rewrite every field or merge a full current row.

Create's INSERT column/binding order (`mutations.ts:17-60`) also differs from schema physical order. An ordinary Drizzle values object is not enough to preserve it. Statement preparation currently occurs before most input property evaluation, so prebuilding a values object can alter which failure wins.

### Runtime repository inventory and nullable child rows

`userScriptRuntimeRepository.ts` contains four logically separable persistence groups. It should not be pulled into the first point-read slice merely because its filename shares a prefix.

| Group | Existing statements / behavior |
| --- | --- |
| Values,84-159 | set: validate script/key, serialize JSON, getDb, clock, SELECT stored ID by two binds; existing UPDATE(value_json,updated_at,id) and unconditional event/return existing ID; else UUID INSERT6 and event. get: whole row by script/key,2 binds, parse JSON after fetch. list: whole rows by script,1 bind, order value_key ASC, sequential parse mapping. delete:2 binds, changes-gated boolean/event. Six prepare sites. |
| Resources,161-262 | Validate script/key/source and declarationOrder before getDb/clock; SELECT stored ID by script/kind/key,3 binds. Buffer construction and fixed field getters follow SELECT. Existing UPDATE9 binds; insert13 binds after UUID; unconditional event/return ID for both. list optional truthy-kind branch uses2 binds/order declaration_order,id; no-kind uses1/order kind,declaration_order,id. delete by script returns count with conditional event. replace validates once, deletes then loops upsert; no own transaction. Six prepare sites. |
| Host permissions,264-353 | grant validates script and trims/lowercases host, getDb/clock, SELECT ID2; existing UPDATE granted_at and literal revoked_at NULL by ID2 or UUID INSERT4 with literal last_used/revoked NULL; unconditional event. revoke/mark-used prepare before evaluating clock and host normalization, bind time,script,host, active-only, changes gated. has prepares SELECT1 before normalizing host,2 binds then Boolean(row). list active rows/order host ASC,1 bind. Seven prepare sites. |
| Update state,355-405 | get whole row by script ID1, missing -> null. upsert validates script, calls get getter, captures clock, reacquires getDb, prepares INSERT9 with ON CONFLICT(script_id) DO UPDATE all8 non-key columns; input getters evaluated after prepare. Undefined keeps `current ?? fallback`; explicit null overwrites. Unconditional event. Two prepare sites. |

Key schema/type issues:

- Child own IDs in values/resources/permissions are nullable table PKs despite handwritten `id: string` (`runtimeRepository.ts:10,23,52`; `schema.ts:625,652,723`). Matching a non-null child `script_id` or unique compound key does not prove child own ID is non-null.
- The set/upsert/grant helpers can encounter `existing.id === null`: native `WHERE id = NULL` is a real no-op, yet the function currently emits and returns null at runtime. Future truthful return types must not replace that with insert, IS NULL update, early silent success, or cast. Runtime/installer callers usually ignore these IDs, but trace every return consumer when implementing.
- Child `script_id` is non-null for those three tables; `user_script_update_state.script_id` is nullable PK/FK (`schema.ts:701`). Its point equality can support the A6a-style impossible-null invariant if retaining string result ID, not a general table assertion.
- Resource kind/encoding and update status have CHECKs but are plain text in the current Drizzle schema. Inference yields string, while handwritten APIs promise narrow literal unions. Do not use unsound SQL generics/casts merely to keep them narrow. A future slice should separately choose honest read string types or a justified validation/narrowing boundary, preserving diagnostics.
- Every timestamp field needs raw output handling: values created/updated; resources fetched/created/updated; permissions granted/last_used/revoked; state last_checked/next_check/updated. The resource BLOB buffer column also decodes: installed `SQLiteBlobBuffer.mapFromDriverValue` returns Buffer unchanged but otherwise runs Buffer.from. Native actual Buffer values work; raw TEXT/number diagnostics can change behavior. Explicit raw BLOB projection is a candidate for preserving whole-row behavior.
- `normalizeValue`407 removes `value_json`, spreads other fields, appends parsed `value`. Preserve JSON.parse input/error and list row precedence; no catch-to-empty. `serializeJson`412 intentionally rejects undefined and propagates circular/BigInt serialization errors before getDb.
- `requireNonEmpty`418 checks trim-nonempty but returns the original string. Only host normalization425 actually trims/lowercases. Get/list/delete methods generally do not apply that validation. Do not normalize all IDs/keys as part of migration.

### Installed Drizzle public API evidence and write blockers

The installed source is Drizzle ORM **0.45.4**, not an assumed current upstream API.

| Source | Finding and consequence |
| --- | --- |
| `node_modules/drizzle-orm/better-sqlite3/session.js:22-35,69-106` | Prepares on supplied native handle. Prepared run spreads filled params to native run; selected get/all use native raw-array reads then field mapping. No wrapping of native errors in these methods. Preserve this public prepared path and observe actual native calls in tests. |
| `node_modules/drizzle-orm/sql/sql.js:361-374` | Bare Placeholder returns supplied value; Param-wrapped Placeholder applies column encoder. Presence of an explicitly undefined property is different from missing placeholder. Use the established bare placeholder route to retain native diagnostic values/timing where required. |
| `node_modules/drizzle-orm/sqlite-core/columns/integer.js:65-76` | Timestamp decoder creates Date; input encoder calls getTime. Raw projection/parameter decisions are necessary for old scalar behavior. |
| `node_modules/drizzle-orm/sqlite-core/columns/integer.js:95-99` | Boolean decoder uses `Number(value) === 1`, unlike old mapper strict comparison; do not change these schema integers to boolean mode. |
| `node_modules/drizzle-orm/utils.js:83-94` | mapUpdateSet enumerates values/getters, removes undefined, wraps non-SQL/non-column values in column Params, throws if no entries. `.set(data)` changes legacy field getter access/order and empty-update behavior. |
| `node_modules/drizzle-orm/sqlite-core/dialect.js:65-82` | buildUpdateSet iterates **schema column order**, not supplied object insertion order. Direct dynamic set changes binding order. |
| `node_modules/drizzle-orm/sqlite-core/dialect.js:84-103` and `query-builders/update.js:15-182` | Public update builder emits ordinary `UPDATE`; no `.orIgnore()`/UPDATE conflict action is present in the inspected implementation. Do not mutate internal config or patch generated SQL to insert OR IGNORE. |
| `node_modules/drizzle-orm/sqlite-core/query-builders/insert.js:17-31`, `dialect.js:336-388` | Insert values evaluation maps supplied keys, but emitted column/value order is schema order and undefined values acquire defaults/null. That is not createScript's current order or native binding of an explicit undefined argument. |
| `node_modules/drizzle-orm/sqlite-core/query-builders/insert.js:79-134` | Public ON CONFLICT DO NOTHING/DO UPDATE exists for INSERT. This is not an equivalent replacement for UPDATE OR IGNORE (NOT NULL/CHECK/trigger conflict behavior differs). |
| `electron/db/repositories/site/update.ts:25-75` | Existing CTE SELECT placeholders carry native bind order while schema-order SET reads named scalar subqueries. Adaptation to dynamic subsets may be viable after proof; retain original property checks/clock and only selected SET targets. |

For ordinary dynamic updates, a CTE value-carrier plus public `.set(partial)` is a credible candidate. It needs native tests for selected-column trigger behavior, nullable/undefined values, getters, WHERE values, no-op case, and failure ordering before acceptance. For create, the related site-create technique is a starting point, but26 bindings and late getters need an exact candidate rather than assumption.

For `claimLegacyScriptIdentity`, retain native SQL until a public approach proves equivalent or a clearly recorded native exception is reviewed. Catching a regular UPDATE constraint failure is not equivalent to native IGNORE, particularly for triggers and NOT NULL/CHECK/FK behavior. Existing approved site seed exceptions are specific to those statements and do not automatically cover this one. This issue does not require delaying point reads or asking the user a routine new permission question.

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

## Caveats / Not Found

- This report is source research and a recommended boundary; no A7 implementation, compiler run, native test, UI test, prototype, or merge acceptance occurred here.
- Write scope was only this active task's `research/` directory. No product/test/spec/config file, original `D:/Algo-Learning-Platform` worktree, Git state, user profile or database was changed. `implement.jsonl` and `check.jsonl` were not loaded; no new agent was spawned.
- Existing main list/row types and child stored-ID return types remain known inaccurate legacy contracts until their respective slices. A7a must document that transitional boundary rather than claim domain-wide nullable closure.
- A7b's execution behavior and nullable update-result policy are candidate corrections requiring independent design review and native/consumer proof. The important first-match import rule is already evident; preserving it is mandatory for equivalence.
- No public UPDATE OR IGNORE builder exists in the inspected Drizzle0.45.4 implementation. That is source evidence for a later write decision, not a tested proof that every imaginable public construction is impossible.
- Explicit schema projections preserve frozen030 columns, not arbitrary externally altered schemas or extra SELECT-star properties. Diagnostic storage tests are useful regression probes, not expanded supported application inputs.
- Parent should carry this report into the next branch only after verifying A6g feature/integration status, then review/implement A7a with permanent evidence. No further routine user confirmation is required by these findings.
