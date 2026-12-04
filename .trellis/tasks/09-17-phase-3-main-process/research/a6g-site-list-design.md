# Research: A6g Site List Reads and Nullable Consumers

- Query: Design the smallest coherent migration of `getAllSites` and `getEnabledSites`, including truthful nullable output IDs, safe consumer adaptation, implementation ownership, and a finite verification matrix.
- Scope: Internal source and locally installed dependency source; no execution of product code, tests, native processes, or Git operations.
- Date: 2026-12-04 (Asia/Shanghai)
- Active task: `.trellis/tasks/09-17-phase-3-main-process`.
- Checkout: `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`.
- Path convention: Product paths below are relative to `algo-electron/` unless prefixed `.trellis/`.

## Findings

### Recommendation and acceptance boundary

Implement **both list queries in one A6g slice**, with a distinct nullable read DTO and the consumer adaptations below. The two queries share the same mapper and output shape; splitting them would retain a knowingly false output API and repeat the same type/security work. The migration is still small at the SQL layer: two synchronous list reads, with no schema or mutation changes.

Preserve every database row, its exact ID, query order, strict numeric booleans, raw scalar decoding, JSON behavior, and exception behavior. Separately identify the bounded consumer corrections: disable operations whose existing input contract rejects the returned ID; stop nullable-ID credential operations after first-match selection; and suppress only a config-pattern problem identity whose platform would be null. These corrections are not claims of SQL-only equivalence.

User authorization already covers implementation, testing, push, merge, and progression. A parent-owned independent design review is the next engineering check; this report does not introduce another user approval requirement. No product changes are made by this researcher.

### Current query and mapper contracts

| Source | Observed contract |
| --- | --- |
| `electron/db/repositories/site/crud.ts:12` | `getAllSites`: acquire `getDb`, prepare `SELECT * FROM site_configs ORDER BY is_builtin DESC, name ASC`, native `.all()` with zero arguments, then map all rows. |
| `electron/db/repositories/site/crud.ts:20` | `getEnabledSites`: `WHERE enabled = 1 ORDER BY name ASC`; `1` is a SQL literal and native `.all()` has zero arguments. No deleted-row predicate. |
| `src/main/db/schema.ts:364` | `site_configs.id` is nullable `text('id')` with a table-level primary key. Repeated NULL IDs are valid. The existing enabled index can affect native tie order; add no secondary ordering. |
| `electron/db/repositories/site/detail.ts:6` | Existing explicit-handle detail helper provides a 16-column inferred projection with all three timestamps overridden by raw SQL expressions. |
| `electron/db/repositories/site/types.ts:46` | Mapper emits exactly 13 own keys in order, including optional properties whose value is undefined. It parses JSON in field order and does not catch malformed JSON. |
| `electron/db/repositories/site/crud.ts:28` | Detail equality narrows only the stored non-null ID, then calls the mapper. It remains string-output and must retain its invariant/error placement. |

The 16 frozen030 columns are `id`, `name`, `domains_json`, `home_url`, `enabled`, `problem_url_patterns_json`, `submit_url_patterns_json`, `cookie_policy`, `adapter`, `is_builtin`, `created_at`, `updated_at`, `deleted_at`, `login_url_patterns_json`, `login_username_selectors_json`, and `login_password_selectors_json`.

The mapped own-key order is `id`, `name`, `domains`, `homeUrl`, `enabled`, `problemUrlPatterns`, `submitUrlPatterns`, `loginUrlPatterns`, `loginUsernameSelectors`, `loginPasswordSelectors`, `cookiePolicy`, `adapter`, `isBuiltin`.

`enabled` and `isBuiltin` use `=== 1`, including under native safe-integer diagnostics. Required domains always go through JSON.parse; optional JSON parses only when its raw value is truthy. Parsed arrays retain string elements, including empty strings, duplicates, and original order; nonarrays produce empty arrays. `cookiePolicy` and `adapter` use nullish-to-undefined conversion and retain empty strings. No row-level catch, normalization, or runtime output parser is allowed.

### Proposed query and type design

Create `electron/db/repositories/site/lists.ts` with two public helpers accepting the existing `Database.Database` handle: `listAllSiteRows(db)` and `listEnabledSiteRows(db)`. Use `createDrizzleClient(db).select(siteColumns).from(siteConfigs)`, then the exact existing ordering and one `.prepare().all()`.

