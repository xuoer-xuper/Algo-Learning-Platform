# Research: A7b user-script lists and nullable-ID consumers

- Query: Design the two remaining user-script lists together with every nullable-ID consumer, recommending minimal concrete behavior and a finite acceptance matrix.
- Scope: Internal source/design research; builds on `a7-user-script-queries.md` rather than repeating the32-statement inventory.
- Date: 2026-12-04 (Asia/Shanghai).
- Active task: `.trellis/tasks/09-17-phase-3-main-process`, supplied explicitly by parent.
- Workspace: `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform` only.
- Status: **Proposed design for independent review, not A7b implementation GO.** A7a implementation/integration is a prerequisite. Parent reports A6g PR53 squash `bd64aa4` and exact integration CI `47290889425` green. No Git inspection was performed by this researcher.

## Findings

### Recommended scope and defaults

Migrate `getAllScripts()` and `getEnabledScripts()` as one slice, returning the A7a nullable `UserScriptRead[]` honestly. Preserve every selected row, all27 frozen030 fields, original ordering and mapper. Close the nullable-ID consequences in list IPC, renderer actions, execution snapshots, import matching/persistence, auto-update summaries and managed-file reference checks in the same slice.

Recommend the following explicit behavior corrections for review:

1. **Display all rows.** NULL IDs are visible, with a persistent explanation. Per-row configuration, toggle and delete controls are disabled whenever the unchanged scripts IPC ID schema would reject the ID. Handler guards prevent those calls too. Global import/folder/update actions stay available.
2. **NULL scripts do not acquire runtime authority.** Retain them in repository/service reads, but skip only `id === null` at runtime hydration and snapshot construction. Valid sibling scripts can then compile and execute. This changes existing behavior: a null ID currently throws before the per-script compilation catch and can abort the whole compiled catalog.
3. **Identity matching remains first-match.** A nullable canonical or legacy identity still wins exactly where it did before. Block updating that selected NULL-ID row; never fall through to a later row, legacy fallback or create. Local and remote users can choose a new local copy or cancel.
4. **Update summaries retain one result per list row.** A NULL-ID row produces `status: 'skipped'` with its actual nullable ID/name/versions, without state lookup, fetch or persistence. Count it in skipped, preserving order and the existing count formulas. Display skipped count after manual checking.
5. **All reference checks keep NULL rows.** Deleting/updating another script must retain a managed file still referenced by an active NULL-ID row.

These defaults need independent design acceptance and focused proof under the standing authorization. They do not require another routine user approval. A7b should not activate while A7a is still under implementation or integration verification.

### Exact read boundary and reuse from A7a

Source: `algo-electron/electron/db/repositories/userScript/queries.ts:5-30`; schema at `src/main/db/schema.ts:538-623`. Product/test paths below are relative to `algo-electron/` unless prefixed `.trellis/`.

| Read | Preserve |
| --- | --- |
| All | `SELECT * FROM user_scripts WHERE deleted_at IS NULL ORDER BY created_at ASC, id ASC`; one current handle, prepare, zero-argument all, then ordered mapping. |
| Enabled | Same ordering and active filter, with literal `enabled = 1`; still zero native bindings, not a new bound1. |

Use the accepted A7a schema-derived raw row/projection pattern:27 physical/schema columns, raw scalar overrides for created_at/updated_at/deleted_at, three numeric flags left for the unchanged strict mapper. Avoid duplicating27 handwritten fields. If A7a exposes a reusable projection/helper, share it without changing point-query behavior; if file ownership makes a separate list helper simpler, use the same public schema-derived pattern and prove key parity.

The mapper removes enabled/auto_update_enabled/noframes from the original raw order, spreads the other24 keys, then appends those3 booleans. Both raw27 and mapped27 key order are contractual. A7a's `UserScript`/`UserScriptRow` remain useful for string-ID point results and existing write fixtures. Lists now select the nullable overload explicitly if necessary (`map<UserScriptRead>` is a type-level choice); no input schema changes or new row parser.

All active list rows have deleted_at NULL. Non-null diagnostic deleted_at values prove exclusion, not returned scalar parity. A controlled materialization seam can separately verify the third timestamp decoder is bypassed. Created/updated diagnostic values can pass through actual native rows. Frozen030 identity uniqueness does not forbid multiple NULL IDs with different active identities. Rows with equal created_at and NULL IDs tie under the existing ORDER BY; compare the same native/index fixture and do not add a third ordering key.

Explicit projection promises frozen030 shape/order, not arbitrary added/missing/renamed/reordered DDL. Do not “repair” this boundary by changing the independent SELECT-star oracle or stripping extra raw keys.

### Types: widen reads, retain operation inputs

