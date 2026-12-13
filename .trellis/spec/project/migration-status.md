# Migration Status: Legacy Layout → Template Layout

> Descriptive only. Tells a coding agent where each concern lives **today** and where the template says
> it must live. New code always goes to the template location, even when the surrounding module is still
> legacy. Update the table in the same PR that moves a module.
>
> Plan and evidence: `.trellis/tasks/archive/2026-09/00-bootstrap-guidelines/research/spec-alignment-plan.md`,
> `spec-alignment-report.md`, `reinvented-wheels-audit.md`.

Last reviewed: 2026-12-13 (A7l resource delete implemented and locally accepted; remote gates pending). Released v2.0.1 at `de89ce4` has passed final validation and
publication. Phase 3 A0/A1/A2a-A2c remain on the Drizzle branch: schema/client, migration
coordinator and bounded problem queries are implemented. The current synchronization
slice combines released durable recovery with Drizzle adoption; independent review,
206 files/1967 tests, native crash matrices, UI11 and Windows packaged build passed.

Current checkpoint2026-11-29 supersedes the historical A5f HOLD below: reviewed
awaited recovery cleanup and notes full reads integrated via PR40/squash50e3581,
then handoff PR41/squashcc5bb64; required feature/PR8CI pass. Native93/app48,
DB1495/full3365 without conditional skips/UI18/build and original evidence pass.
A6a detail-only implementation GO follows both full strict type programs,
actual-native438differentials/9controls/3qualifiedDDL and independent review.
Only site getSiteById/helper changes; lists/types/credential/import policy stay
exact. Final local acceptance passes independent UTC254/both types/lint,
actual native10, full240files3473/native93+10/app48/UI18 and build:check, with
854stable source hashes. One new source-text test was removed after the unchanged
architecture guard rejected it; no runtime assertion or old test was weakened.
Workfe94a4d passes normal hooks/immediate push; PR42CI46260979127 passes,
squash881d809 retains testedtree469ab9ca and PR8CI46261969655 passes. Handoff
PR43/fc34a52 and latest PR8CI46264275138 pass. A6b toggle/delete implementation
GO2026-12-01 follows both complete strict programs and first actual native137/
controlledseams21/negativecontrols7/qualifiedDDL3 plus independent design review.
Only the two mutations and explicit-handle helper are approved; native3/1binds,
SQL builtin0, clocks/results/events/FK stay exact. Permanent implementation and
independent UTC289/both complete types/full lint pass. First actual native15,
DB51files1662, full242files3623 without skips/UI18 and build:check pass on859
stable source hashes. Work602d1bb passes normal hooks/immediatepush;
PR44CI46585702241/squashb5307b3 preserves testedtreea40871b5 and
PR8CI46587063065 passes. HandoffPR45/squash1d9b093 and latestPR8CI46593483535
pass. A6c create-only implementation GO2026-12-01 follows complete strict2,
first actualnative219/controlled56/unsafe11/qualifiedDDL6 and independent review.
Exact eager14bind factory/order/result/callers and frozen030 explicitNULL/cost
qualifications are in drizzle-site-create.md. Permanent111focused/112IPC/native15
and independent fulltypes/lint/UTC503 pass. First DB1773/full244files3846 without
skips/native93+10+15+15/app48/UI18/build pass on864stable source hashes. Normal
hooks/immediatepush pass for work818ed99; PR46CI46621173352/squash458840c
preserves testedtree80e80abe and PR8CI46623007913 passes. A6d update-only static
research was NOTGO pending exact strict/native/plan-cost/design proof. Current
A6d bounded implementation GO follows strict2/Git provenance/native255/
controlled36/unsafe17/DDL6 and independent review; first harness FAIL is retained
separately from corrected PASS. Exact scope/cost/frozen030 qualifications are in
drizzle-site-update.md. Permanent143focused/47IPC/native16, independent strict2/
full lint/UTC682, first DB1916/full246files4036 without skips/app48/UI18/build
pass. First native harness observation failure is retained separately from its
exact assertion-order correction and second pass;869source hashes remain exact
with only that approved new-test move. Work4347ba2 passes normal hooks/immediate
push, PR48CI46655560818 and squashb64134e preserve testedtree315c33c2 exactly;
PR8CI46657156617 passes. A6d did not change the lists or either seed statement.
No release or phase closure.