Use the established raw projection pattern from `detail.ts`: spread `getTableColumns(siteConfigs)`, override `created_at` and `updated_at` with `sql<number>` expressions and `deleted_at` with `sql<number | null>`. All three overrides matter even though the service mapper discards these fields. Do not introduce a Date decoder for discarded TEXT/BLOB/bigint/out-of-Date diagnostic values. The TypeScript timestamp annotations describe the production contract, not runtime coercion.

Keep the enabled predicate parameter-free, e.g. `` sql`${siteConfigs.enabled} = 1` ``. Ordinary `eq(column, 1)` adds a binding and does not preserve the zero-argument native call contract. Use `desc(siteConfigs.is_builtin), asc(siteConfigs.name)` for all sites and only `asc(siteConfigs.name)` for enabled sites. Do not add caching, clocks, transaction wrappers, notifications, filtering, LIMIT, or new handles.

In `crud.ts`, keep `getDb()` at its current position, call the new helper, and apply the unchanged mapper body after the rows have materialized. Leave detail, writes, seed orchestration, and import validation alone.

Use a read/write type split:

1. Keep `siteConfigRecordSchema` and `SiteConfigRecord` string-ID contracts for detail/create/import/conflicts. Add `siteConfigReadRecordSchema = siteConfigRecordSchema.extend({ id: z.string().nullable() })` and infer `SiteConfigReadRecord`. No runtime parse is added to list handlers.
2. Keep the existing string `SiteConfigData` and `SiteConfigRow` contracts. Add `SiteConfigReadData` for the nullable read result, preferably an alias of the shared `SiteConfigReadRecord`; add `SiteConfigReadRow = Omit<SiteConfigRow, 'id'> & { id: string | null }`.
3. Give `rowToSite` a string-row overload returning `SiteConfigData` and a nullable-row overload returning `SiteConfigReadData`; implement it with the nullable row/result and its unchanged object-literal body. This avoids a generic mapper, assertions, fake SQL string inference, input-ID substitution, and avoidable changes to frozen string-row oracles.
4. Both list functions and `SitesExportData.sites` return the new read type. Re-export it through `siteRepository.ts`. `getSiteById`, create/update/import payloads and conflict types stay string-only.
5. Change only preload `sites.getAll` and settings `loadSites` to read arrays. `getById`, create, and confirm-import inputs stay unchanged. Include the direct scripts API consumer described below.

The detail-only A6a spec deliberately froze mapper/types and excluded lists. Parent should document this new list-scoped overload/read DTO boundary in an A6g spec, without treating A6a as authorization for arbitrary mapper refactoring.

### Action-specific identifier policies

There must not be a universal `Boolean(id)`, trimmed ID, or common 200-character rule imposed on every consumer.

| Action boundary | Current acceptance | Required adaptation |
| --- | --- | --- |
| Sites getById/toggle/delete IPC | `z.string().min(1).max(200)` (`src/shared/types/ipc/sites.ts:24,88-92`) | UI action predicate must match 1..200 Unicode code points; no trim/control-character restriction. Guard callbacks as well as disabled controls. |
| Cookie site-summary IPC | Same 1..200 code-point string (`src/shared/types/ipc/cookies.ts:16-20`) | Skip invalid per-row cookie calls; retain the row and explain that its state cannot be queried. |
| Credential list IPC | Same optional 1..200 code-point string (`src/shared/types/ipc/credentials.ts:23`) | Preserve the existing intentional no-argument global masked-summary read. Do not manufacture nullable per-site calls. |
| Internal Vault list | Omitted/undefined means all credentials; a supplied identifier must be a string, trim-nonempty, and <=512 UTF-16 units (`credentialVaultCore.ts:127,331`) | After selecting the first matching site, return false only for null before calling Vault. Existing empty/whitespace/overlong strings continue to the existing Vault rejection. Never map null to undefined. |
| Script site binding save | Each JSON array element is a string with `.length !== 0`, unique; no individual 200 limit or trimming (`registerScriptsIpc.ts:484-503`) | Disable selection only for null/empty IDs. Keep whitespace, controls, long nonempty strings eligible. Whole `site_ids_json` text still has its existing 8192-code-point route limit. |
| Parser config-pattern identity | API requires string platform but legacy null could leak at runtime (`parsers/configPattern.ts:6,58`) | Permit every existing string ID, including empty; suppress only the null-ID config-pattern branch. |

