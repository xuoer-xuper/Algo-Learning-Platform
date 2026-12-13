# 阶段 3 主进程重构到模板布局

## Goal

主进程从 `algo-electron/electron/`（26 个平铺域目录、裸 SQL、三个千行文件）迁到模板的 `src/main/{index.ts, db/, ipc/, services/{domain}/{types.ts, procedures/, lib/}}`，数据库访问改 Drizzle，收敛重复造轮子，文件名统一 kebab-case。

## Requirements

### 持续推进授权（2026-12-04）

维护者明确要求按既定任务顺序自行完成实现、独立复核、测试、提交、推送和合并，验证无误后自动开始下一项。此授权替代常规任务切片、提交与合并的逐次确认；仍须先写明边界、保留已有数据与安全契约、通过正常钩子及 PR/集成 CI。版本发布、已发布标签变更以及破坏性数据操作不由这项授权推出。

### A6g：两个站点列表与可空读取身份（2026-12-04）

一起迁移全部站点和启用站点两条查询，保留完整结果、排序、原始字段与映射错误。读取类型如实包含已有 NULL ID，详情、写入、导入与凭据操作的输入仍为字符串。站点管理、账户和脚本编辑三处界面保留全部行，对各自输入规则拒绝的 ID 禁用相应操作并给出可访问说明。凭据首次域名匹配不得因 NULL ID 转向后续站点；解析器仍尝试既有 adapter/URL 兜底，仅阻止配置规则产生 NULL platform。保持两条种子原生例外、数据库与发布安全契约。独立设计复核后按规范实施，并以永久差分/原生/调用方/界面回归完成验收。

### A7a：用户脚本点查组（2026-12-04 设计复核通过）

站点列表集成验收之后，继续迁移用户脚本按 ID、按 namespace／identity_name 以及 legacy 名称的点查。完整保留二十七字段、原始时间、绑定、墓碑筛选、映射和错误行为。按身份命中的已有 NULL ID 记录必须如实返回；按 ID 详情保持存储 ID 的字符串合同。两条列表及跨运行时／导入／更新／界面的可空策略作为完整后续切片，所有写入与公共输入规则不随点查变更。独立设计复核与实际原生差分通过后按持续授权完成正常集成。

### A7b：用户脚本列表与可空消费者（2026-12-04 设计与 A7a 集成通过，实施 GO）

迁移两条有序列表并保留每行、二十七列、原始时间、严格标志和零绑定。列表／服务／身份匹配／文件引用如实保留 NULL ID；运行时仅在 child hydration 和 snapshot 入口阻止 NULL 获得执行身份，保持其他字符串的旧规则。首次同身份空 ID 匹配仍胜出，本地仅提供副本／取消，远程先 stale 检查再阻止更新并保留副本机会。直接 installer 在既有更新分支防御且保留文件清理顺序。批量检查对每个空 ID 返回真实名称／版本的 skipped 项，准确计数。界面保留全部行，按不变的脚本 IPC 规则禁用并保护操作，展示持续可访问说明。独立设计报告与 `project/drizzle-user-script-lists.md` 固化这些有界行为修正；A7a 精确集成 CI47302591057 已通过，现激活本边界实施。

### A7c：用户脚本物理删除（2026-12-04 设计及前序集成通过，实施 GO）

本批仅迁移 `deleteScript` 的一条物理 DELETE。保持单个原始绑定、原生结果对象、两次独立 changes 读取与中间 scripts 通知，保留直接删除墓碑、四类 SQLite 级联及既有事务／提交失败语义。IPC 的路径计算、数据库删除／通知、完整活动列表引用、unlink 与刷新顺序保持；空 ID 幸存行仍保护共享文件。新 helper 和一个 initializer/import 为产品边界，toggle／动态更新及其他写入不在本批。独立源码设计已 GO，A7b 精确合并2d04b23的集成CI47330133203通过，现激活实施。

### A7d：用户脚本创建（2026-12-05 可行性与独立证据复核通过，实施 GO）

A7c已通过PR56／squash64a47e3／精确CI47503619461验收。实际Electron96组原生／32接缝／12负对照／4限定DDL全部通过，239连接关闭，完整严格类型两套和来源核验通过；独立证据复核支持有界实施，父代理接受已披露的构造／trigger spool成本。仅新增create.ts helper并替换createScript原prepare/run表达式和import，以eager公共CTE保留26原始绑定及27目标列、原getDb／UUID／clock／getter顺序、忽略原生结果与无条件通知／返回ID。installer事务／文件准备与清理、其他写入及公共输入保持。执行合同见project/drizzle-user-script-create.md；真实installer／registeredIPC的parent、child、实际COMMIT失败及new/reused/source文件区别和两种IGNORE结果是永久验收门。有限DELETE-journal/autocommit测量不代表生产WAL事务端到端性能。

