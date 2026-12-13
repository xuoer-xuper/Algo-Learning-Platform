# A7b User-Script Lists: Independent Design Review

- Date: 2026-12-04 (Asia/Shanghai).
- Active task: `.trellis/tasks/09-17-phase-3-main-process`.
- Reviewed proposal: `research/a7b-user-script-lists-design.md`.
- Checkout: `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`.
- Review scope: source inspection and design review only. Product/test/spec/task
  state and Git operations belong to the parent or other assigned owners.

## Decision

**GO for the bounded design, with no blocking design finding.** Activate A7b only
after A7a has completed its independent review, required verification, merge and
exact integration CI. This review does not establish that prerequisite as met.
The parent should record the accepted boundary in the governing spec before
implementation; the concrete clauses below capture the proposed corrections
without requiring another product decision or a throwaway prototype.

The two list migrations and their nullable-ID consumers form a coherent slice.
Changing only the list return type would leave reachable null rows crossing
string-only execution, import, update and renderer boundaries. The proposal
addresses those consumers while preserving the full stored list and existing
identity selection. Its runtime omissions, blocked update choices and early
update skips are deliberate behavior corrections, not old-behavior equivalence.

No additional feature, generic ID framework, schema migration, mutation rewrite,
new preview field or new IPC status is required. Child repository migrations and
general repair of malformed non-null IDs remain outside this approval.

## Independently verified source boundaries

Paths in this section are relative to `algo-electron/`. Anchors describe the
reviewed A7a worktree and can move during implementation.

| Boundary | Source evidence and review conclusion |
| --- | --- |
| Ordered list reads | `electron/db/repositories/userScript/queries.ts:6` and `:20` use two zero-argument SELECT-star lists, active `deleted_at IS NULL`, `created_at ASC, id ASC`, and literal `enabled = 1` for the enabled list. There is no existing ID filter. Preserve both ORDER BY terms and native ties; never synthesize a third key. |
| Raw projection and mapper | `electron/db/repositories/userScript/detail.ts:6` and `:16` establish A7a's schema-derived raw row and three raw timestamp projections. A7a's governing `drizzle-user-script-detail.md` requires raw27 and mapped27 key/value order and the unchanged strict flag mapper. Reuse that pattern without changing point-query semantics. Explicit projection remains a frozen030 promise, not arbitrary DDL equivalence. |
| Safe list output | `electron/ipc/registerScriptsIpc.ts:79` maps the complete list; `:420` emits only id/name/enabled/site_ids_json/has_file. `src/shared/types/scripts.ts:11`, `src/preload/index.ts:393` and `src/features/scripts/scriptsApi.ts:9` carry the shared list output. Nullable ID propagation needs no additional invocation, source field or path field. |
| Service work and consumers | `electron/scripts/UserScriptService.ts:56` performs cache reset, enabled-site loading, persisted rule/binding parsing, file fallback and metadata parsing before caching definitions. `:96`, `:100` return those definitions. Repository-wide searches found runtime as the production consumer of the snapshot/matching APIs; `getMatchingScripts` has no additional production caller. Widen these read types without adding an ID filter to the service. |
| Runtime hydration and snapshots | `electron/scripts/UserScriptRuntime.ts:63` increments generation, clears maps, refreshes service, then hydrates child values/resources; `:101` notifies listeners in finally. `:111` filters noframes before snapshot construction; `:122` parses metadata before the builder. A null-only skip inside the hydration loop and at `buildScriptSnapshot:153`, before materialization/revision, fits the existing structure. |
| Actual runtime failure boundary | `electron/scripts/userScriptMainWorldRuntime.ts:149` validates each ID before the per-script try at `:161`; `requireString:953` uses UTF-16 length and trim. `electron/scripts/userScriptRuntimeBridge.ts:109` builds the combined catalog and its catch at `:133` removes the compiled preload file. The proposed runtime omission can prevent a null row from blocking valid siblings; moving the compiler try boundary is unnecessary and unapproved. |
| Identity selection | `electron/scripts/userScriptImport.ts:241` uses first canonical match; `:285` falls back to the first legacy match only when canonical is absent. `electron/ipc/registerScriptsIpc.ts:113` performs the corresponding local selection. Matching does not filter on ID. A canonical null row must continue to win over a valid legacy alternative; a null match must never become create or automatic copy. |
| Local import confirmation | `electron/ipc/registerScriptsIpc.ts:98` reads source and selects identity before the dialog and resource preparation. `showImportConfirmation:442` uses the live parent window; `getUserScriptImportConfirmationOptions:453` contains the existing normal version choices. A separate null-only copy/cancel branch preserves normal response mapping and cancellation ordering. |
| Remote preview | `electron/scripts/UserScriptRemoteInstaller.ts:84` retains staged preparation and resource work; `toPreview:195` already emits `action` and nullable `existingScriptId`. Update/null is distinguishable from create/null without a new flag. `src/features/scripts/UserScriptInstallPage.tsx:52` is the guarded confirmation callback; `:201` owns the actions. |
| Remote authoritative confirm | `electron/ipc/registerScriptsIpc.ts:218` checks request/installer, enters the in-flight guard, handles cancel, obtains prepared data, rebuilds selection, then checks all stale fingerprints at `:263`. The null guard belongs after that branch and before `installValidatorsApply:274`. The existing finally at `:293` clears in-flight state. Blocked updates should retain preparation and registry state for copy/cancel. |
| Direct installer and cleanup | `electron/scripts/UserScriptInstaller.ts:40` captures the prior path and enters `writeUserScriptImport`, then a transaction at `:45`. `persistScriptRecord:98` constructs metadata/content before its update branch at `:125`. Guard exactly-null selected IDs there, before update/claim, retaining outer staging, collision errors, transaction cleanup and original false-update failures. `userScriptImport.ts:323` distinguishes newly created destinations from identical reused files during cleanup. |
| Managed file references | `electron/ipc/registerScriptsIpc.ts:371` checks every surviving active row's path after deletion. `electron/scripts/UserScriptInstaller.ts:183` excludes the updated string ID before checking other references. Null rows naturally protect shared files in both cases. Do not reuse an execution/actionable subset for these checks. |
| Update checks | `electron/scripts/UserScriptUpdateService.ts:112` iterates the full list sequentially; `shouldCheck:142` may read child state and the clock. `checkScript:132` and `checkScriptOnce:153` remain string-only. The null skip must be at the start of each list iteration, before shouldCheck. `toResult:415` can accept the read shape while retaining actual name/version and the existing fields. Counts at `:122` already distinguish skipped from checked. |
| Script action policy | `src/shared/types/ipc/scripts.ts:18` is `z.string().max(200).regex(/\S/)`; all five script-ID action schemas reuse it. Installed Zod `v4/core/checks.js:265` and `util.js:619` count code points, including lone surrogates, rather than always counting UTF-16 units. A pure script-specific helper can match this policy. The site helper lacks the whitespace rule and cannot be reused directly. |
| Manager operation boundaries | `src/features/scripts/UserScriptList.tsx:81` currently renders raw-ID keys and directly forwards toggle/edit/delete. `UserScriptManager.tsx:44` changes editor/request state before getCode; `:89`, `:100`, `:158`, `:179`, `:189` cover save/toggle/editor/delete request/confirmation. The proposed guards cover every ID operation while scriptsApi keeps string inputs. `UserScriptEditor.tsx` owns no direct script-ID IPC operation and its A6g site selection policy remains distinct. |
| Accessible rendering | `src/components/ui/Button.tsx:8` and `:37` forward native button attributes for Button and IconButton. `src/styles/scripts.css:167` provides the name container, while `:174` ellipsizes the name span; reasons must be separate wrapping text. `:425` already styles an installation explanation. No generic component change is necessary. |