| Surface | Recommended exact change |
| --- | --- |
| Repository | `getAllScripts(): UserScriptRead[]`, `getEnabledScripts(): UserScriptRead[]`; reuse A7a `Omit<UserScript, 'id'> & { id: string | null }`. By-ID stays `UserScript | null`; identity reads stay A7a nullable. Mutation parameters/returns are untouched in A7b. |
| Safe list output | `userScriptRecordSchema.id` becomes `z.string().nullable()` (`src/shared/types/scripts.ts:11`). Keep name/site_ids_json/enabled/has_file and their existing types. Replace or align handwritten `UserScriptSummary.id` at `registerScriptsIpc.ts:65` with this shared output type. The mapper retains null and the same property order. |
| Preload/API | Existing `Promise<UserScriptRecord[]>` at `src/preload/index.ts:393` and `UserScriptManagerData.scripts` at `scriptsApi.ts:9` carry the wider shared type automatically. No new response parser or extra invocation. |
| Service cache | `UserScriptServiceDependencies.getEnabledScripts`, cached definitions, matching/snapshot returns and metadata helper inputs become `UserScriptRead` (`UserScriptService.ts:15,29,52,96,100,115,158,174`). Preserve the service's entire processing order and every current selection rule. |
| Execution | `UserScriptRuntimeScriptSnapshot.id`, runtime maps, commands, bridge authority and main-world descriptors stay string. A local type predicate may narrow `UserScriptRead` to `UserScript` with **only** `script.id !== null`; name/document it as non-null narrowing, not complete runtime/IPC validity. No `as`, non-null assertion or fabricated ID. |
| Import identities | `ExistingUserScriptIdentity.id` becomes `string | null` (`userScriptImport.ts:20`). `UserScriptImportDecision.existing` honestly carries that row. Identity namespace/name/version/file matching and copy behavior otherwise unchanged. |
| Update result | `userScriptUpdateResultSchema.scriptId` becomes `z.string().nullable()` (`shared/types/scripts.ts:89`). Production emits null only for the new skipped-list branch. Other result fields/status vocabulary stay unchanged; no new reason/error property on skipped rows is necessary. Test non-skipped results still have string IDs. |
| Still string | `checkScript(scriptId: string)`, all repository writes/child inputs, `PersistUserScriptInstallOptions`' eventual successful result (`Promise<string>`), installed result scriptId, `UserScriptCodeView` success scriptId, save/toggle/delete/getCode/openEditor inputs and script-site bindings. |
| Preview already nullable | `UserScriptInstallPreview.existingScriptId` is already string|null (`shared/types/scripts.ts:66`). `action === 'update' && existingScriptId === null` represents the unaddressable matching row; do not infer “new script” from null alone. No preview schema field is needed. |

Do not turn `UserScript` globally nullable and thereby widen by-ID/update/execution contracts. Read nullability is introduced only where reachable. A small main-only narrowing helper can be reused by runtime/update consumers if useful; it must not import renderer ID policy or become a repository filter.

### Keep the ID policies distinct

| Boundary | Existing rule / A7b treatment |
| --- | --- |
| Renderer script-ID operations | `src/shared/types/ipc/scripts.ts:18`: `z.string().max(200).regex(/\S/)`. Installed Zod4.6.7 counts Unicode code points. Reject null/empty/all-whitespace/over200 code points. Keep spaces surrounding real characters, controls, Unicode and lone surrogates as currently accepted. |
| Initial main-world compilation | `userScriptMainWorldRuntime.ts:150,953-963`: string, max200 **UTF-16 units**, trim-nonempty. A7b does not replace this with IPC policy. |
| Dynamic main-world candidates | `userScriptMainWorldRuntime.ts:533`: string, nonempty, max200 UTF-16 units. Its distinct whitespace behavior stays. |
| Runtime command IDs | `userScriptRuntimeProtocol.ts:349`: string UTF-16 length1..256. Do not widen to null or revalidate through IPC schema. |
| Installer/repository string IDs | No max200/trim validation in ordinary parent update binding. A7b NULL guard must not reject previously handled non-null string IDs during import/update. |
| Script-site selection | Each saved JSON element remains a nonempty string; no per-element200 bound. Stored string arrays have their existing runtime behavior. Preserve A6g binding rules. |

Recommend a pure `src/shared/user-script-id.ts` containing `isUserScriptId(value: unknown): value is string` for **IPC actions only**, plus `userScriptListKey`. Follow the existing `site-id.ts` code-point fast-path pattern but include `/\S/` and use a script-specific name. Reject nonstrings and UTF-16 length>400 cheaply; for the remaining strings, check max200 code points and `/\S/`. Do not import Drizzle/main code or reuse the wrong site/note/internal-page predicate. Leave the input schema declarations unchanged; parity tests bind the helper to all five relevant action schemas.