**A6e decision (2026-12-02): retain the native SQLite UPDATE in `seedBuiltinSites()`;
this statement is not pending migration.** The isolated PR #49 comparison matched
the seven-site behavior, but the Drizzle candidate changed named-object binding
to eight positional arguments and cost more to prepare. The maintainer accepted
retention after independent review; no product code or binding exception was
needed. A6f separately resolves the seed INSERT below. The two nullable-ID lists were pending at this checkpoint and are now accepted
under A6g below; never convert null to undefined to broaden a credential lookup.
See the [experiment](../../tasks/09-17-phase-3-main-process/research/a6e-seed-experiment.md)
and [independent review](../../tasks/09-17-phase-3-main-process/research/a6e-seed-experiment-review.md).

**A6f decision (accepted 2026-12-02, recorded 2026-12-03): retain the native
INSERT OR IGNORE in `seedBuiltinSites()`; this statement is not pending migration.**
The maintainer accepted the independently reviewed recommendation. Normal seven-site
results match, but tested artificial NOT NULL inputs and diagnostic CHECK/trigger
cases distinguish OR IGNORE from DO NOTHING. The actual builder also changes
column omission. These experiments do not imply failures with normal seed data.
See [Native Builtin Site Seeding](./drizzle-site-seeding.md) for the exact retained
contract and evidence links. No seeding product change is required. A6g below
closes both site lists; the remaining phase 3 work stays open.

**2026-12-04 integration checkpoint:** CI/native input recovery PR52 merged as
`5c8b548` after feature CI47129128148, followed by passing PR8 CI47277672200.
A6f retention record PR51 merged as `fe63cc4` after feature CI47281108495;
the exact merged head passed PR8 CI47282850773 (core7m13s, renderer2m36s).
Both squash trees equal their reviewed, tested feature trees. The two automatic
jobs passed; manual packaging/full/isolated-upgrade jobs were not requested.

**A6g integrated:** both list queries share a nullable read DTO and bounded
consumer corrections across credentials, parser, script runtime and three
renderer views. The independent design review supports implementation under the
maintainer's standing progression authorization. See
[Drizzle Site Lists](./drizzle-site-lists.md). Original query order, raw16/mapped13
shape, literal enabled predicate and zero native bindings remain requirements.
Independent full types/lint and UTC89 pass. Parent actual native10, full254files/
4147tests, UI21 and build:check pass, with1037 stable source hashes and original
D workspace preservation. First new-test fixture failures remain recorded in
the [acceptance record](../../tasks/09-17-phase-3-main-process/a6g-verification-2026-12-04.md).
Work36efdfb passed normal hooks/push; PR53 CI47289373861 passed, squashbd64aa4
preserved testedtree6b8865ba, and exact PR8 integrationCI47290889425 passed.
A7a point reads pass independent review, full2types/lint/UTC121, actual native12,
full256files4206tests/UI21 and build:check on1042 stable source files. Workfdc7149 passed normal hooks; first SSH141 push was retained, same-commit
keepalive retry passed hooks and uploaded. PR54 CI47300927609 and squash82d44df
retain testedtree9378f5b; exact PR8CI47302591057 passes. A7b lists/consumer design
is independently GO; implementation passes complete2types/lint, focused UTC275
plus post-warning-fix56, actual native9/runtimeGM/UI2, full263files4305tests/UI23
and build:check. One bounded-warning issue was fixed; initial fixture/locator
diagnostics remain retained.1227 non-Trellis and45 reviewed package file hashes
are stable, originalD62 unchanged. Workae4618d passed normal hooks/immediate
push; PR55CI47328367555 passed, squash2d04b23 matched testedtree9539db91 and
exact PR8CI47330133203 passed. A7c physical-delete-only design/review/spec were
GO and implementation started on codex/drizzle-user-script-delete from that
integrated commit. A7c frozen implementation passes focused52, actual native12,
registeredIPC35, complete2types/lint and relatedUTC210. Independent full review
GO on2026-12-05 has no findings; resumed complete2types/lint pass and prior
UTC17files274 pass is retained, with1232stable/12reviewed source files. First
full265files4392tests/allnative-Electron/UI23 and build:check pass on2026-12-05.
Workd523a0a passed normal hooks/immediatepush; PR56CI47502733448 passes,
squash64a47e3 retains testedtree4dd04bf and exactPR8CI47503619461 passes.
A7c is accepted. A7d exact candidate passes complete strict2/source provenance,
actual native96/controlled32/negative12/qualifiedDDL4 with239closed handles and
independent final feasibility review. Parent accepts disclosed non-hot-path
construction/coroutine/trigger-spool overhead and activates bounded permanent
implementation; DELETE-journal/autocommit timings do not measure appWAL/installer
transactions. Permanent focused108/actualinstaller-IPC32 and actualnative14/143closed
pass; independent full reviewGO fixes only newnative primary-conflict isolation,
complete2types/lint/combinedUTC432 and correctednative14 pass. Parent froze1237
nonTrellis/12reviewed packagefiles. First all267files4532tests/allnative-Electron/
UI23 and build:check pass; exact314CRLF-to-LF normalization was independently
verified after all and before build, preserving original manifests. Normal hooks/
immediate push passed for work8e7d0b1, PR57CI47525537148 passed, squashc86143d
preserves testedtreec0478a6c and exactPR8CI47527343796 passed. A7d is accepted.
A7e exact candidate passes strict2/typed and full lint/source provenance, first
actualnative85/controlled38/negative10/qualifiedDDL3 with237closed handles,
12plans/32cost and independent evidence review. Parent accepts disclosed bounded
non-hot-path construction costs and activates the permanent update contract. Other writes stay separate; Phase3 stays
open and PR8 remains draft/base dev.