### A7e：用户脚本普通动态更新（2026-12-06 独立证据复核通过，实施 GO）

A7d已通过PR57／squashc86143d／精确CI47527343796验收。下一项只研究普通 `updateScript` 动态UPDATE，保留21字段逐项检查与第二读取、仅选中字段写入、原始参数顺序、空更新的连接／时钟行为、两次独立changes读取和通知。toggle仍直接委托，两个legacy claim路径不在本批。实际SAVE／TOGGLE和普通installer的事务、资源／state及文件清理必须保持。首轮实际Electron85原生／38接缝／10负对照／3限定DDL通过，237连接全关；完整严格类型两套、typed及full lint、12组计划／32组成本和独立最终证据复核通过。父代理接受已披露的有限非高频构造开销，按持续授权激活普通updateScript/helper及永久测试。执行合同为project/drizzle-user-script-update.md，完整产品验收已在PR58／squash52eccfa／精确PR8CI47633338384完成，full4675／UI23／build及正常hooks、立即push通过。

### A7f：独立 legacy 认领保留原生（2026-12-06 实际证据与独立复核通过）

仅将 `claimLegacyScriptIdentity` 的一条 `UPDATE OR IGNORE` 登记为明确已审定的原生例外，产品原文及既有测试保持。Drizzle0.45.4公开UPDATE不能表达该冲突策略；首轮实际Electron11normal／3policy共8变体／12seams／6lifecycle通过，25连接全关。canonical UNIQUE和两个trigger诊断证明普通UPDATE、catch-false和预过滤不能完整保留原行为。独立RETENTION_GO后，父按持续推进授权采纳；A7e精确集成通过且384执行输入未变。执行合同见[独立认领规范](../../spec/project/drizzle-user-script-legacy-claim.md)。实际installer使用的 `updateScriptWithLegacyClaim` 及其两条普通UPDATE仍待单独设计，不由本例外收口。正常提交推送、PR59CI47754378886、squashb845385同受测树及精确PR8CI47756294340均已通过；首次pre-push EPERM与同提交完整重试记录保留。

### A7g：事务式 legacy 认领与内容更新（2026-12-07 实施 GO）

A7f已集成b845385且精确CI47756294340通过。只迁移updateScriptWithLegacyClaim的两条普通UPDATE，保留一个现有事务、两次时钟、17字段双读取／selected-only及未读的四设置字段、严格changes===1、空内容回滚、第二句原namespace筛选和通知／catch边界。实际installer的资源／state／文件清理、local／remote／update-service入口行为保持。独立源码评审及四项澄清已采纳；完整strict／原生55／接缝32／因果8／有限成本和真实WAL installer对照已在首轮通过，176连接关闭，418输入稳定。独立实际证据IMPLEMENTATION_GO后按持续授权进入产品实施，最终本地与远端验收仍待完成。详见[设计](./research/a7g-transactional-legacy-design.md)与[独立复核](./research/a7g-transactional-legacy-design-review.md)。

> **2026-11-07 启动评审**：阶段2已合入dev并归档。当前schema为25表（24个应用表和迁移
> 台账）、82个INTEGER时间列；旧计数只作历史估计。新基础代码位于`src/main/db/`，既有
> `electron/`生命周期与repository暂留原位，不同时做目录迁移。用户已授权继续后续阶段。

### 首个可验收切片 A0：Drizzle schema 与客户端

- 固定并验证兼容的`drizzle-orm`/`drizzle-kit`，完整映射030之后的表、列、空值、默认值、
  唯一/部分索引、CHECK、FK和BLOB；时间列采用timestamp_ms，外部接口仍是整数毫秒。
- 客户端封装现有better-sqlite3连接，不打开第二连接、不在import时初始化数据库或读userData。
- 使用临时库验证schema元数据等价、Date/数字边界、epoch0/null、BLOB与事务回滚；
  既有IPC结果、备份/failure marker和R4提交后通知不变。
- 此切片不启用Drizzle迁移器、不写`__drizzle_migrations`基线、不重写业务查询；生成配置
  仅供后续显式schema生成。A0通过后进入A1迁移基线及安全装配，再逐域查询替换。