### Runtime: guard at hydration and snapshot, preserve service work

Current sequence is source-visible:

1. `UserScriptRuntime.refresh`63 increments generation, clears value/resource maps, calls `UserScriptService.refresh` inside try, then loops enabled snapshots. Finally notifies every generation listener even on failure.
2. `UserScriptService.refresh`56-93 clears its caches, loads script list, loads/filters sites, parses persisted rules/site binding JSON, may read code from file, parses metadata, then caches each admitted definition. It performs no script-ID validation.
3. Runtime71-99 passes every script ID to child list repositories and Map keys. Snapshot building153-198 emits ID and revision; catalog122 parses metadata before calling the builder.
4. `buildUserScriptCompiledCatalogPreload`39-45 feeds the full snapshot to `buildUserScriptMainWorldRuntime`. At150 its `requireString(script.id,...)` is **outside** the per-script try161. `userScriptRuntimeBridge.ts:109-142` catches build failure, attempts to remove the combined preload file and logs a catalog failure. Therefore a null ID can prevent valid siblings from using that catalog.

Recommended change:

- Widen the service read types only. Keep nullable definitions in its cache and results; preserve enabled-site loading, rule/file/metadata evaluation, exclusion and matching order. Do not guard in the repository or service loop merely to make downstream types compile.
- In runtime.refresh's existing `for` loop, before nextValues/listValues/listResources work, test only `script.id === null`. Log one scoped warning for that admitted null row (e.g. `userscript.runtime-script-id-missing`, `{ scriptName: script.name }`) and continue. No map key or child query is created for null. Keep valid-row order and the finally listener behavior.
- At the beginning of `buildScriptSnapshot`, before resource lookup/materialization/revision, repeat the same null guard and return `[]` without another warning. This protects both navigation and catalog snapshots, including calls before a runtime.refresh. Use type narrowing so remaining code still receives a string ID.
- Do not add a new filter to `getCatalogSnapshot`: its existing metadata parse remains before the builder call. Existing service/rule/file/metadata failures remain observable; the change is not a promise that malformed unrelated fields are repaired because ID is null.
- Keep `getNavigationSnapshot`'s noframes filtering before builder, all permission/resource/source-size checks, script revision construction, runtime generation and invalidation semantics. Existing non-null IDs, including invalid strings, reach their old validators unchanged.
- No nullable ID reaches snapshots, bridge allowedScripts/bootstrap IDs, compiled descriptors or GM value/network/menu/clipboard commands. There is no surrogate identity and no persistent enabled flag change. The stored checkbox may remain checked; visible copy must explain that this null row does not execute.

Before/after proof: with an enabled null row plus a valid script, old service caches both and the compiled build can fail completely; proposed runtime omits only null from authority/snapshots, so valid sibling compilation/execution succeeds. An empty/whitespace/overlong **string** is deliberately not cleaned by this guard and can still fail at its old validation boundary. Do not claim “all malformed IDs fail independently” or change the builder's current try boundary in A7b.

### Import matching: preserve the selected row, block only its update

`decideUserScriptImport`241-282 finds the first canonical identity by exact JSON tuple. `resolveUserScriptImportDecision`285-308 falls back to the first NULL-namespace same-name legacy row only when canonical is absent. Local IPC113-154 performs the same canonical/legacy decision. None filters on ID.

Preserve that algorithm and list order. Keep nullable IDs in the input identities. In particular:

- A canonical NULL-ID match blocks update even if a legacy string-ID row with the same identity name exists.
- When canonical is absent, the first legacy NULL-ID match remains selected; do not continue to another row.
- Tests may pass duplicate identity mock arrays to pin first-match behavior; actual frozen030 active partial indexes normally prevent same-branch duplicate identity rows.
- Copy mode still rewrites namespace with a fresh local UUID, and its own identity-collision check remains. Do not silently choose copy or reinterpret the null match as create.

Use consistent user-facing text for the blocked case, for example:

> 同身份脚本缺少 ID，无法更新；请另存为本地副本。

This reason concerns the selected stored row and does not expose script source, paths or network request material.

### Local import: copy/cancel after matching, before resource preparation

Current local import order (`registerScriptsIpc.ts:98-184`) is file chooser -> source read -> list/identity decision -> optional confirmation -> resource preparation -> managed-file/transaction persistence -> runtime refresh. For a null selected ID, update currently reaches native equality, changes0, then throws and performs cleanup.

Recommended minimal null-only branch at the **existing confirmation point**, after the full canonical/legacy decision:

- Show the same parent-owned native message box mechanism with the blocked reason and only `['另存为本地副本', '取消']`; default/cancel index1. This is product import UI, not an assistant permission request.
- Only response0 chooses existing copy flow (equivalent to old update-dialog response1); every other response cancels and returns null. Do not accidentally map response0 to the old update choice.
- Copy decision is rebuilt from the same complete identities, with mode copy. Set shouldClaimLegacy false and proceed with current resource preparation/persistence.
- Cancellation happens before any resource fetch, managed directory creation, database write, data event or runtime refresh. Source file reading and identity selection already happened, as in the current flow.
- Keep every normal string-ID version dialog label/default/cancel index and behavior unchanged (`getUserScriptImportConfirmationOptions:453-474`). Prefer a separate null-only helper/branch to preserve existing tests/API behavior. No update option should invite a guaranteed failure.

This is an explicit UI correction: the null update path previously offered a choice that failed later; it will now explain the limitation and offer the already-supported copy/cancel choices.

### Remote preview, confirm, installed result and error ordering

`UserScriptRemoteInstaller.prepare`84-155 still fetches source, resolves the full identity match, prepares resources and caches the preview. Preserve all those operations and stage expiry/capacity behavior; copy uses the same staged resources. `toPreview`199-228 already carries `action: 'update'` plus `existingScriptId: null` and installed version for this case.

Renderer `UserScriptInstallPage.tsx`:

- Compute blocked only as `preview?.action === 'update' && preview.existingScriptId === null`. Create/null preview is still a normal install.
- Display the persistent blocked reason near actions (existing `.script-install-boundary` styling can be reused), with an accessible description attached to the disabled install button.
- Disable install for busy **or blocked**; guard `finish('install')` before setting busy or calling IPC. Keep copy/cancel available when not busy. Recommend copy primary and disabled install secondary for this one case; normal risky-overwrite styling is unchanged.
- Keep preview metadata visible. Do not auto-close the page, auto-copy, consume staged data or relabel the selected match as absent.

Main `CONFIRM_REMOTE_INSTALL`218-296 remains authoritative:

1. Keep request/installer presence, in-flight guard, cancel branch and prepared lookup in their original order.
2. Re-read all rows, make copy/current canonical+legacy decision as today, and execute **all existing stale checks first**. A preview whose selected identity/action/ID/version/relation changed returns stale and clears staged preparation as before.
3. After that branch, immediately before install-validator calculation/persist, if `decision.action === 'update' && decision.existing?.id === null`, throw the blocked error. Do not use `!decision.existing?.id`; empty string is a different legacy value.
4. The existing finally removes the in-flight marker. Do not clear/consume the stage or registry on this blocked error; an ensuing copy or cancel may still use it. No new installed result/status is necessary; the page's existing catch displays the error if the UI guard is bypassed or races.
5. Copy/new/valid update success still returns `status: 'installed', scriptId: string`, consumes request/prepared data, and refreshes runtime exactly as today.

The null guard intentionally prevents a guaranteed failed write before file/transaction work. Preserving stale checks ahead of it means a previously null row now replaced by a valid row produces stale/refetch rather than an inaccurate “missing ID” failure. Existing partial fingerprint semantics for two different null matches are not broadened; neither can be updated under the guard.

### Installer defense and file cleanup

Direct callers can bypass IPC. Keep a defensive null guard **inside `persistScriptRecord`'s existing update branch** (`UserScriptInstaller.ts:98-134`), after current metadata/content construction and before choosing updateScriptWithLegacyClaim/updateScript:

```text
if action is update and existing is present:
    capture existing.id
    if exactly null: throw blocked-update error
    run existing claim/update with the narrowed string
    retain existing false-result error and return stored string ID
```

This placement deliberately retains the direct helper's current outer file-write and native-transaction structure (`persistUserScriptInstall:42-82`, `writeUserScriptImport:323-357`). Direct null attempts still stage/reuse content, enter the wrapper, fail, roll back and run cleanup. They stop before the old impossible native NULL update; no child resources/state, success event or runtime refresh is produced. A newly created destination is removed; an identical preexisting destination is retained. Keep `previousFilePath` evaluation, file content collision checks, source file preservation and ordinary false-update behavior.

Do not add an early universal installer guard before file preparation solely for convenience; it would unnecessarily change established cleanup/error precedence for direct callers. Local/remote admission provides the earlier user-visible block in their own flow.

No mutation API accepts nullable ID. The main installer result remains `Promise<string>`, and `if (!importedId)` semantics83 are not otherwise tightened or cleaned. Empty/non-null invalid strings keep their old behavior, including existing downstream validation/failure; that is outside the null correction.

Managed-file references remain full-list operations:

- Delete IPC371-373 checks every active surviving row's non-null file path; keep null-ID references.
- Installer183-188 excludes the current updated string ID, then checks all other truthy file paths. `null !== updatedScriptId` is true, so a null row still protects its path.
- Preserve managed-directory/artifact checks, source-file exemption, tombstone filtering, lstat/symlink behavior and cleanup catch handling. Do not route these operations through a runtime/valid-ID subset.