PR15 merge317cd9f preserves release ancestry; PR15 and PR8 CI passed. This
unpublished build is not v2.0.1. A2d deletion passed local differential/native/full gates
and build check; PR16 squash85b95dc merged into Drizzle with PR16 CI44049450301 and
PR8 integration CI44505395427 green. PR8 remains draft against dev.
A2e converts only the recent-visit omnibox candidate CTE, retaining the first pipeline
and nullable-ID policy. Independent review, full2038/UI11/native19 and build check
passed; PR17 squash0927213, PR17 CI44521575932 and PR8 CI44522362714 passed. Other queries and
main-process layout work remain separate later slices.
A2f completes detail/visits and the first omnibox candidate pipeline, with explicit
nullable output IDs rather than filtering/casts. Independent review, full2104/UI11/
native22 and build check passed; PR19CI44657463867 passed and squash2112734
merged into Drizzle; PR8CI44658098990 passed. Integration evidence is in phase3's
`a2f-verification-2026-11-20.md`.
A2g finishes the remaining recent problem query and the reviewed invalid-ID action
policy: retain all rows/site navigation, disable only notes/detail with visible
accessible explanation and share the unchanged route predicate. Native LIMIT and
nullable recent output are preserved; detail ID stays string. Independent review,
full2157/UI14/native23 and build check passed; PR21CI44675893865 and squash6c42a38
merged into Drizzle, then PR8CI44676609924 passed.
Evidence: phase3 `a2g-verification-2026-11-20.md`.
A3a converts all4 submission reads, preserving full raw rows/native limits and
correcting read-only nullable timeline IDs. Independent review, full2204/UI14/
native26 and build check passed; PR22CI44680385928 green, squash001e23a into
Drizzle and PR8CI44681049295 green. A3b1 upsert passes full2244/UI14/native30/
build and independent review with explicit frozen030 scope/argument ordering;
PR23CI44684516349 green, squash1a39af0 into Drizzle and PR8CI44685222637 green.
A3b2 first-AC passes independent review/full2321/UI14/native36/build and UTC/
NewYork77 each; PR24CI44691480140, squashfa13260 and PR8CI44692300627 green.
All submission queries/writes are converted. A4a basic reads pass independent
review, corrected DB677/native40, full2364/UI14 and build; PR25CI44725568294,
squashac7478d and PR8CI44728103063 passed. Transient prepush rename EPERM has
no proven cause; isolated3x49 and normal fullhook retry pass, no source workaround.
A4b1 daily reads/nullable outputs/ordinal charts and a bounded router lifecycle
fix pass independent review/full2490/native44/UI16/build with808stable hashes.
Work66760b6 passed normal hooks; PR26CI45606492783 passed, squash4d60368 has
the same tested tree, and PR8CI45608688612 passed. A4b2 streak implementation
starts from that integrated base. A4b2 local gates pass DB854/native48,
full219files2568/UI16 and build:check with810 stable source hashes. Independent
review has no findings/fixes. Workc45e86f/PR27CI45955883109/squash93c0df2 and
PR8CI45958456569 pass with identical tested tree. Initial prepush daily Tooltip
incident has no established root; preserved evidence, bounded diagnostics and
one unchanged fullhook retry passed, without a code workaround. A4c four insight
lists and bounded nullable-output/row-key contracts pass independent review,
DB985/native52, full223files2728/UI16 and build with815 stable source hashes.
Two new native-test assertions were corrected; no production review fix was
needed. Work54f0c25 passes normal hooks; PR28CI45978229533/squashaacbff0 and
PR8CI45979282462 pass with identical tested tree. A4d runtime-only recompute
passes independent review, DB41files1046/native60, full225files2789/UI16 and
build; all819 source hashes stay stable. The unchanged warmed benchmark is
0.97ms<50ms. Historical paths/bytes remain frozen, with a separate later R2
relocation gate. Work78f33b9 passes normal hooks/immediate push;
PR29CI45989652010/squashfb0dd45 and PR8CI45991420238 pass with the same tested
tree. A5a notes research/precheck is accepted in governing artifacts after
handoff PR30/squash299b0e3 and PR8CI45994240435. Only four explicit-handle
file-path reads are converted with original service tails and8otherSQL unchanged.
Independent review/focused164, DB42files1109/native65/realapp21, full226files2852/
UI16 and build pass on2026-11-28;823source hashes stable. The test runner uses
notes-only split ESM and parent-owned cleanup after actual child exit. Work0e4054a
passes normal hooks/immediatepush; PR31CI46099297905/squasheafbed7 and
PR8CI46099803141 pass, with identical tested tree. Handoff PR32CI46100897809/
squash41ef2e6 and PR8CI46101370107 pass. A5b title/type independent precheck
is accepted in governing artifacts; parent GO2026-11-28 authorizes only the two
explicit-handle metadata UPDATEs with raw placeholders/native result semantics.
Independent review fixes two test typings only; both types/lint/UTC261,
DB43files1206/native71/realapp32, full227files2949/UI16 and build pass.
All826source/57protected hashes are stable. Work8a32133 normal hooks/immediate
push, PR33CI46105693154/squash26be448 and PR8CI46106465603 pass with identical
tested tree. A5c DELETE-only6-to5 local acceptance passes independentUTC309/
both types/lint, DB44files1254/native75/realapp34, full228files2997/UI16/build.
All829source hashes stable;59protected exact+1approved A5a observer qualifier
correction. Workdbc50d7 normal hooks/immediatepush, PR34CI46108945322/
squashf1a5d5d and PR8CI46109392717 pass with identical tested tree.
A5c handoff PR35/squash48ba2c0 and PR8CI46110868010 pass. A5d parent GO accepts
the independently reviewed public scalar-CTE content UPDATE, backed by actual
native92 feasibility checks, preserving raw4binds/file-first catch/ignored result
and legacy successful-zero notification. Exactly two fixed-prefix test observer
additions are approved without weaker assertions. Independent review has no
findings/fixes; both types/lint/UTC352, DB45files1297/native81/realapp36,
full229files3040/UI16 and build pass first run. All832source hashes and63original
protected hashes (62exact+1precise exception file) remain stable. Work640c557
passes normal hooks/immediatepush; PR36CI46131000311/squashf169848 and
PR8CI46131596412 pass with identical tested tree. Handoff PR37/squash4fe73b3
and PR8CI46133166016 pass. A5e create-only implementation GO accepts actual
native197/zero differences, corrected aliasedNULL strict candidate and independent
review. Eager preparation preserves nine binds and all three input getter stages;
frozen030 ten-column/default and create-specific IGNORE0 qualifications are
explicit, with measured trigger spool/cost disclosed. Independent implementation
review fixes only a test getter annotation; both full types/lint/UTC439 pass.
DB46files1372/native88/realapp44, full231files3127/UI16 and build pass first run;
836source and66protected originals preserved. Work8e02ad3 normal hooks/immediate
push, PR38CI46152514921/squashf27cb67 and PR8CI46153057040 pass with identical
testedtree3129dc17. Three full reads/types/UI remain separately reviewed work;
A5f preliminary NOTGO is superseded2026-11-29 by actual-native241 checks/230
zero-difference operations and independent final design review. Parent GO on
handoff4c5e346 approves all3 raw reads, read/create type split, bounded NoteList
actions/keys/labels/keyboard, private nullable batch/path and precise observer/
type/schema exceptions. Frozen030 damaged-projection-column qualification is
explicit. Implementation and independent review now pass (UTC730/both types/lint),
with the corrected Unicode code-point action policy matching unchanged Zod.
Native93/realapp48, DB48files1462, notesUI2 and build pass;846source hashes stable.
Integration is ON HOLD: the second full gate reaches unchanged production
recovery cleanup ENOTEMPTY; its failed synthetic fixture remains untouched.
One fresh4case diagnostic pass is not a fix. A separately approved bounded
recovery-cleanup prerequisite is required; no commit/push/merge yet. Full global
and integration acceptance remain pending, including the final complete UI gate.
Later domain/layout work remains incomplete.
See phase3 a3a/a3b1/a3b2 verification artifacts; PR8 stays draft.