### R1 Drizzle ORM + drizzle-kit（D12，A3）
- `src/main/db/client.ts`（`drizzle(sqlite, { schema })`，pragma WAL/foreign_keys/busy_timeout 保留）、`schema.ts`（实测25张表，时间列 `integer({ mode: 'timestamp_ms' })`，与阶段2毫秒列一致）、`migrate.ts`（安全装配后使用Drizzle migrator）。
- 历史 001–030 作为**基线**：`drizzle/0000_baseline.sql` = 030 之后的完整 schema；已有库必须验证可信资源、连续版本/名称台账及完整物理结构，安全备份后才登记Drizzle基线，不能只检查version最大值。旧迁移保持冻结，目录迁移时移到 `src/main/db/legacy-migrations/`，供新库及未到030的旧库升级，再交给Drizzle。
- 以原估计 249 处 `prepare()` 为调查起点，逐域改 Drizzle query builder；验收清单明确的原生例外保留，包括 A6e/A6f 的两条初始化语句和 A7f 的独立 legacy 认领 UPDATE OR IGNORE。114 处 `as Row` 由 `$inferSelect` 消除；`userScript/mutations.ts` 动态 SET 用 `.set(partial)`。
- `initDbAtPathWithMigrationSafety` 的备份 + failure marker 包住 `migrate()`。
- `drizzle.config.ts`；`pnpm db:generate` / `db:migrate` 脚本；`DATABASE_SCHEMA.md` 改为"schema.ts 为准 + 表说明"。

### A2g Recent-list acceptance clarification (2026-11-20)

The final problem-query migration retains all rows and original-site navigation.
Nullable or otherwise route-invalid IDs must not offer working notes/detail
buttons: disable only those actions with a visible accessible reason, using the
existing main route ID policy unchanged. Recent output types reflect null IDs;
detail parent IDs remain string. This bounded compatibility correction is not
permission for the phase-4 renderer redesign, data repair or broader route changes.

### A3a Submission-read acceptance clarification (2026-11-20)

Preserve all existing submission read results and errors, including all baseline
fields, nullable IDs, raw timestamps and native parameter limits. Correct the
read-only timeline submission ID output to allow already-returned null; keep
request/problem IDs, metric outputs and LLM privacy allowlist unchanged. Empty
first-AC batches must still acquire no database. Submission writes remain separate.

### A6d Site Update Implementation Boundary (2026-12-01)

Parent accepts the exact update-only implementation after complete strict2,
Git provenance, actual-native255/controlled36/unsafe17/qualifiedDDL6 and final
independent design review. Preserve raw13/twelve targets, full spread with
explicit undefined/ignored getters, separate read/write handles, original id,
eager prepare before JSON, completely ignored result and sites event/true tail.
Keep original import builtin/catch/count and absent direct-update IPC policy.
Frozen030/A6a projection prerequisites and measured construction/maximum-import
regressions are explicitly accepted in project/drizzle-site-update.md. Retain
the first failed harness expectation and separately passing corrected probe;
no candidate repair was needed. No other site/public/security/schema/history/
recovery/UI or old-test changes. Subsequent permanent143focused/47IPC/native16,
independent strict2/lint/UTC682, first DB1916/full246files4036 without skips,
app48/UI18/build pass. First native test-readback contamination failure and the
exact assertion-order correction remain retained; no product repair or weaker
assertion. Work4347ba2 passes normal hooks/immediatepush; PR48CI46655560818
passes, squashb64134e matches testedtree315c33c2, then PR8CI46657156617 passes.
Only this bounded slice is accepted; remaining lists/seeds/phase3 stay open.

### A6e：保留内置站点的原生 UPDATE（2026-12-02 已决定）

启动时只补齐七个内置站点缺失的元数据，不改变已有站点的启停状态、自定义站点、触发器、故障处理或通知顺序。服务无输入参数，每次 INSERT 后自行构造八字段对象，不接受来自 IPC、导入、设置或数据库行的绑定对象。

临时库对照和独立复核完成后，维护者决定保留原生 SQLite UPDATE，不迁移这条语句，也不放宽命名绑定约定。该决定不涉及 INSERT、两个站点列表或任何公共 API。

### A6f：保留内置站点的原生 INSERT OR IGNORE（2026-12-02 已采纳）

维护者采纳独立复核建议，保留 `seedBuiltinSites()` 的原生 `INSERT OR IGNORE`，从待迁移项中移除。延续现有七站初始化、冲突处理及通知行为，采用 [内置站点初始化规范](../../spec/project/drizzle-site-seeding.md) 记录的明确例外。A6e 的原生 UPDATE 决定继续有效；两个站点列表和阶段 3 的其余工作仍待完成。

### A6c Site Creation Acceptance Boundary (2026-12-01)