Installed Zod is 4.6.7. Its actual max/min checks count code points (`node_modules/zod/src/v4/core/checks.ts:570,615`), not JavaScript `.length`. The existing `src/shared/note-id.ts:2` is a matching implementation precedent: reject nonstring/empty/>400 UTF-16 units, otherwise accept <=200 units or `Array.from(value).length <= 200`. A site-specific helper may use this pattern for sites/cookies; do not import a note helper into the site domain or reuse this stricter predicate for scripts or internal Vault. Include astral characters and lone surrogates in parity tests.

### Credentials: preserve first-match selection

`autofillPolicy.ts:24-48` matches enabled/HTTPS/domain/login URL policy and returns the site's ID without identity validation. `autofillServiceCore.ts:155-160` returns the first policy match in list order. Capture uses `.find(...)` with the same matching result (`CredentialCaptureService.ts:91-95`). A nullable matching ID currently reaches the real Vault, is rejected, and stops the operation.

**Do not filter null-ID sites in the common policy, the autofill loop, or capture's `.find()`.** With overlapping domains this would select a later site and change which credentials are used. The nullable row must still win the first-match search; then the operation stops without a vault call, secret access, prompt, or second search.

Concretely:

- Change only the policy's internal matching input/result to allow `string | null`. `CredentialAutofillTarget` is used only in this matching/core path; its `siteId` can honestly become nullable, while selection request, pending capture, and fill payload IDs remain strings.
- Autofill: preserve resolution catch, generation increment, and the existing no-target filled-key clearing. Add the null-ID guard after the existing `!target` branch and before `listCredentials`, capture a local string ID, and retain all later revalidation. Do not treat null as no target and clear a previously filled key: legacy Vault rejection returns false without that clearing.
- Capture: retain first `.find`, input checks, generation increment and window lookup order. Immediately before the existing `vault.list`, capture `site.id`, return false if null, and use the narrowed local string for list/prompt/pending. This keeps lifecycle effects close to the old rejected-Vault path.
- Do not add validation for empty/whitespace/over512 strings here. Their existing validation remains at Vault. No external action DTO becomes nullable.
- `CredentialAutofillService.ts:54` and capture already infer `getSites` from the repository; they mainly need the matching/core dependency type to accept the new read DTO.

The renderer's existing `loadCredentialSummaries()` call is a deliberate global masked-summary fetch. Retain it once and associate summaries by strict `credential.siteId === site.id`. A nullable site cannot match a string credential site ID. Do not create an accidental `list(undefined)` call per nullable row.

### Parsers and downstream identity

`parsers/enabledSites.ts:25-34` chooses the first enabled domain match, independent of identity. Widen only `EnabledSiteConfig.id` and preserve that ordering, existing URL checks, and failure fallbacks.

Both `getAdapterForUrl` and `parseUrl` compute `site.adapter || site.id` (`parsers/registry.ts:49,69`). Preserve `||`, including its empty-string semantics. For null adapter IDs, guard only direct `Map<string>.get`/runtime registry lookup; still call the existing runtime URL fallback. A null-ID site with an explicit adapter or a matching runtime URL adapter can still parse normally. Never search the next matching site.

Only the final `parseConfigUrl(url, site.id, ...)` branch requires a non-null ID. Otherwise return null after normal adapter attempts. This is a documented correction: `configPattern.ts:58` currently returns a null `platform` at runtime despite the string type.

Downstream guard coverage is incomplete: `TrackingService.ts:69-78` asks `getSiteById(identity.platform)` and rejects a missing site; however `CoachOrchestrator.ts:423-468` creates keys and uses `identity.platform` directly, and `ProblemSessionTracker.ts:334-414` opens sessions/resolves problem IDs without an ID guard. Propagating nullable `ProblemIdentity.platform` would unnecessarily widen tracking/coach/submission contracts. Stop the invalid config identity at the parser boundary and prove the remaining adapter routes still work.

### Runtime user scripts