---

## Repository shape

| Concern | Today | Template target | Phase |
| --- | --- | --- | --- |
| App root | `algo-electron/` (single package, **pnpm 12.8.1** via `packageManager`; settings in `pnpm-workspace.yaml`: `nodeLinker: hoisted`, `allowBuilds`) | same directory, **pnpm** with hoisting and `packageManager` field | 0.2 |
| Main process | `algo-electron/electron/` (26 flat domain dirs + `main.ts` 945 lines) | `src/main/{index.ts, db/, ipc/, services/{domain}/{types.ts,procedures/,lib/}}` | 3.2, 3.3 |
| Preload | ✅ 2.3（2026-11-01）：`src/preload/index.ts` 暴露域分组 `window.api`（16 域 + `browserLayout`，144 个方法），类型由 `typeof api` 推导，`as Promise<X>` 只在 preload；多参数 invoke 收成单对象（27 通道）；31 个无消费者方法删除（`tests/ipc/apiConsumers` 守卫守住零基线） | 同左（已达成模板目标） | 2.1, 2.3 |
| Renderer | `src/{App.tsx, components/, features/, hooks/, shared/, styles/}` flat features | `src/renderer/src/{components/{ui,layout}, features/, modules/{name}/{components,hooks,context,constants.ts,types.ts,index.ts}, hooks/, context/, lib/, styles/}` | 4.1 |
| Shared | Phase 2 R2/R3: domain schemas and types in `src/shared/`; legacy environment types removed; `ProcessEnv` in `src/main/env.d.ts`, `Window.api` inferred from `src/preload/index.ts`. Renderer uses `@shared`, main uses relative imports. Review closure 2026-11-04: `CoachLlmConfig` has one shared definition; AST guard rejects duplicate exported type/interface declarations. | Shared type layout reached. `electron/shared/` remains main-only until phase 3. | 2.1, 2.2 |
| Tests | `tests/<module>/` × 26 dirs, `electronMock.ts` in `tests/electron/`, no factories | `tests/{setup,factories,mocks,unit/services/{domain},integration}` | 5.1, 5.2 |
| TypeScript | 7.0.2, babel eslint parser, no path alias | 6.0.3 (last stable before 6.1; fallback 5.9.3), typescript-eslint, `@shared` alias in tsconfig + vite + vitest | 0.3, 0.4, 0.8 |
| Formatting | `.editorconfig` only | prettier + `.editorconfig` | 0.5 |
| Commit gates | none locally | husky + commitlint + lint-staged | 0.6 |
| Versioning | Candidate tooling separates prepare/build/check/draft/verify/publish, refuses automatic bump/commit/upload and verifies source/merge/assets/evidence. v2.0.1 is public and verified at master merge `de89ce4`; later versions need renewed explicit source, safety, installer and publication gates. Historical tag/CHANGELOG inconsistencies remain. | Prepared version/changelog then annotated master merge tag; version by declared compatibility contracts, not internal migration alone; independently verified upgrade/recovery gates | 0.10, 6.3; `11-08-release-upgrade-safety` |