Parent accepts bounded create-only implementation after both full strict
programs, original Git provenance, actual native219/controlled56/unsafe11/DDL6
and independent review. Preserve eager14raw bindings, every original getter/
JSON/UUID/clock stage, wholly ignored result, unconditional sites event and
captured return. ExplicitNULL equivalence is limited to frozen030; disclosed
construction/trigger/internal-FK-plan overhead is accepted, not claimed equal.
No public/schema/history/recovery/import/security/UI or existing-test changes.
Permanent111focused/112IPC/native15, independent strict2/fullLint/UTC503 and
first DB1773/full244files3846without skips/app48/UI18/build pass on864stable
sources. Work818ed99 passes normal hooks/immediatepush; PR46CI46621173352 and
squash458840c preserve testedtree80e80abe, then PR8CI46623007913 passes.
At that handoff only A6c was accepted; A6d update-only static research was NOTGO
pending exact compiler/native/plan-cost evidence and independent approval.
The later A6d implementation boundary above supersedes that historical hold.

### A6b Site Toggle/Delete Acceptance Boundary (2026-12-01)

Parent accepts the exact two-mutation design after both full strict programs,
actual-native137differentals/21controlled seams/7negative controls/3qualifiedDDL
and independent review. Preserve three toggle bindings, one delete binding and
SQL literal builtin0; original clocks, two changes reads and middle event stay.
Deletion authorization remains SQL-only with native credential FK cascade, not
the DTO's boolean interpretation. No other site/shared/security/UI/schema/history/
recovery policy changes. Permanent regression/native/IPC and independent UTC289
pass; first native15/DB1662/full3623/UI18/build and normal hooks pass on859stable
sources. PR44CI46585702241/squashb5307b3 retain the tested tree, followed by green
PR8CI46587063065. At that earlier checkpoint only A6b was accepted; A6c create
research/precheck was NOTGO until exact compiler/native/plan evidence and
independent design review. The A6c acceptance above supersedes that earlier hold.

### A6a Site Detail Accepted Scope (2026-11-29)

Parent accepts the independently reviewed detail-only design after both full
strict type programs and actual-native438differentals/9controls/3qualifiedDDL
checks. Convert only getSiteById, preserving one raw bind, sixteen raw columns,
the unchanged thirteen-key mapper and current public string-ID result. Accept
the exact stored-ID NULL invariant only as an unreachable equality diagnostic.
Do not change lists, mapper/shared types, writes/seeding/import/security/UI or
schema/history/recovery/version. Frozen030 qualification is explicit; missing
projection-only columns are not equivalent to SELECT-star. Existing native
site/credential safeguards stay exact. Permanent caller/import/IPC/native and
independent/full gates were required at this design checkpoint. Final acceptance
now passes full3473/UI18/build and normal hooks, PR42CI46260979127 and squash
881d809 with tested-tree equality, then PR8CI46261969655. This accepts only A6a;
the remaining site queries, domains and phase3 are not complete.

### A5f Recovery Prerequisite Approval (2026-11-29)

Acceptance checkpoint: final independent/local/native/UI/build and required
PR40/PR8CI pass; squash50e3581 preserves the tested tree. Phase3 stays in_progress.
Next-site research/precheck does not authorize implementation or expand nullable
IDs into credential, import, create or UI action contracts.

User accepts the proposed narrow fix after global recovery cleanup ENOTEMPTY.
Make removal of an already-verified and closed disposable reconstruction resilient
to a bounded set of native retries, while preserving every final-error/startup
block and all current/source data. Retain the failed forensic fixture unchanged.
No other recovery, A5f query/UI, migration/history, schema or release change.
Complete independent/native/full acceptance before normal push and integration.
The first sync-options-only candidate failed actual-runtime controlled locks;
do not ship it on the strength of passing mocks. An effective replacement must
retain the same public API and wait for cleanup before any current-state access.

### A5f Notes Full-Read Contract

Parent accepts the coherent three-read scope after A5e/handoff4c5e346 and green
PR8CI46155052596. Actual-native241 checks/230 differential operations and
independent design review support implementation, not final acceptance.
Preserve ten-column raw reads/nine-key output, one/zero/one binds, stored IDs,
all rows, DESC-only ordering and unchanged file fallback. Separate nullable
read from string-ID create types. Approve bounded invalid-ID list actions,
tagged keys, raw unknown labels and isolated keyboard handling. Approve private
nullable batch deletion only after native lookup/missing detection, path binder
reproof and the precise old observer/type exceptions in drizzle-notes-reads.md.
Explicitly qualify frozen030; damaged missing-projection-column behavior is not
equivalent. No schema/history, input widening, dual-store repair or release.
The notes action policy must match the installed unchanged IPC schemas, including
their Unicode code-point length1..200. The earlier UTF-16 design assumption is
corrected after executable equivalence evidence; valid astral IDs stay actionable.

### A5e Notes Creation Acceptance (2026-11-28)