`electron/scripts/UserScriptService.ts:16,46,61,193` reads enabled sites, retains its current `.filter(site => site.enabled)`, and performs strict equality between string script bindings and candidate IDs. Change dependency/cache/helper types to the new read DTO only. Null never equals a string binding; no new filter or fallback is needed. Keep cache refresh, rule parsing, explicit binding precedence, URL matching, and existing handling of stored empty string bindings unchanged.

Do not broaden persisted script bindings to nullable arrays. The runtime parser accepts arrays of strings, including empty strings, whereas the IPC save path rejects an empty element; preserve that existing distinction for old stored data.

### Three renderer consumers, row identity, and export

The list is consumed by **three** views, including the script manager omitted by older prechecks.

| Consumer and source | Minimal adaptation |
| --- | --- |
| `SiteManagementPanel.tsx:41,201-240` | Read DTO for displayed rows; preserve all rows. Guard and disable toggle/delete for IDs rejected by the sites IPC predicate. Show persistent accessible Chinese explanatory text. Guard deletion confirmation too; it must never call with a null/invalid ID. Import preview/confirmation types remain string. |
| `CredentialsPage.tsx:26,74-91,177-183` | Read DTO in state. Keep the existing single global credential summary read. Replace the cookie result Map keyed by ID with per-row result positions so repeated null rows retain their association. Run cookie calls only for eligible site IDs and show an unavailable explanation, not the inaccurate claim that no cookies exist. URL-only login navigation stays available. |
| `features/scripts/scriptsApi.ts:17`, `types.ts:5`, `UserScriptEditor.tsx:111-129` | The API calls `window.api.sites.getAll` directly; widen `ScriptSite.id` only while preserving its existing optional name/homeUrl contract. Retain all rows; null/empty IDs get disabled checkboxes, visible explanation, and an onChange guard. `selectedSiteIds`, manager callbacks, and save payload remain strings. Do not silently clean stored selections or impose the site IPC 200 limit. `UserScriptList` strict equality remains valid. |

For React keys use an explicitly tagged string-ID key for every non-null ID, e.g. `JSON.stringify(['site-id', id])`, and a separately tagged position for null rows, e.g. `JSON.stringify(['anonymous-site', index])`. This avoids collisions between null rows and real strings such as `'null'` or `'anonymous-site'`. A small shared pure key helper can serve all three views. Do not fabricate IDs, project rowid, or use a fabricated key as an IPC argument. There is no stable unique tuple for identical anonymous rows; null-row keys are positional and may change on sorting/refetch. State this limitation rather than claiming stable anonymous identity.

Export currently returns `{ version: 2, exportedAt: nowMillis(), sites: getAllSites() }` (`site/importExport.ts:8-12`). Existing runtime exports null IDs. Widen its output type, retain all rows, count, version, and clock-before-list evaluation. `parseImportedSite` requires a string ID (`types.ts:74-90`), so v1/v2 import skips null-ID exported records today. Preserve and explicitly document this non-lossless edge; do not claim round-trip recovery, change format/version, fabricate IDs, or hide rows. Confirm-import remains string-only with its existing built-in overwrite checks and lookup order.

### Proposed file ownership

Parent implements this coherently after independent design review. The following groups describe scope, not an instruction to start additional workers.

| Responsibility | Proposed files |
| --- | --- |
| Query and read DTO | New `electron/db/repositories/site/lists.ts`; `site/crud.ts`, `site/types.ts`, `siteRepository.ts`; `src/shared/types/sites.ts`; `src/preload/index.ts`; `src/features/settings/settingsApi.ts`. |
| Credentials | `electron/credentials/autofill/autofillPolicy.ts`, `autofillServiceCore.ts`, `CredentialCaptureService.ts`; wrapper service only if inference requires it. |
| Parser and runtime script types | `electron/parsers/enabledSites.ts`, `registry.ts`; `electron/scripts/UserScriptService.ts`. No change to `ProblemIdentity`, `parseConfigUrl`, or binding input schemas is needed. |
| Renderer | New site-specific ID/key helper(s) under `src/shared/`; `SiteManagementPanel.tsx`, `CredentialsPage.tsx`; scripts `types.ts`, `UserScriptEditor.tsx` and direct API type annotations if needed; minimal local styles only for existing-layout explanatory/disabled state. |
| Evidence | New independent list SQL/mapper oracle and focused list tests; focused consumer/UI tests; register them with the existing test runners where necessary. Retain existing site-detail/write/seed and security suites. |
| Documentation | Parent-owned A6g executable contract/spec and affected package README/type comments; current task design/verification/continuation records. Researcher writes only this file. |