### Auto-update scheduling and summary semantics

Current `checkAll`112-129 loads all rows once, then either skips using `shouldCheck`142 or calls `checkScript(script.id)`. Force bypasses due-state gating. `checkScriptOnce`153-165 binds the ID; native equality with null finds no row and produces a skipped result with empty name/null versions. When auto-update/URLs disallow checking, existing `toResult`415 already leaks nullable IDs despite its declared string type.

Recommended branch at the **top of each existing checkAll iteration**, before shouldCheck:

- If ID is exactly null, append `toResult(script, 'skipped')` using actual name/version and continue.
- A local null-only type predicate can narrow the remaining row to `UserScript`, preserving the current shouldCheck/checkScript implementation and valid-row order without casts or a globally filtered list.
- Let `toResult` accept the nullable read shape (or overload string/read input) since it reads ID/name/version only. Keep internal checkScript string arguments and existing dedup Map behavior.
- Null branch performs no getUpdateState/getScriptById/fetch/markChecking/markAvailable/markError/persist/clock/onUpdated operation. It does not write error/update-state for an unaddressable row.
- One result per input row; repeated null IDs remain distinct positions. No Set/Map dedup, filtering or change in sequential checking.
- Preserve existing count formulas: checked = results not skipped, updated/current/skipped/failed count their statuses. `results.length` equals all active list rows; the summary does not pretend null rows were checked or failed.
- Shared result ID becomes nullable as described above; all fields in the skipped record remain present in the existing shape and no `error` field is added. `toResult` preserves actual previousVersion/version rather than replacing them with null.

Renderer manual summary at `UserScriptManager.tsx:118-120` should include skipped count, e.g. `已检查 X 个脚本，更新 Y 个，跳过 Z 个，失败 W 个。`. It does not imply every skipped row is missing an ID; auto-update-disabled/not-due scripts still skip normally. The list's persistent null-row reason explains that specific limitation. Automatic scheduler can skip silently as other ineligible rows already do; no repeated modal or new background notification.

This is a bounded correction: for null auto-updatable rows the former redundant child/point queries and empty-name result are replaced with a no-side-effect skipped result from the list. All non-null rows keep URL validation, force/due rules, HTTP validators, errors, clock usage, dedup/finally behavior and update/install transactions unchanged.

### Renderer rows, keys, labels and action guards

Sources: `UserScriptList.tsx:81-119`, `UserScriptManager.tsx:26,44-107,158-179,189-196`, existing generic native buttons in `src/components/ui/Button.tsx:8,37`.

Recommended row behavior:

- Keep all rows and exact supplied order. Stored enabled still drives checked/off presentation; do not synthesize enabled=false for a null ID.
- Derive actionable from the script IPC helper, separately from `script.id === null` explanatory state. Use two clear messages:
  - NULL: `脚本 ID 缺失，当前不会执行或检查更新，也无法配置、启停或移除；可重新导入并另存为本地副本。`
  - Other rejected ID: `脚本 ID 无效，无法配置、启停或移除。`
- Put the reason in normal wrapping text in the name cell, outside the existing single-line ellipsis span. It is persistent, not only a disabled-button tooltip. Use useId plus row index for DOM description IDs, never raw IDs, and reference the reason with aria-describedby on controls/row. Checkbox receives an accessible action name tied to the script name; trash retains its required title/label.
- Disable checkbox/config/trash when not actionable. Each callback also checks the same helper; disabled markup alone is not a type or safety boundary. Do not switch to clickable row wrappers or break table semantics.
- `userScriptListKey(id,index)` should return `JSON.stringify(id === null ? ['anonymous-user-script', index] : ['user-script-id', id])`. Distinguish repeated null positions and literal/key-shaped IDs. These are render keys only and never sent to IPC. Null positions have no stable identity across arbitrary refetch/reorder; do not claim otherwise or add identity fields to the safe summary just for keys.

Manager guards (retain existing state/request ordering for valid IDs):

1. `handleEdit(UserScriptRecord)` checks helper **before** changing editing/name/selection/code loading/request counters or getCode. Invalid direct callback sets a clear error or returns without action; recommend showing the same reason, while no editor/code request is opened. Store a string-ID narrowed editing row (`Omit<UserScriptRecord, 'id'> & { id: string }`) if useful, preserving fields.
2. Save and open-editor capture/check editing ID again before IPC. Do not broaden scriptsApi input types. Valid read-only source/error behavior and codeRequestRef stale-result suppression remain.
3. Toggle checks helper before mutation/refetch. Delete-request handler checks helper before setting pendingDeleteId; replace bare `setPendingDeleteId` callback. Confirmation captures/clears pending state in the current order and checks helper before actual delete. No null or rejected string reaches the API even via stale/injected callbacks.
4. Import-by-result `id` and `.find(s.id === id)` remain string-ID matching; normal newly imported copy opens the editor. Global folder/import/check-updates remain available. Existing checkUpdates busy guard stays.