After A5d/handoff integration4fe73b3 and green PR8CI46133166016, parent accepts
actual-native197 feasibility and independent create-only design review. Preserve
nine raw bindings with the public CTE INSERT SELECT and an eager typed prepare
factory. Keep all three parent/title reads at their original file/prepare/event
stages and ignore the native result, including successful IGNORE0. Accept the
explicit ten-column versus old nine-column omission only on frozen030 (nullable
deleted_at without default), not arbitrary altered DDL. Startup guards remain.
Measured trigger spool/small-construction cost is disclosed, not performance
equality. No old observer exception, three full reads, public API/UI, schema,
history or dual-store repair is included. Formal service/native/app/full gates
remain required before acceptance; this is implementation GO only.

### A5d Notes Content Acceptance (2026-11-28)

After A5c integration/handoff, parent accepts the independently reviewed
content-only conversion backed by actual-native feasibility92 checks. Preserve
four original raw arguments, file/clock/count/write ordering, lookup outside the
catch and ignored native result. Successful zero-change run still emits/returns
true; this is a preservation exception, not a new notification policy. Files are
not restored by SQL rollback. Creation/full reads/public types/IPC/UI/schema and
dual-store repair remain excluded. No weaker old assertions or bind-order waiver.

### A5c Notes Deletion Acceptance (2026-11-28)

After A5b integration, parent accepts the independent DELETE-only precheck.
Preserve one raw binding/native result, original lookup and files-first effects,
both changes reads, NULL-list/batch partial success and caller transaction/events.
SQL rollback must not be described as restoring files. No content/create/full-row
read or public contract/schema/storage repair is included. The content builder's
changed parameter order requires separate acceptance, not weaker trace tests.

### A5b Notes Title/Type Acceptance (2026-11-28)

After A5a integration, parent accepts the independently reviewed two-UPDATE
slice: title and type metadata only. Preserve raw binding, original native
result/error semantics, clock/acquisition order, both changes reads and existing
caller transaction/events. Markdown/assets must remain untouched on success
and failure. No public union/IPC/UI/schema/history or other notes query change.

An explicit caller-owned handle is approved for these two write helpers. Actual
better-sqlite3 differential and isolated real-app acceptance are required; the
alternate-driver research probe alone cannot certify malformed binding behavior.

### A5a Notes File-Path Read Acceptance (2026-11-27)

After A4d and its handoff integration, parent accepts the independently reviewed
four-read notes slice. Preserve file-path row presence, native equality/errors,
original read/FS/write/clock/event order and caller-owned transactions. No other
notes query, write, storage, IPC/UI/nullability policy or schema changes.

The query helper uses an explicit caller-owned handle. Damaged-DDL parity covers
native class/code/identity and failure stage, not identical quoted identifier
wording. Isolated actual Electron/SQLite/storage acceptance must accompany the
conversion; mocked storage alone is insufficient. Existing dual-store partial
effects remain documented, not silently repaired. Later notes work stays separate.

### A4d Runtime Recompute Acceptance (2026-11-27)

After A4c integration, parent accepts the independently reviewed runtime-only
recompute conversion. Preserve daily/all/selected results, native effects and
failures, clocks, ordering and existing notification behavior. Keep migration030
and its historical recompute dependency at their exact paths and bytes during
A4d/R1. No historical forwarding shim, shared rewrite, schema or public API change.

Runtime INSERT compatibility is limited to the unchanged frozen030 physical
schema/defaults, not arbitrary altered defaults or intermediate historical DDL.
Preserve late NULL-cache failure after fact conversion. Existing single-day
success emits even IGNORE0; all-days late failure can retain earlier autocommit
writes without an event. Selected dates retain per-success emission. These are
narrow preservation exceptions, not a new notification policy.

The exact-location freeze applies to A4d/R1, superseding only a perpetual-location
reading of earlier research. R2/R5 still requires electron/ removal. Historical
relocation needs a separate approved plan and graph/history/recovery-equivalence
acceptance; it is not authorized now. If that proof fails, R2 stays incomplete.

### A4c Insight List Acceptance (2026-11-27)

Parent accepts the independently reviewed four-list scope after A4b2 integration.
Preserve timeline/revisit/wrong/unreviewed rows, raw values, native limits,
ordering and original clock/error behavior. Timeline/unreviewed read IDs allow
NULL. Wrong IDs become conservatively nullable in types although their equality
join excludes NULL at runtime; revisit remains string using the existing joined
NOT NULL visit FK. No schema repair or request widening.

Dashboard keeps every canonical-URL action and existing loading/empty states.
Wrong/unreviewed row identity uses the required unique platform/problem tuple;
timeline identified and anonymous keys use separate tagged domains. Anonymous
identity remains positional. This bounded key correction preserves data and
navigation; it does not approve broader phase4 work or a stable anonymous-ID
model. AI/export privacy projections stay unchanged. Recompute remains separate.