No changes are required to schema/migrations, create/update/toggle/delete/seed semantics, import validators, IPC channel/security admission, credential encryption or selection protocol, stored script binding shape, or parser identity shape.

### Finite verification matrix

The parent owns native execution and all tests. This is a proposed matrix, not completed evidence.

| Area | Required proof |
| --- | --- |
| Independent oracle | Freeze original two SQL statements and mapper independently from the accepted baseline; do not import the production mapper into the oracle. Parent records baseline provenance. Existing string-row oracle types should remain valid via the mapper overload design. |
| Actual native runtime | Run through project Electron 43.4.0 / better-sqlite3 13.0.3 against fresh synthetic frozen030 fixtures. No alternate native rebuild/runtime or released user profile. |
| Projection and values | Compare raw16 and mapped13 complete shapes, own keys/order/undefined, all three raw time columns (number/TEXT/BLOB/bigint diagnostics), strict booleans, all optional JSON fields, nullish/empty text, nonarray JSON, malformed field/row precedence. |
| Query semantics | Empty and ordinary data; repeated null, empty, whitespace, quoted/literal IDs; tombstones; enabled flags 0/1/2/negative and safe-integer 1n; native ties under same frozen indexes; multiple overlapping domain rows. Both exact SQL orderings, no extra predicate/limit. |
| Lifecycle and errors | One existing-handle acquisition/prepare/all per call, zero native all arguments. Native prepare/step sentinels propagate; no Date decoder. Closed/reinitialized connection, read-only/query_only, active transaction/savepoint visibility, no writes/clocks/notifications. Missing-table and relevant-column failures with the same frozen030 projection acceptance boundary as A6a. A large unrelated trigger/commit matrix is unnecessary for these pure reads. |
| Type and input boundary | Nullable shared read schema accepts null and rejects numeric IDs. Detail/create/import remain string-only. Keep getById invariant tests; do not widen input schemas or add a list output parser. |
| Credentials | First null-ID domain/login match followed by valid match returns false without any null/undefined Vault call, later-site credential access, prompt, or fill. Preserve generation and filled-key behavior. Valid-first match works; empty/whitespace/overlong string rejection stays in Vault. Capture revalidation/expiration and existing security scenarios pass. |
| Parser | Null-ID explicit adapter and runtime URL fallback still work. Null config-pattern identity returns null and does not continue to another site. Empty string identity behavior remains. No null platform reaches coach/session routes through this path. |
| Script runtime | String binding strict equality/null nonmatch, enabled filter/cache behavior and stored empty bindings retain old results. Binding save remains string/nonempty and unique with existing whole-JSON limit. |
| Export/import | Null records retained in exported JSON/count/version; clock evaluated before list. Existing v1/v2 import skips null records and preserves string conflicts/builtin checks; no round-trip claim. |
| Three rendered views | Repeated null rows plus literal `'null'`, empty, whitespace, 200/201 code-point IDs, astral and lone surrogate values. Distinct rendered keys, no rejected IPC from disabled actions, correct eligible actions, per-row cookie results, URL-only login retained, script-specific eligibility, keyboard/accessibility and refresh-order behavior. |
| Integration | Existing focused site/IPC/credential/security/parser/script suites plus new meaningful tests; full app and test TypeScript checks, lint, parent-serialized DB/all/build checks and hosted CI. Actual wide/narrow UI checks should cover new explanatory text and disabled controls. |

Do not treat every diagnostic edge as new supported API input. Runtime value equivalence and public-input policy are separate checks. Keep existing checks; allow narrowly justified observer/type changes only when the implementation proves they are needed, not a blanket test exemption.

## Files Found and Related Specifications