Searches also covered all production references to `getAllScripts`,
`getEnabledScripts`, `ExistingUserScriptIdentity`, service snapshots/matches,
`UserScriptRecord`, `UserScriptUpdateResult` and `UserScriptUpdateSummary`.
The consumers found are covered above and by the proposal. Update summaries are
displayed as counts; no additional renderer key or navigation consumer depends on
the update result's `scriptId` being a string.

## Clauses to preserve in the governing spec

These are implementation conditions already supported by the proposal, not new
blockers or a request to reopen its scope.

1. **Read/output truthfulness.** Both active ordered lists return
   `UserScriptRead[]` with every selected row, raw27 projection and unchanged
   mapper. The enabled predicate remains a SQL literal with zero bindings.
   Only the list record ID and update-result ID widen in the shared output
   schemas. Point results, successful install/getCode IDs, operation inputs,
   child repository APIs and runtime snapshots remain string-only.
2. **Execution authority.** Preserve service processing and nullable caches.
   Skip exactly-null rows in runtime hydration before child access and in the
   snapshot builder before materialization/revision. Hydration emits one scoped
   warning per admitted null row per refresh; snapshot building emits no second
   warning. Keep catalog metadata parsing, navigation noframes filtering,
   generation/finally behavior and all non-null validation boundaries unchanged.
3. **Selected identity and import choices.** Preserve canonical and legacy
   first-match selection, including null rows. Local null updates offer only
   copy/cancel, with default/cancel index 1; response 0 copies and every other
   response cancels before resource preparation or persistence. Normal dialogs
   keep their current response mapping. Remote update/null previews explain and
   disable install while allowing copy/cancel. Main confirm runs stale checks
   first, then blocks exactly null before validators/persistence, retaining stage
   and registry and releasing the in-flight marker in finally.
4. **Direct installer and reference preservation.** Defend the update branch
   after content construction and before update/claim. Retain outer staging and
   transaction failure cleanup: delete only a newly created destination, preserve
   an identical reused destination and the original source. All active null-ID
   file references continue to participate in deletion/replacement cleanup.