### A4b1 Native UI blocker acceptance (2026-11-23)

Actual Electron diagnostics prove the existing shell router's rapid-tab effect
calls flushSync during React rendering. Parent accepts a bounded prerequisite
fix so native acceptance is console-clean rather than suppressing the warning:
non-transition updates remain direct, while a genuine native View Transition
callback still commits the new route before snapshot capture. Preserve tab
selection, burst threshold, stale-callback protection and animation behavior.
This permits ShellRouter.tsx and its transition regression tests only, not a
phase4 router redesign. Native trend assertions remain unchanged.

### A4b2 Streak acceptance boundary (2026-11-20)

Parent accepts the independent daily-read precheck's separate streak scope after
A4b1: preserve current/longest numeric outputs, qualification thresholds, loops,
clock and invalid-day failure timing. Single NULL/invalid rows and paired invalid
rows retain their different existing outcomes. Only streak SELECT and stats-local
dayDiff nullable narrowing change; shared calendar inputs/outputs stay untouched.

### A4b1 Daily-read and chart safety acceptance (2026-11-20)

Parent explicitly accepts the independently reviewed nullable daily-read output
policy and narrow chart consumer correction. Preserve every existing row, raw
day string/null, count, order, limit, cutoff, loader and AI JSON behavior. Both
trend charts must give each row its own categorical position so NULL dates
cannot steal real-date coordinates. NULL displays only as "日期缺失"; nonnull
strings retain existing tick/full-tooltip formatting. This is an intentional fix
of a demonstrated chart bug, not a claim of identical old UI behavior.

This limited phase3 renderer-consumer safety exception is not phase4 redesign.
Only four trend reads, corresponding read types/shared AI shape and the two chart
axes/labels change. No schema/data repair, writer/input/time validation, loader,
privacy/export version, broad UI/layout or historical migration changes. Streak,
insight lists and recomputation remain separately accepted slices.

### A4a Basic-statistics acceptance boundary (2026-11-20)

After A3 acceptance, convert only platform distribution, single-problem visit
aggregates and latest activity time. Keep existing signatures, exact scalar values,
NULL-duration AVG semantics, native SUM overflow and raw latest timestamps. No
new output/nullability/UI decision, filters, date calculations or transaction is
needed. Trends, streak, insight lists and migration-coupled recompute are separate.

### A3b2 First-AC acceptance boundary (2026-11-20)

Convert only the two first-AC state mutations, preserving raw values, original
status transitions, affected-day ordering, actual UPDATE execution, native
failures and caller-owned transaction/notification semantics. Recompute must
prepare all three statements before consuming any iterable, including empty or
throwing inputs. No changes to imports/batch orchestration, read queries, schemas,
migrations, time validation or public outputs. Parent accepts the independent
A3b2 precheck after A3b1 local acceptance; implementation waits for its integration.

### A3b1 Supported-schema acceptance boundary (2026-11-20)

Submission INSERT conversion preserves current frozen030 data/default behavior,
notifications, statement ordering and raw/native values. It does not promise
equivalence after arbitrary manual DDL changes to omitted columns/defaults/views.
Do not weaken startup validation or silently claim per-write schema checks. Keep
damaged-schema failures native and synchronous, without requiring identical
qualified-column wording. Only upsertSubmission changes; first-AC writes remain
separate. This scope is explicitly accepted after independent design review.

### R2 目录迁移（D2、D3）
- `src/main/index.ts`（< 150 行）：`import './env-setup'` → `bootstrapServices()` → `registerIpc()` → `createShellWindow()`；22 个模块级 `let` 收进 `AppContext` 对象由 `bootstrapServices` 返回。
- `src/main/services/{problem,submission,tracking,stats,ai,notes,backup,site,user-script,credential,cookie,coach,browser,window,download,rating,diagnostics}/{types.ts, procedures/, lib/}`：
  - `types.ts` = 该域的 zod 输入/输出 schema（从 `src/shared/types` re-export 或本域私有）。
  - `procedures/` = 每个 IPC 动作一个文件，`createX(input): XOutput` 形状，内部 `safeParse` + 调 `lib/` + Drizzle。
  - `lib/` = 现有 service 类（`TabManager`、`CoachOrchestrator`、`UserScriptService`…）与 repository 逻辑。