## Infrastructure libraries

| Concern | Today | Template target | Phase |
| --- | --- | --- | --- |
| Input validation | ✅ 1.1（2026-11-01）：**zod 4.6.7** `*Input` 元组在 `src/shared/types/ipc/`（13 域），`safeParse` 在 `ipcPayload.ts`/guarded wrapper；`payloadSchema.ts` 已删除；raw 棘轮 4 | 同左（已达成模板目标） | 1.1 |
| Logging | ✅ 1.1（2026-11-01）：**electron-log 5.4.4**，`logger.scope()` + 脱敏 hook（原 regex 全量迁移 + `cookie=`）；RUN_AS_NODE 下文件 transport 关闭 | 同左 | 1.2 |
| Config | ✅ 1.1（2026-11-01）：**electron-store 12**（原子存储层）+ zod 单层校验（`.default()`/`.catch()` 取代 normalizers）；conf 16 的 schema 校验会"坏文件即拒启"，与不清空红线冲突——故 schema 不传给 electron-store | 同左 | 1.3 |
| Dev/prod isolation | ✅ 1.1（2026-11-01）：`envSetup.ts` 为 main.ts 首个 import（架构守卫强制），非打包且无冒烟 env 时 userData 加 `-dev`；冒烟覆盖优先 | 同左 | 1.3 |
| Database | Drizzle0.45.4/Kit0.31.11 schema/client and trusted legacy/baseline coordinator; released2.0.1 recovery synchronized with preserved ancestry. Problem/submission/stats and all notes queries are integrated, including A5f full reads and separately approved awaited recovery cleanup through PR40/50e3581 and PR41/cc5bb64. A6a site detail integrates through PR42/881d809; A6b toggle/delete through PR44/b5307b3; A6c creation through PR46/458840c; A6d update through PR48/b64134e with independent/native/full4036/UI18/build, normal hooks and required feature/PR8 CI green. A6e/A6f: builtin seed UPDATE and INSERT OR IGNORE deliberately remain native. A6g lists and nullable consumers integrated through PR53/bd64aa4, full4147/UI21 and exact PR8 CI47290889425 pass. A7a point reads integrated PR54/82d44df. A7b lists/consumers integrated PR55/2d04b23 with exactCI47330133203 green, full4305/UI23/build and stable1227source hashes; A7c deletion integrated PR56/64a47e3 with exactCI47503619461, full4392/UI23/build and stable1232source hashes. A7d creation integrated PR57/c86143d with exactCI47527343796, full4532/UI23/build and stable1237source hashes. A7e ordinary dynamic update integrated PR58/52eccfa with exactCI47633338384, independent full review, complete2types/lint/UTC542, actualnative14/159closed, caller43, full4675/UI23/build and stable1242sources. A7f standalone legacy UPDATE OR IGNORE exception integrates PR59/b845385 with exactCI47756294340, actual11normal/3policy/12seams/6lifecycle,25closed and independent review; full4675/UI23 normal push retry passes with first EPERM retained and cause unknown. A7g transactional legacy claim/content UPDATEs have independent implementation GO after first actual55native/32seams/8controls and actual WAL installer14cases/6cost per implementation,176closed/418stable; permanent focused76/native9/caller39 and independent FINAL_GO with full2types/lint/UTC255 pass; first all4789pass+1skip/UI23/build pass with1247source/12reviewed stable. Normal hooks/immediate push pass; PR60/squash30fdbaa and exact integration CI47988710581 accept A7g. A7h value reads have independent FINAL_GO, focused27/runtime3/finalnative10 with13closed, full2types/lint/UTC166 and first all273files4820tests/UI23/build PASS;1252source/12reviewed stable. Normal hooks/immediate push and PR61CI48019353308 pass; squashd76f8a1 equals testedtree850f4c89, exact PR8CI48021066473 passes. A7h accepted. A7i single value DELETE has independent FINAL_GO, focused34/runtime6/native8 with74closed, complete2types/full lint/UTC201 and first all275files4860tests/UI23/build PASS;1257sources/12reviewed stay stable. Normal hooks/immediate push and PR62CI48034834419 pass; squash233f57c equals testedtree89136edd, exact PR8CI48036493575 passes. A7i accepted. A7j independent FINAL_GO, complete2types/full lint/UTC271, focused41/runtime11/native9 with74closed, first all277files4912tests/UI23/build pass;1262sources/12reviewed stay stable. A7j accepted: workf4405a6, PR63CI48046501965, squashe74aa62 matches testedtree27dd4572, exact PR8CI48048458121 passes. A7k resource reads have independent FINAL_GO, complete2types/full lint/UTC329, focused37/runtime15/native9 with12closed, first all279files4964tests/UI23/build pass;1267sources/12reviewed stable. A7k accepted: work3fd7510, PR64CI48242160910, squashacdbdbe matches testedtreef02eaa13, exact PR8CI48248189558 passes. A7l resource delete resumed after an interrupted session and completed: focused36/native8 with62closed/caller16, independent read-only review GO with its routing and counterexample findings fixed, complete2types/full lint and all281files/UI23/build pass. Normal hooks and exact remote gates pending. | Frozen historical branch; remaining user-script writes/child reads, other domains and layout | 3.1; archived release-upgrade-safety |
| Timestamps | R5: 82 INTEGER Unix-ms columns, numeric live writers/IPC/shared schemas, display-only Intl; strict history-derived local/UTC+8/SQLite `.0` conversion. Reconstructed 21/24/29 and isolated actual 24/29 copies pass; original user DBs unchanged. | Numeric timestamp target reached; future Drizzle uses timestamp_ms. See `unix-millisecond-time.md`. | 2.5 |
| Result shape | ✅ 1.1（2026-11-01）：20 处真正的 IPC 返回统一为 `createOutputSchema()` 判别联合（6 个封闭 `code`）；34 处 `{ok:}` 经复核确认是内部校验器/运行时协议形状、不跨 IPC 边界，不转换 | 同左 | 1.4 |
| Event bus | 9 hand-written `Set<callback>` buses + 3 `EventEmitter` | typed `EventEmitter` wrapper | 3.6 |
| Debounce | `DebouncedWindowFollower.ts` + 12 ad-hoc `setTimeout` pairs | one `shared/lib/timing.ts` | 3.6 |
| Snapshot store | `browser/tabSessionStore.ts` + `windows/applicationSessionStore.ts` (twins, 522 lines) | one generic `AtomicJsonSnapshotStore<T>` | 3.6 |