`UserScriptEditor` does not perform script-ID operations itself; its `script.has_file` view and site binding UI can keep the widened shared read prop if manager guarantees its operation callbacks. Avoid changing site selection, stored selectedSiteIds, or editor rendering solely to use a different type name. Minimal local CSS in `src/styles/scripts.css` should make reasons wrap and remain visible at narrow widths; retain existing design tokens and scroll/table layout.

### Finite acceptance matrix

Use permanent tests; no throwaway prototype is required just to repeat established SELECT patterns. The parent owns native/UI execution and CI serialization. None of the following was executed by this researcher.

| Area | Required evidence |
| --- | --- |
| Independent list oracle | Freeze original2 SELECTs and original mapper independently with provenance. Compare raw27/mapped27 values, own keys/order/descriptors, zero native arguments and ordered rows. No import of production mapper/schema in oracle. Keep all/ enabled exact active predicates and both ORDER BY terms. |
| Storage/filter/order | Empty/multiple rows; active/tombstone; multiple null IDs with distinct unique identities; equal created_at/NULL ties under frozen indexes; empty/literal/whitespace/Unicode IDs; enabled0/1/2/negative/text affinity and safe-integer1n strict mapping. No ID filter, extra bind, sort or limit. |
| Raw data/lifecycle | Created/updated zero/fractional/extreme/TEXT/BLOB/int64 diagnostics; deleted_at null output/non-null exclusion, separate decoder seam; all metadata JSON remains raw at repository. One getDb/prepare/all; original sentinels, readonly/query_only, transaction/savepoint visibility, close/reinit; no query writes/clocks/events. Negative controls catch Date/flag conversion, hidden-null filter and bound enabled1. |
| Output/input split | Shared list and update result accept nullable IDs, reject nonstring/non-null values. By-ID, successful getCode/install, all action/write/child inputs stay string. No new output parser, fields, source/path leak or input-schema widening. Check preload and manager inferred return types. |
| IPC action predicate | Helper parity with save/toggle/getCode/openEditor/delete schemas over null, empty, all-whitespace, leading/trailing whitespace, controls, quoted/key-shaped strings, 200/201 code points, astral UTF-16 boundaries, combining marks and lone surrogates. Explicit tests show runtime UTF-16 rule is distinct and unchanged. |
| Service preservation | Nullable script remains in service snapshot/matches when rules allow; rule parsing, file read fallback, site binding precedence, excluded/noframes handling and cache reset on errors unchanged. No repository/service-wide ID filter. |
| Runtime correction | Service returns multiple null rows plus valid siblings. Refresh never invokes child reads with null and creates no null map authority; one warning per admitted null row per refresh; generation/finally listeners unchanged. Catalog/navigation omit null only; valid sibling executes/has working GM authority. Source-only direct catalog null input still demonstrates old builder validation boundary, not a newly moved try. String empty/whitespace/overlong diagnostic policy remains unchanged. |
| Import first-match | Canonical NULL-ID row plus same-name valid legacy row stays canonical selected; no create/legacy fallback. Absent canonical selects first legacy null; duplicate mock arrays pin first-match without claiming supported duplicate-active DDL. Copy remains fresh local namespace with auto-update disabled. |
| Local null dialog | Exact copy/cancel buttons/default/cancel, selected row retained, cancel or unknown response causes no resource/filesystem write/DB/event/refresh; copy follows normal verified-resource/native transaction path. All existing normal version-dialog tests remain. |
| Remote null preview | Update/null preview retains identity/version/metadata, safe fields only. Create/null remains installable. Blocked install is visibly described/disabled and finish guard makes no IPC call; copy/cancel still work and normal styling/flow remains. |
| Main remote authority | Bypass UI with current blocked preview: matching occurs, then stale checks, then missing-ID rejection before validators/files/DB; stage/registry retained, in-flight marker cleared, later copy succeeds. Null->valid and valid->null changes first return stale/refetch. Existing expiry/concurrency/cancel/consume behavior passes. |
| Installer/file failures | Direct null update fails at guard in update branch, never calls mutation/child state; outer transaction and staging cleanup still run. New destination removed, identical reused destination retained, original source untouched. Ordinary false update/failed claim and resource verification/rollback tests stay. |
| Managed references | Delete valid script sharing file with active null survivor retains file. Valid import replacement retains old file referenced by null survivor. No filtering/reinterpretation of tombstones or paths; normal unreferenced cleanup still occurs. |
| Update summaries | Both force modes and auto-update on/off/URL absent/due combinations; each null row produces actual-name/version skipped result at original position, null ID, no error property. No state/detail/fetch/marks/clock/persist/onUpdated for null. Valid sibling checks normally; results length/count formulas exact; manual UI shows skipped count. |
| Rendered manager | Multiple null rows, literal 'null'/key-shaped IDs and each rejection boundary are all visible with unique render keys and accessible wrapping reasons. Disabled controls/forged callbacks issue no getCode/save/toggle/delete/editor calls. Valid IPC IDs, including astral/code-point cases and permitted whitespace/controls, keep callbacks. Valid string row identity survives reorder; anonymous positional limitation is tested/documented. |
| Integration | Existing script service/runtime/import/update/IPC/security/file suites, A7a point/native suites, focused new component/schema tests, full app/test typechecks/lint and required all/build gates. Parent-run actual wide/narrow UI and execution smoke, then featureCI/tested merge tree/exact integrationCI before advancement. |