- `src/main/ipc/{domain}.handler.ts` 薄层：`setupProblemHandlers()` 只做 `handleFromShell(IPC_CHANNELS.PROBLEM.X, schemas, (_e, input) => procedure(input))`；`ipc/index.ts` 汇总；`trustedSender.ts` 移到 `ipc/guard/`。
- 3 个胖 handler 主体进 procedures（`user-script/procedures/import-from-file.ts`、`confirm-remote-install.ts`、`coach/procedures/trigger-hint.ts` + `lib/demo-hint-ladder.ts`）。
- `adapters/`、`parsers/`、`sites/` 合并为 `services/site/lib/adapters/`；`scripts/` → `services/user-script/`；`windows/` + `browser/` → `services/browser/` 与 `services/window/`；`shared/` → `src/main/lib/`（主进程内共享）。
- `vite.config.ts` main entry 改 `src/main/index.ts`；preload 路径同步；`electron-builder.json5` files 白名单同步；`tests/packaging` 守卫同步。
- 每个域目录保留 README（项目约定，`test:docs` 检查）。

### R3 三个超长文件拆分（高-3、高-4）
- `main.ts` 945 → `index.ts` < 150 + `app/bootstrap-services.ts` + `services/window/lib/create-shell-window.ts`（窗口构造、`will-navigate`、`setWindowOpenHandler`）+ `services/window/lib/shell-shortcuts.ts`（`before-input-event` 分派）+ `services/browser/lib/tab-manager-callbacks.ts`。
- `TabManager.ts` 2278 → `services/browser/lib/{tab-manager.ts (< 600), navigation-policy.ts, view-lifecycle.ts, tab-events.ts, tab-ordering.ts}`；`NavigationDecision` 判别联合（阶段 0 已做）。
- `CoachOrchestrator.ts` 1415 → `services/coach/lib/{coach-orchestrator.ts (< 400), contest-auditor.ts, llm-hint-coordinator.ts, session-event-router.ts}`。

### R4 收敛项（重复造轮子 A6/A9/A12、B7/B9）
- `tabSessionStore.ts` + `applicationSessionStore.ts` → `src/main/lib/atomic-json-snapshot-store.ts`（泛型，约 200 行）+ 两处 30 行适配。
- 12 处手写 debounce/throttle → `src/main/lib/timing.ts`；`DebouncedWindowFollower` 用之。
- 9 处 `Set<callback>` 事件总线 → `src/main/lib/typed-emitter.ts`（`EventEmitter` 泛型包装）。
- `trustedSender` 的 shell/coach 两套 `handleFrom*/onFrom*` → `createGuardedIpc(kind)`。
- `adapters/registry.ts` + `parsers/registry.ts` → 一个 `site-registry.ts`。
- `Math.random().toString(36)` 5 处 → `crypto.randomUUID()`。
- `parseRuntimeMs/parseMemoryKb`、`getLastActiveTime` 各留一份。

### R5 文件名 kebab-case（D7）
- 283 个非组件文件 `git mv` 到 kebab-case（`TabManager.ts` → `tab-manager.ts`），紧接 R2 目录迁移在同一分支完成，避免两次大 diff；`git log --follow` 可追踪。
- 目录 6 个 camelCase → kebab-case。
- eslint `unicorn/filename-case` 或自写守卫锁住（组件 `.tsx` PascalCase、hook `useX.ts` 例外）。

### R6 日志 scope、错误类（中-4、低-3）
- 所有 procedure 用 `logger.scope('domain:action')`（模板 `api-module.md`）。
- `src/main/lib/errors.ts`：`AppError(message, code)` 基类；5 个孤立 Error 子类继承之并带 `code`（对应 `errorCodes.ts`）。

## Acceptance Criteria

- [ ] `algo-electron/electron/` 目录不存在；`src/main/` 结构与 `backend/directory-structure.md` 一致（每个域有 `types.ts` + `procedures/`）。
- [ ] 应用查询不再使用裸`prepare`或手抄`as Row`；冻结legacy migration、schema校验、pragma和迁移恢复基础设施为明确且测试覆盖的例外。A6e/A6f 内置站点 UPDATE、INSERT OR IGNORE 和 A7f 独立 legacy 认领 UPDATE OR IGNORE 也是有原生对照证据的明确例外，不用全局grep=0迫使不等价改写。
- [ ] 新库从零启动：legacy 001–030 → drizzle 基线 → 后续 drizzle 迁移；旧库（rc.1 + 030）启动：直接识别基线；两条路径各有测试。
- [ ] `src/main/index.ts` < 150 行；`tab-manager.ts` < 600；`coach-orchestrator.ts` < 400；全项目无 > 700 行的非注入脚本 TS 文件（注入脚本模板与 `.d.ts` 例外清单写在守卫）。
- [ ] 每个 `ipc/*.handler.ts` 的 handler 体 ≤ 5 行（守卫统计）。
- [ ] jscpd < 2%（合并双胞胎 store 后应降至约 1.4%）。
- [ ] 文件名守卫 0 违规；`git log --follow src/main/services/browser/lib/tab-manager.ts` 能追到 `electron/browser/TabManager.ts`。
- [ ] `pnpm test:all` + `pnpm build:win` + 安装包升级启动。
- [ ] `docs/DESIGN/SYSTEM_ARCHITECTURE.md`、`DATABASE_SCHEMA.md`、各域 README 重写；`test:docs` 通过。