- `.trellis/workflow.md` — persistence, phase routing, scoped implementation, and verification workflow.
- `.trellis/spec/project/drizzle-adoption.md` — frozen030 source of truth, native proof, explicit projection/raw scalar conventions, prior nullable read/action slices.
- `.trellis/spec/project/drizzle-site-detail.md` — A6a detail contract; lines 13-15 explicitly exclude lists/type/consumer widening, lines 42-77 define raw projection/mapping and nullable credential hazard.
- `.trellis/spec/project/drizzle-notes-reads.md` — precedent for read/create type separation, exact input-based UI eligibility, visible disabled reasons, positional anonymous keys.
- `.trellis/spec/project/domain-rules.md` — current domain contracts to preserve.
- `.trellis/spec/guides/cross-layer-thinking-guide.md` — trace database/shared/preload/renderer/service boundaries rather than stopping at a local assertion removal.
- `.trellis/tasks/09-17-phase-3-main-process/research/a6a-site-reads.md` — initial list/detail source inventory.
- `.trellis/tasks/09-17-phase-3-main-process/research/a6e-site-remaining-precheck.md:171` — previous deferred-list hazards; this report extends it to the scripts renderer and exact action policies.
- `electron/db/repositories/site/{crud,detail,types,importExport}.ts` — native list query, migrated detail projection, mapper/input contracts, export/import orchestration.
- `src/shared/types/{sites,ipc/sites,ipc/cookies,ipc/credentials,ipc/scripts}.ts` — distinct wire output/input schemas and actual bounds.
- `src/preload/index.ts:367`, `src/features/settings/settingsApi.ts:80`, `src/features/scripts/scriptsApi.ts:17` — actual output type propagation paths.
- `electron/credentials/autofill/{autofillPolicy,autofillServiceCore,CredentialAutofillService}.ts`, `CredentialCaptureService.ts`, `credentialVaultCore.ts` — ordered credential matching, lifecycle, and optional Vault scope.
- `electron/parsers/{enabledSites,registry,configPattern}.ts`, `electron/adapters/registry.ts` — ordered selection, adapter fallback and invalid config identity source.
- `electron/tracking/TrackingService.ts:69`, `electron/coach/CoachOrchestrator.ts:423`, `ProblemSessionTracker.ts:334` — downstream guard comparison.
- `electron/scripts/UserScriptService.ts`, `electron/ipc/registerScriptsIpc.ts:484` — stored binding runtime versus user save rules.
- `src/features/settings/{SiteManagementPanel,CredentialsPage}.tsx`, `src/features/scripts/types.ts`, `src/features/scripts/{UserScriptEditor,UserScriptList,UserScriptManager}.tsx` — all three rendered list consumers and action propagation.

## External References and Versions

No network documentation was needed. Conclusions about dependencies are based on the installed source, with upstream reference URLs supplied for orientation only:

- Drizzle ORM **0.45.4**, `node_modules/drizzle-orm/better-sqlite3/session.js:59-109`: prepared `all` fills parameters, invokes native raw all with spread arguments, then maps fields. Upstream: <https://orm.drizzle.team/docs/select> and <https://orm.drizzle.team/docs/rqb#prepared-statements>.
- Zod **4.6.7**, local package metadata and `src/v4/core/checks.ts:570,615`: max/min string length checks count Unicode code points. Upstream: <https://zod.dev/api>.
- `package.json`: Electron **43.4.0**, better-sqlite3 **13.0.3**, React **19.2.8**, pnpm **12.8.1**. Runtime test environment must use the project's actual native runner; this source research did not execute it.

## Caveats / Not Found

- This is source research and a proposed design, not a tested implementation or acceptance record. Parent must record independent review and actual verification before merging.
- No Git commands, native process launches, product edits, migrations, compiler runs, or released-profile access occurred in this research work.
- An explicit 16-column projection has the already-documented frozen030 boundary: malformed schemas missing a discarded column can fail where `SELECT *` once succeeded. Do not overclaim equivalence for arbitrary changed DDL.
- Anonymous list rows have no durable UI identity; positional keys distinguish them within a render but cannot preserve identity through arbitrary reorderings.
- Export/import remains non-lossless for preexisting null-ID rows; null is preserved in export and skipped by existing import validation.
- No unresolved product preference requires a fresh user question. The explicit consumer corrections, especially null config identity suppression and first-match credential stopping, need engineering review and tests within the authorized slice.