## Conventions

| Concern | Today | Template target | Phase |
| --- | --- | --- | --- |
| File names | class files PascalCase (54), others camelCase (229), 0 kebab | kebab-case; components PascalCase; hooks `useX.ts` | 3.7 |
| Directory names | 6 camelCase | kebab-case | 3.7 |
| `interface` vs `type` | 323 : 1 | `type` for object shapes, `interface` only when extended | as touched |
| Non-null assertions | 13 | 0, enforced by eslint | 0.4 |
| Explicit return types | main 551/553, renderer 179/219 | all exported functions | 0.4 (`explicit-module-boundary-types`) |
| CSS entry | `index.css` + `App.css`→8 files + 6 component-side imports | `styles/index.css` single entry, `tokens.css`, `base.css`, `components/`, `layout/`, `pages/` | 4.4 |
| CSS naming | `block-element-sub` (463 selectors, 0 BEM) | BEM `block__element--modifier` | 4.4 |
| Tailwind | installed, 0 utility classes used | utility classes for simple/one-off styles | 4.4 |
| Scrollable containers | 17, no `scrollbar-gutter` | `scrollbar-gutter: stable`, hover-reveal scrollbar | 4.4 |
| State | `DataRefreshProvider` owns the shell invalidation subscription; other shell actions/preferences remain legacy state | Context for shell actions / data refresh / preferences | 2.4, 4.2 |
| Data fetching | R4: 17 readers use `useIpcQuery`; eight-topic `data:changed` follows committed writes, with 50ms coalescing. `useIpcSubscription` preserves four App snapshot/live streams. | R4 refresh target reached; see `data-refresh.md` for transaction, draft and lifecycle invariants | 2.4 |
| Test naming | 55% Chinese, 21 path-name cases, 61/178 files use `describe` | `describe` + four groups (Input Validation / Normal Operations / Error Handling / Boundary Conditions), `it('should …')` in English | 5.2 |
| Coverage gate | global 65/60/62/68 ratchet | per-layer: procedures & lib 80%, handlers 60% (global ratchet kept) | 5.3 |