5. **Update result semantics.** A null row yields one skipped result at its
   original list position, with its real name/version, null ID and no error
   property. It causes no child/detail read, URL evaluation, network request,
   state mark, clock, persistence or onUpdated call. Existing status counts stay
   exact; the manual summary adds skipped count. Production null result IDs are
   confined to this skipped branch, even though the minimal shared schema field
   widening does not encode a discriminated status invariant.
6. **Renderer operations.** Preserve every row and stored enabled display.
   Disable and guard configuration/toggle/delete with the unchanged script IPC
   predicate; recheck manager edit/save/editor/toggle/delete boundaries before
   state or API effects as specified. Keep the null-row execution/update reason
   distinct from the reason for other rejected strings. Explanations persist,
   wrap and describe native controls. Tagged non-null keys and null ordinal keys
   are render-only and never become operation IDs or a claim of durable anonymous
   identity. A6g script-site binding rules stay unchanged.
7. **Privacy and bounded compatibility.** Lists/previews do not gain source,
   resource bodies or absolute paths; explicit code/editor channels retain their
   existing constraints from domain-rules section 9. Frozen030 projection
   differences on extra/missing/reordered DDL remain disclosed. Non-null malformed
   records can still fail at their existing boundary; A7b does not repair them.

## Finite acceptance proof

The proposal's matrix is sufficient. The following groups identify the decisive
outcomes; no separate feasibility prototype or broader mutation rewrite is
required.

| Group | Required outcome |
| --- | --- |
| List differential/native | Independent original SQL and mapper oracle; raw/mapped27 values and key order; zero bindings; active/enabled/order/tie behavior; null/empty/literal/Unicode IDs; strict flags and raw time diagnostics; one-handle lifecycle, native errors, readonly/transaction visibility and no writes/events/clocks. Include negative controls for null filtering, time/flag decoding and a newly bound enabled1. Actual native proof must use the supported driver's runner. |
| Type and wire split | Shared nullable list/result acceptance with other shapes rejected; safe summary fields/order preserved; string-only point, successful result, input and runtime contracts. Full application and test TypeScript programs and schema regressions must pass. |
| Runtime behavior | Mixed valid/null service fixtures retain the null definitions and original rule/file/metadata processing. Runtime produces no null child access or authority; generation/listeners remain. Navigation/catalog omit only null and a valid sibling compiles, executes and uses permitted GM authority. A direct compiler fixture still exposes its unchanged pre-try ID validation. |
| Import and cleanup | Canonical null beats valid legacy; first legacy null remains selected. Local cancel/unknown responses have no resource/write/event/refresh effects; copy succeeds normally. Remote create/null remains installable; blocked update/null retains state, allows later copy/cancel, clears in-flight and yields stale first on null-to-string or string-to-null changes. Direct installer failures preserve new-versus-reused destination cleanup and source protection. |
| File references and updates | Null survivors protect files in both delete and replacement cleanup. Mixed update lists preserve one result per row and exact counts with zero null-row state/detail/fetch/mark/clock/persist effects in force and scheduled modes. Normal string rows keep existing URL/due/validator/transaction behavior. |
| Renderer/predicate | Parity with all five unchanged IPC input schemas, including whitespace, controls, 200/201 code points, astral and lone-surrogate cases; tagged-key collision controls. Render all null/invalid rows with accessible wrapping explanations and no operation calls from disabled or directly invoked callbacks. Valid string identity survives reorder; anonymous positional limits stay explicit. Update summary includes skipped count. |
| Integration | Existing script service/runtime/import/update/security/IPC/file suites and A7a point suites remain green. Parent serializes actual wide/narrow UI and execution smoke, required full/native/build gates, normal hooks, feature CI, tested merge-tree comparison and exact integration CI. |

The null runtime proof must exercise the service/runtime/catalog chain; merely
asserting a filter result is not enough to demonstrate that valid sibling
execution survives. Conversely, a pure fixture UI screenshot is layout evidence,
not native database acceptance. Existing transaction and cleanup regressions
remain necessary because the selected consumer guards touch those paths.

## Remaining risks and work performed

- A7a may still change during final review; use its final integrated type/helper
  names and preserve its accepted point tests. Do not create a naming refactor
  merely to share a projection.
- The shared update-result schema permits null for every status after the minimal
  widening. This is accepted for A7b because production only constructs null in
  the skipped-list branch and producer tests pin that invariant; no wider consumer
  reliance was found.
- Anonymous row keys are positional, and unchanged invalid non-null runtime IDs
  can still reject catalog construction. These are explicit limits, not claims of
  complete stored-data repair.
- Only this review file was written. No product, test, spec, runner, workflow or
  task-status file was modified. No test, compiler, native/UI process, Git command,
  network lookup or additional agent was run for this review. All runtime/test
  outcomes above are required future evidence, not results claimed here.