## Out of Scope

- 广泛渲染层重构（阶段4）；已明确批准的A2g无效ID操作、A4b1日期图表consumer-safety及其原生验收发现的局部路由生命周期修复、A4c洞察输出/key消费者边界除外。测试目录重排（阶段 5，但本阶段搬源码时**同步移动**对应测试文件到 `tests/unit/services/{domain}/` 的临时位置，避免 import 断裂）。

## Notes

- 前置：阶段 2（shared types、毫秒时间戳）。
- 顺序：R1（Drizzle，在旧目录内完成，先 problem/submission/stats 三域验证模式，再推全）→ R2 + R5（一起，单独大 PR）→ R3 → R4 → R6。
- 这是最长的阶段（10 天），R1 与 R2 分别一个 PR；R2 的 PR 只做移动与 import 修正，不改逻辑（reviewer 可用 `git diff -M` 看到零逻辑变更）。
- 风险：Drizzle 对 SQLite 的 `INSERT … ON CONFLICT` 与部分原生 SQL（`COALESCE`、`CASE WHEN`）需用 `sql` 模板；`BARE_SQL_BUDGET` 守卫改为允许 `sql\`\`` 只在 `db/` 与 `lib/queries/` 中出现。

### CI/native input recovery (2026-12-03 authorized)

The maintainer requests repair of the dependency-install timeout, daily Tooltip
empty-label failure and interrupted tab drag discussed after PR51. Preserve full
checks and UI behavior; acceptance requires discriminating failure evidence and
meaningful regressions, not reruns alone. See [bounded plan](./research/ci-native-input-recovery.md).

Maintainer clarification: native UI was disturbed by manual mouse/window movement.
Reset ordinary fixture startup to center; preserve chart behavior and assertions.
Keep the independently proven install recovery and interrupted-drag cleanup.

### A7h：GM 值读取（2026-12-08 实施 GO）

A7g已通过PR60/精确CI47988710581。按独立DESIGN_GO仅迁移getUserScriptValue/listUserScriptValues两条SELECT；保持原mapper/JSON.parse/原始时间/顺序和错误，schema-derived child id如实可空，runtime产品不改。其余子表及set/delete留后续。永久有限oracle/focused/native/runtimecaller、独立全范围review及正常本地/远端门仍待完成。

### A7i：GM 值删除（2026-12-08 实施 GO）

A7h已通过PR61/精确CI48021066473。仅迁移deleteUserScriptValue的一条DELETE，保持2原始绑定、native结果与两次changes读取、通知及异常/事务。NULL/空child ID、墓碑父保持；真实runtime无论仓库boolean均清缓存，抛错则保持。独立设计和规范GO后实施；setter/其他子表/运行时产品不在本批。

### A7j：GM 值写入（2026-12-08 实施 GO）

A7i已通过PR62/精确CI48036493575。仅迁移setUserScriptValue的identity SELECT/UPDATE/INSERT，保持验证/序列化/取库/时钟/UUID/通知/缓存顺序和2/3/6原始绑定。nullable存储ID的原null返回如实声明string|null；仍是SQL等值NULL空更新并通知。runtime保留optional-chain及直接/外层事务差异，产品不改。独立设计与规范GO后实施。

### A7k：脚本资源读取（2026-12-08 实施 GO）

仅迁移 listUserScriptResources 两条 SELECT，保留 kind 先分支、2/1 原始绑定、完整13列/两排序和原始 BLOB/三时间。schema-derived ID 如实可空；既有 kind/encoding 单一类型导出。runtime 产品和其加载/材料化错误阶段保持。前序精确集成、独立设计/规范及来源重核全部通过。

### A7l：脚本资源删除（2026-12-09 实施 GO）

仅迁移deleteUserScriptResources单条DELETE；保留scriptId原始绑定、native RunResult、两次changes读取与数字返回/通知顺序。资源替换的逐项和部分写入行为、真实installer的事务/事件/文件清理保持。A7k精确集成、独立设计/规范与来源重核已通过。

### A7m：脚本资源 upsert（2026-12-13 实施）

仅迁移 upsertUserScriptResource 的身份 SELECT、UPDATE 与 INSERT；保留校验顺序、单次时钟读取、UUID 时机、3/9/13 原始绑定、与 NULL 等值的零行更新和每次写入后的通知。公共返回类型如实允许可空（仅已有 NULL 子 ID 时返回 null）。replaceUserScriptResources 与真实 installer 的产品代码不变。A7l 已精确集成。