## Already aligned (do not regress)

- Candidate automatic config normalization protects exact original bytes through
  `src/main/services/backup/lib/config-normalization-backup.ts`; ordinary explicit
  saves still use electron-store. See `config-normalization-protection.md`.
- Candidate DB recovery contracts are in `upgrade-recovery.md`. These bounded
  helpers do not justify relocating unrelated legacy modules in this release task.

- No `any`, no `@ts-ignore`, no `eslint-disable` in main; 0 `alert/confirm/prompt/localStorage` in renderer.
- Renderer never imports electron/node; components never call `window.api` directly (144/144 call sites live in `*Api.ts` adapters + the `src/main.tsx` entry exemption; guard: only `*Api.ts`, `src/hooks/` and the entry may reference `window.api`).
- All 20 preload `ipcRenderer.on` subscriptions return an unsubscribe.
- R4 adds `data.onChanged` with unsubscribe; `problem.onUpdated` remains a deprecated no-payload compatibility method for one release, explicitly exempted from the caller guard.
- IPC three-layer guard (`domain-rules.md` §2); 100% of parameterised channels have a schema.
- 9 `db.transaction` sites throw on failure, no silent return.
- WAL + `foreign_keys` + `busy_timeout` pragmas set.
- Migration files named `NNN_snake_case.ts`, applied in a transaction with pre-backup.
- jscpd duplication 1.76% (threshold 3% in CI from phase 0.7).