Keep scope proportional: pure list SELECT proof does not need a new full mutation trigger matrix. Existing import/transaction rollback tests remain essential because consumer guards touch those paths. New tests should detect actual incorrect outcomes (wrong matched row, missing file, null authority, swallowed sibling execution), not simply mirror conditional implementation.

### Existing tests and harnesses to extend

- `tests/db/site-list-reads.test.ts`, `site-list-oracle.ts`, `site-list-native.test.ts`: exact read/materialization/lifecycle/negative-control harness precedent. Adapt semantics; site lists include tombstones whereas script lists do not.
- A7a new point tests/runner registration (in progress): reuse raw27 field expectations carefully; freeze independent list SQL/mapper rather than import production for both sides.
- `tests/scripts/userScriptService.test.ts`, `userScriptRuntime.test.ts:58,250`: matching/cache and hydration/generation failure behavior.
- `tests/scripts/userScriptRuntimeBridge.test.ts`, `userScriptMainWorldRuntime.test.ts`, `userscriptBootstrapPreloadModule.test.ts`, `tests/electron/userScriptRuntimeSmoke.test.ts`: catalog/authority and actual preload execution. Add a meaningful valid-sibling/null-row scenario at the appropriate layer instead of weakening initial compiler validation.
- `tests/scripts/userScriptImport.test.ts:54,154,197`: identity decisions and new/reused-file cleanup; extend pure selection tests with nullable existing rows.
- `tests/ipc/registerScriptsIpc.test.ts:213,262,297,391,418,509,533,572`: remote concurrency/staleness, safe summaries, shared files, normal configuration retention, cancelled claims, source preservation and version dialogs. Use valid frozen030 seeding of NULL IDs with unique identities.
- `tests/scripts/userScriptRemoteInstaller.test.ts:32`: prepared safe preview and resources; ensure null update preview remains distinguishable from create.
- `tests/scripts/userScriptUpdateService.test.ts:77,186`: validators and due scheduling; add mixed nullable list result/side-effect proof rather than changing all old fixtures to nullable.
- `tests/components/site-list-reads.test.tsx`: existing manager mocks, DataRefreshProvider and disabled-state/accessibility patterns. A new script-ID-focused component file avoids mixing site-ID and script-ID policies.
- `tests/components/dataRefreshSurfaces.test.tsx:105,124`: remote install stale-preview/lifecycle regressions; add or neighbor a dedicated blocked-install component test.
- `tests/shared/site-id.test.ts`: source-of-truth schema predicate parity and tagged-key collision patterns; create a script-specific helper test.
- `tests/ui/site-read-actions.pw.spec.ts:280`, `rendererScreenshots.pw.spec.ts`: actual scripts route setup and wide/narrow layout harness. Add targeted script-row/blocked-preview checks and screenshots without treating fixture UI as native repository evidence.
- `tests/db/dataChangeNotifications.test.ts:206,245,263,307`: existing real commit/rollback/notification boundaries must continue passing. No new success notification for skipped/blocked null actions.
- `tests/verify.mjs`: parent/implementation owner registers focused DB/native entries as needed; A7a already addresses the identity test listing gap. Do not run concurrent native/UI suites from workers.

### Smallest coherent ownership split after approval

These are proposed responsibility boundaries, not permission to spawn additional workers now:

| Owner | Files/responsibility |
| --- | --- |
| Main/data implementer | Repository list helper/queries/types/facade/README; `src/shared/types/scripts.ts`; `registerScriptsIpc.ts`; `UserScriptService.ts`, `UserScriptRuntime.ts`, `userScriptImport.ts`, `UserScriptInstaller.ts`, `UserScriptUpdateService.ts`; `UserScriptRemoteInstaller.ts` only for type propagation if needed. Own relevant DB/main/runtime/import/update tests and native test source/runner registrations. Keep A7a point implementation intact. |
| Renderer implementer | Pure `src/shared/user-script-id.ts`; scripts List/Manager/InstallPage and minimal CSS; scriptsApi/preload annotations only if compiler requires them (coordinate shared-file ownership first); schema-parity/component/UI test sources. Do not change main input schemas or service execution policy. |
| Parent | Final contract/spec/task/manifests, cross-owner reconciliation, independent design/implementation review, serialized native/UI acceptance, Git/push/PR/merge and exact integrationCI. |

One main owner keeps the list/null/import/auto-update chain coherent and avoids concurrent edits to IPC. One frontend owner uses agreed output types/reasons. A separate runtime persistence migration or repair task is not part of this split. Shared wire schema has exactly one owner.

### Files found, related specs and references

Full domain inventory is in `a7-user-script-queries.md`. New A7b-specific source evidence is cited above; especially:

- `electron/scripts/userScriptRuntimeBridge.ts:109-142` proves a compilation failure affects the combined preload file, not just a per-script rejection list.
- `electron/scripts/userScriptMainWorldRuntime.ts:149-161,953-963` proves validation precedes the per-script catch and uses UTF-16/trim semantics.
- `src/features/scripts/UserScriptInstallPage.tsx:52-72,88-96,201-222` exposes the exact guard/disabled/copy/error display locations.
- `electron/scripts/UserScriptRemoteInstaller.ts:199-228` already provides the sufficient action/null-ID distinction; no new preview flag is needed.
- `src/components/ui/Button.tsx:8,37` forwards native disabled/aria props; no custom UI primitive is required.
- `src/styles/scripts.css:144-183,425` supplies existing name cell and installation-boundary styling; new reasons need wrapping rather than name ellipsis.
- `.trellis/spec/project/drizzle-user-script-detail.md`: A7a accepted raw27/mapped27 and string/read split; this report follows it and waits for its integration acceptance.
- `.trellis/spec/project/drizzle-adoption.md`, `drizzle-site-lists.md`, `drizzle-notes-reads.md`: frozen schema, lifecycle/no decoder, honest output/null-only boundary, exact per-surface action rules, anonymous render key precedents.
- `.trellis/spec/project/domain-rules.md:107-114`: no list/preview source/path exposure; getCode cap4MiB, managed editor and permission prompt limits.
- `.trellis/spec/frontend/components.md`, `ipc-electron.md`, `react-pitfalls.md`: native semantic controls, typed preload facade, existing refresh subscriptions and stable state behavior.
- `.trellis/spec/backend/database.md`, `type-safety.md`: main-only DB access, public Drizzle pattern, inferred row types, no assertion-based null removal.
- `.trellis/workflow.md`: persisted design/review/implementation/verification sequencing. Research has not changed phase/task state.

No network lookup was needed. Dependency conclusions reuse installed source evidence from the A7 inventory: Drizzle ORM0.45.4, drizzle-kit0.31.11, Zod4.6.7; current parent/native target Electron43.4.0 and better-sqlite3 13.0.3. Upstream orientation: <https://orm.drizzle.team/docs/select>, <https://zod.dev/api>, <https://www.electronjs.org/docs/latest/api/dialog>. Native message-box button mapping/default IDs above rely on the project's existing mechanism and must be exercised by its tests; no live dialog was opened during research.

## Caveats / Not Found

- This file is the only new output owned/written for this follow-up. No product/test/spec/config/Git/profile/database file was changed, no test/compiler/native/UI process run, and no agent spawned. `implement.jsonl`/`check.jsonl` were not loaded.
- The runtime per-null skip, copy/cancel admission, early auto-update skip and disabled actions are **proposed bounded behavior corrections**, not a claim of old equivalence. Independent review should accept or adjust the specified locations/outcomes before implementation. All have concrete defaults above; no unbounded user product question is currently necessary.
- NULL guard placement intentionally preserves service rule/file/metadata errors. A malformed non-null ID or unrelated bad field may still fail its existing operation. Fixing every invalid stored record is not this slice.
- Child repository nullable own IDs/enums/BLOB decoders and native parent mutations remain future migrations; A7b must not opportunistically rewrite them.
- Public updated/current/error result schema becomes nullable by a minimal field widening, although implementation only emits null for skipped rows. Tests enforce the producer invariant; a discriminated output-schema redesign is unnecessary for this slice.
- Anonymous UI keys are positional; indistinguishable null rows cannot gain durable identity without a new output/storage contract. No such contract is proposed.
- A7a files may change while this research is read. Reuse its final integrated type/helper names and preserve its acceptance tests; this report specifies behavior rather than requiring a competing naming refactor.