## Legacy artefacts to remove (phase 6)

`algo-coach-showcase.html`, `release-notes.txt`, `algo-electron/docs/ai coach技术栈.md` (rename to ASCII),
`algo-electron/docs/REFACTOR_HANDOFF.md`, `algo-electron/docs/TASKS.md`, root `AI_HANDOFF.md`,
`VERSION_PLAN.md` → `docs/ARCHIVE/`. `.trellis/` and `docs/PRODUCT/CHANGELOG.md` take over their role.

Stale `npm` command prose outside READMEs (`docs/OPERATIONS/RELEASE_PROCESS.md`, historical CHANGELOG / PLAN /
audit / handoff documents, `VERSION_PLAN.md`, `AI_HANDOFF.md`): phase 0.2 converted `CONTRIBUTING.md`,
`.github/COLLABORATION.md` and every covered `README.md` only; the rest is rewritten together with the
documents in 6.3, because those files describe what was run at the time and must not be rewritten as history.

A7k delivery evidence (2026-12-09): the first normal push failed one original UI drag case after recorded pointer-capture loss with extra input of unknown origin. Original isolated reproduction passed once; independent diagnosis supported one unchanged-commit full normal-hook retry, which passed4964/UI23. The first failure remains preserved; no product/assertion/hook repair or proven input-producer cause is claimed. See the A7k acceptance ledger and diagnostic review.
