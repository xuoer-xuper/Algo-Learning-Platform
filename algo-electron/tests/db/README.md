# DB Tests

## 1. 职责

`tests/db/` 覆盖 SQLite migration 辅助逻辑和 repository 读写行为。涉及 `better-sqlite3` 的测试需要用 Electron Node 运行。

## 2. 当前覆盖

- `user-script-resource-upsert.test.ts` / `user-script-resource-upsert-oracle.ts`：冻结旧 wrapper 的身份查询、UPDATE 与 INSERT，验证 3/9/13 原始绑定、校验顺序、时钟／UUID 时机、空子 ID 的零行更新、软删除父脚本不被过滤、未修剪的 scriptId/key/sourceUrl 绑定、两个分支的失败、约束与触发器结果、事务缓冲，并钉住交给原生驱动的三条 Drizzle 语句（语句原文在 oracle 模块里只有一份）。`user-script-resource-upsert-native.test.ts` 对照实际 Electron 中两种资源、空子 ID、软删除父脚本、UNIQUE／外键／触发器 ABORT／IGNORE、事务与重开行为，同样钉住语句原文，由 DB/all runner 串行执行并精确排除出 Vitest。
- `user-script-runtime-fixture.ts`：runtime repository 切片共用的差分夹具（非测试文件）。同一场景在相同的基线库上分别对冻结 oracle 与产品实现运行，比较结果、调用轨迹、事件、语句形状与绑定以及整库状态；同时保留交给原生驱动的 SQL 原文供路由断言，并提供不参与记录的观察读取。
- `user-script-runtime-native-fixture.ts`：runtime repository 切片共用的真实 Electron 夹具（非测试文件，不依赖 Vitest）。套件开始时生成一份冻结模板库；每个场景在模板副本上对冻结 oracle 与产品各运行一次，固定时钟并记录 UUID 请求、通知、语句形状／原文与绑定，比较列出的各表整表状态，结束时证明全部句柄已关闭。

- `user-script-resource-delete.test.ts` / `user-script-resource-delete-oracle.ts`：冻结旧 DELETE 和 wrapper，验证原始单绑定、原生结果、计数与通知顺序。`user-script-resource-delete-native.test.ts` 对照实际 Electron 中多资源／空 ID／墓碑父、触发器、只读、事务与重开行为，由 DB/all runner 串行执行并精确排除出 Vitest。

- `user-script-resource-reads.test.ts` / `user-script-resource-reads-oracle.ts`：冻结两条旧 SELECT 和 wrapper，验证完整 13 列、原始 BLOB／时间、1/2 参数及两条排序。`user-script-resource-reads-native.test.ts` 对照实际 Electron 中的 NULL／空 ID、墓碑父、只读、事务与重开行为，由 DB/all runner 串行执行并精确排除出 Vitest。

- `user-script-value-set.test.ts` / `user-script-value-set-oracle.ts`：冻结旧 setter 与三条 SQL，验证 identity SELECT、普通 UPDATE／INSERT 的精确绑定和准备／取值／通知顺序。`user-script-value-set-native.test.ts` 保留 NULL／空身份、墓碑父、约束／触发器／只读及外层事务行为，由 DB/all runner 串行执行并从 Vitest 精确排除。

- `user-script-value-delete.test.ts` / `user-script-value-delete-oracle.ts`：单条 GM 值 DELETE 对照冻结旧 SQL／完整 wrapper，覆盖两个原始绑定、精确原生结果、两次 changes 与事件／异常顺序。`user-script-value-delete-native.test.ts` 验证 NULL／空子 ID、墓碑父、命中／缺失的只读错误、触发器、连接和既有事务通知，由 DB/all runner 串行执行并从 Vitest 精确排除。
- `user-script-value-reads.test.ts` / `user-script-value-reads-oracle.ts`：两条 GM 值读取对照独立旧 SQL/mapper，验证完整六列、原始时间、可空子 ID、精确参数、JSON 解析与错误顺序。`user-script-value-reads-native.test.ts` 通过 DB/all runner 串行验证实际 Electron/SQLite 的绑定、只读与连接行为，并从 Vitest 精确排除。

- `user-script-list-reads.test.ts` / `user-script-list-oracle.ts`：两条完整用户脚本列表与独立原 SQL／mapper 对照，验证二十七列、三个原始时间、零绑定、活动/启用条件、原顺序及可空 ID 行保留。
- `user-script-list-native.test.ts`：DB/all runner 串行执行的实际 Electron 列表差分，验证原生绑定、原始标量、严格布尔、事务／只读／连接行为与显式投影范围；从普通 Vitest 精确排除。
- `user-script-delete.test.ts` / `user-script-delete-oracle.ts`：独立冻结原物理 DELETE 和完整 wrapper，对照单个原始绑定、原生结果、两次 changes 读取、错误与通知顺序。
- `user-script-delete-native.test.ts`：实际 Electron 验证物理墓碑删除、四类外键级联、触发器、只读／事务／真正 COMMIT 失败与连接行为；由 DB/all runner 串行执行，Vitest 精确排除。
- `user-script-create.test.ts` / `user-script-create-oracle.ts`：创建对照独立原 SQL／完整 wrapper，检查二十六个原始绑定、二十七列、提前准备与 getter 顺序、默认值、原生结果和 IGNORE 通知／返回身份。
- `user-script-create-native.test.ts`：实际 Electron 验证创建的原生约束、绑定顺序、重复身份保留子记录、trigger、实际 COMMIT／嵌套通知和连接行为；新建隔离样本并保留失败证据，由 DB/all runner 串行执行，Vitest 精确排除。
- `user-script-update.test.ts` / `user-script-update-oracle.ts`：普通动态更新对照独立旧 SQL／完整 wrapper，检查二十一字段的选中列、原始绑定、双 getter、空更新的取库／时钟和两次 changes 读取。
- `user-script-update-native.test.ts`：实际 Electron 验证 UPDATE OF 仅观察选中列、约束／trigger、原生绑定、事务／实际 COMMIT、连接及大脚本写入；通过 DB/all runner 串行执行并从 Vitest 精确排除。
- `user-script-detail-reads.test.ts` / `user-script-detail-oracle.ts`：用户脚本三条点查与 legacy 包装函数对照独立原 SQL／mapper，覆盖二十七列和键顺序、原始时间、严格布尔、可空身份、精确 namespace 分支与参数、错误及按 ID 存储身份不变量。
- `user-script-detail-callers.test.ts`：代码查看、外部编辑、删除和更新服务的点查调用边界回归；列表和公共字符串输入规则不随点查迁移改变。
- `user-script-detail-native.test.ts`：DB/all runner 串行执行的真实 Electron 原生点查差分，使用新建合成临时库，覆盖原生绑定、只读、事务／连接生命周期与 frozen030 显式投影限定；从 Vitest 精确排除。
- `site-update-writes.test.ts` / `site-update-oracle.ts`：143 项更新与独立原 SQL／完整当前旧服务对照，验证十三参数、完整展开、双连接、准备／JSON 顺序、忽略结果与导入覆盖边界；旧详情的显式投影和 mapper 保持。
- `site-update-native.test.ts`：16 组由既有 DB/all runner 串行执行的真实 Electron 专项，覆盖原生绑定、全部 SET 目标／OLD-NEW 值、触发器、实际 COMMIT、连接生命周期、11 项负控和六类损坏 DDL 限定；不替代安全启动、真实 IPC 或安装验收。
- `site-create-writes.test.ts` / `site-create-oracle.ts`：111 项创建行为回归，以独立原 SQL／完整旧函数验证十四个参数、提前准备、getter／JSON／UUID 顺序、忽略结果、导入计数及异常边界。
- `site-create-native.test.ts`：15 组真实 Electron 原生测试，使用未修改的 legacy-only 临时初始化入口，覆盖约束／触发器／实际 COMMIT／连接生命周期及六类 DDL 限定；不替代默认安全启动、真实凭据或安装验收。
- `site-toggle-delete-writes.test.ts` / `site-toggle-delete-oracle.ts`：启停／删除对照原 SQL 和完整旧函数，验证原生绑定、时钟／结果／通知顺序、内置标记 SQL 限制、级联、触发器和事务边界。
- `site-toggle-delete-native.test.ts`：既有 DB/all runner 下的独立真实 Electron 套件，验证当前实现的原生写入与凭据级联；不替换既有站点或恢复测试。
- `site-detail-reads.test.ts` / `site-detail-oracle.ts`：站点详情对照冻结原 SQL 与 mapper，验证十六列原生读取、十三键返回、单参数绑定、JSON 顺序、三个时间列不解码及事务/只读/异常边界；损坏投影列的差异明确限定，不冒充等价。
- `site-detail-callers.test.ts`：更新的取库/时钟/详情/写入/通知顺序，以及导入预览和提交时按已存内置标记复查，保证失败不会变成缺失记录。
- `site-detail-native.test.ts`：由既有 DB/all runner 独立串行执行的真实 Electron/SQLite 套件，不进入 Vitest；原 `repositories.test.ts` 的内置七站、重播种和恶意覆盖保护测试保持原样。

- `drizzleSchema.test.ts`：固定基线SQL与生产0→30结构的25表列/默认值/null/PK、完整索引、FK和CHECK等价，并验证约束行为。
- `drizzleClient.test.ts`：传入连接无副作用包装、Date毫秒/epoch0/null、BLOB及事务回滚；`repositories.test.ts`另在真实Electron ABI验证相同契约，不激活Drizzle迁移器。
- `drizzleMigrationResources.test.ts`：可信SQL/journal完整集合、hash/顺序/时间/路径、缺失或篡改资源在开库前拒绝，以及开发/打包解析路径。
- `drizzleMigrationSafety.test.ts`：默认异步安全入口的新库/030基线登记、幂等重启、Drizzle-only备份、后续迁移失败全量恢复、同tag修复后重试阻断、backup期间资源变更、无额外R4通知与显式legacy-only override。
- `drizzleMigrationValidation.test.ts`：完整legacy/Drizzle前缀、隐藏列/默认值/CHECK/索引/FK/DDL子句、注释伪装与baseline-only重启结构漂移；拒绝未知结构且不默默修复。
- `problemOverview.test.ts`：A2a四条总览Drizzle只读查询与原SQL等价，覆盖nullable ID按行计数、本地日期边界、tombstone、epoch0/null/毫秒、无写入/通知及关闭重开；原生Electron仓库套件补数字输出验证。
- `problemLookup.test.ts`：A2b平台题号查ID与原SQL对照，保留大小写/空白/字面量绑定、NULL/空ID和deleted_at=0语义，验证只读、无通知、事务及关闭重开和数据库异常传播；原生Electron另验字面量、大小写、NULL/空ID和软删除边界。
- `problemUpsert.test.ts` / `problem-upsert-oracle.ts`：A2c与冻结原三条SQL对照完整行/事件，覆盖bound-null实际UPDATE、六列SET触发语义、标题/字段/时间/软删除，以及语句失败、外层回滚/真实COMMIT失败、savepoint和partial autocommit；原生Electron另验null-ID通知和数值时间。
- `deleteProblem.test.ts` / `problem-delete-oracle.ts`：A2d四分支raw instant UNION和四条DELETE与冻结原SQL对照；保持非法时间拒绝、NULL/空/字面量ID、tombstone、孤儿false返回、notes、实际COMMIT/savepoint/外层回滚、第二日统计失败及事件时序。`test:db`同时注册删除与R4通知回归，原生repository套件另验成功删除和真实deferred-FK COMMIT失败。
- `problemReads.test.ts` / `problem-reads-oracle.ts`：A2f详情和访问Drizzle查询对照冻结原SQL完整行，保留nullable子ID、所有额外列、墓碑、COUNT(*)、100条提交上限、访问升序、raw毫秒、只读/事务/无通知及连接生命周期。原生repository用例另验绑定ID（包括Unicode/NUL）与nullable输出；共享输出schema测试覆盖允许null但拒绝错误类型，输入约束不放宽。
- `problem-recent.test.ts` / `problem-recent-oracle.ts`：A2g最近题目Drizzle查询与冻结原SQL逐行/异常对照，包含17种LIMIT数值、先LIMIT后status筛选、平台字面量、NULL/空ID、墓碑COUNT(*)、raw/null时间、只读/事务/无通知和生命周期；原生repository同步验证LIMIT绑定与相同nullable输出。
- `submission-reads.test.ts` / `submission-reads-oracle.ts`：A3a四项提交读取对照独立旧SQL，完整16字段、nullable ID、raw时间、双向排序、17种LIMIT和首次AC空数组/重复IN/原生最大变量边界；保留墓碑、只读/事务/无通知及生命周期，真实Electron另验绑定和MIN无解码。
- `submission-upsert.test.ts` / `submission-upsert-oracle.ts`：A3b1独立旧函数差分，冻结030默认值/raw时间、重复NULL/空ID、prepare/getter/UUID顺序、IGNORE/FAIL/ABORT副作用、原生事务/通知及生命周期；另证实校验器拒绝省略列/default/view漂移，不承诺任意改表后INSERT16与旧14等价。
- `codeforcesSubmissionIdMigration.test.ts`：Codeforces 提交 ID migration 兼容。
- `problemContextMigration.test.ts`：题目上下文字段 migration 兼容。
- `backupImport.test.ts`：SQLite 备份、学习数据 JSON 导出/导入、冲突检测和 Cookie/`raw_json` 排除。
- `migrationSafety.test.ts`：迁移前备份、失败恢复、failure marker 阻断重试、三份轮换和 orphan visit 启动清理。
- `migrationInterruption.test.ts`：显式 `getKnownMigrations()` 的 format-1 兼容矩阵，真实 Electron RUN_AS_NODE 子进程在 fsync rendezvous 后阻塞，由父进程 SIGKILL 并等待 close；覆盖 durable prepared 后首条迁移 SQL 前、冻结030实际事务内完成 shadow 数据复制及 DROP TABLE 后、28→29 已提交但30未开始、30已提交但 checkpoint 未完成四个中断点。默认及 migrations:[] 重启均阻断，原备份按 hash/schema/integrity 复验；源态显式 retry-source、部分29先保留 displaced main/WAL/SHM 并受控恢复28后 retry-source、完整30用 keep-current 保留新数据。正常使用后独立启动故障不恢复旧快照，向前修复后新数据仍在。
- `drizzleMigrationInterruption.test.ts`：独立 native format-2 强杀矩阵；既有030登记基线与 Drizzle-only 数据迁移分别在 durable prepared（写入前）和全部台账提交但 checkpoint 未完成后暂停，由父进程 SIGKILL 并等待 close。默认、`migrations: []` 和显式资源重启均阻断，无 catch marker 也不能绕过；验证复合源备份、错误恢复方向拒绝、源态 `retry-source` 新尝试、目标态 `keep-current` 及保护副本保留新增行/epoch0/毫秒精度。Drizzle-only 不改物理 schema，证明恢复不能只比较 legacy/schema。
- `databaseInitialization.test.ts`、`sqliteMigrationBackup.test.ts`：用 test double 覆盖异步初始化和备份恢复纯逻辑，纳入全仓覆盖率统计。
- `dailyStatsPerformance.test.ts`：两年事实数据下的单日统计重算基准，硬门槛 `<50ms`。
- `omniboxSuggestions.test.ts`：Omnibox两个Drizzle候选管线对照冻结完整函数oracle，覆盖24/64候选上限、字段匹配、LIKE字面量转义、NULL parent/最新visit ID、原生JS null比较、raw时间、软删除与去重。
- `statsDate.test.ts`：日期范围边界和 timestamp 日期提取。
- `historicalUpgradePath.test.ts`：按固定历史 Git 源码重建的文本 schema 加合成数据，验证 21/24/29 → 30 → Drizzle基线的真实 SQLite 安全升级、82列数值时间、关系/约束、备份、幂等与失败恢复；不依赖 CI Git 历史。来源和再生步骤见 `fixtures/README.md`。
- `migration030.test.ts`：外键事务使用边界、rowid/view/trigger保留、AI JSON精确转换、晚期非法值回滚、SQLite数值毫秒TEXT及旧伪日期桶兼容，其他错误继续拒绝。
- `repositories.test.ts`：临时 SQLite 文件中的迁移、题目 upsert、提交 upsert、唯一约束、首次 AC、日统计聚合、站点 seed、站点导入预览和 Cookie 元数据安全边界。
- `userScriptIdentityMigration.test.ts`：migration 025 的存量 canonical/local 分流、已删除行排序隔离和软删除部分唯一索引。
- `userScriptIdentityRepository.test.ts`：用户脚本精确身份、显示名独立编辑、local copy 默认值、空 namespace canonical 和 legacy canonical 原子认领/回滚。
- `userScriptRuntimeMigration.test.ts`：migration 027 metadata 回填拆分、JSON/CHECK/UNIQUE/FK/BLOB 约束、级联删除和后续迁移失败恢复。
- `userScriptRuntimeRepository.test.ts`：用户脚本 027 字段 round-trip、GM values、资源缓存、host 授权 revoke/revive 和更新状态合并。
- `siteLoginAutofillMigration.test.ts`：migration 028 的登录 URL pattern、用户名/密码选择器字段和七站 seed 回填。
- `siteCredentialLabelMigration.test.ts`：migration 029 的凭据可选显示名字段和幂等升级。
- `auditDataIntegrity.repro.ts`：2026-09-11 审计证据，包含备份附件、笔记双写、导入路径/删除标记/冲突/负时长、题库筛选和回滚对照；断言当前异常，不属于默认回归集合。

- `stats-streak.test.ts`：A4b2独立冻结SQL、双循环及旧dayDiff，对照阈值、nullable/raw日期、先后校验与时钟、UTC/上海/纽约/Apia日历边界；原生repository补只读/事务/连接及无写入通知契约。

- `stats-insight-lists.test.ts`：四个洞察查询的冻结旧SQL对照，覆盖COUNT(id)/raw MAX、墓碑精确AC排除、nullable ID、native LIMIT和prepare后双时钟顺序；原生repository补绑定、异常、只读/事务/连接及账本不变。

- `stats-recompute.test.ts` / `stats-recompute-oracle.ts`：A4d独立冻结旧两核心/三包装器，53用例对照运行时聚合、raw BigInt/JSON/prepare顺序、UPSERT字段、NULL晚期失败、时钟、partial autocommit与真实事务通知；`stats-recompute-history.test.ts` 的8用例固定已接受源码哈希和030依赖分支，防止历史路径转发到新ORM。两项注册DB门，原生repository另增8组；四时区定向、独立审查及完整DB/全量测试通过，构建与集成状态见阶段3验收记录。
- `notes-file-path-reads.test.ts` / `notes-file-path-oracle.ts`：A5a四处文件路径查询与独立旧SQL/编排对照，保留空路径行、NULL等值、原错误/文件/时钟/通知顺序；原生repository追加query-only覆盖。DB门还运行 `tests/electron/notes-file-path-storage.test.ts` 的真实隔离应用存储测试，不将全mock文件操作当作原生证明。
- `notes-title-type-writes.test.ts` / `notes-title-type-oracle.ts`：A5b标题/类型两条更新与独立原SQL对照，验证原始绑定、两列SET、原生结果、时钟与两次changes读取、触发器及真实COMMIT；原生repository和隔离应用另验实际驱动行为及元数据更新不改文件。
- `notes-delete-writes.test.ts` / `notes-delete-oracle.ts`：A5c单条DELETE与原生SQL对照，复用不变的A5a删除/批量编排oracle；验证单参数、原生结果和两次changes读取、files-first失败、NULL列表、部分autocommit、savepoint及真实COMMIT，不把数据库回滚当作文件恢复。
- `notes-content-writes.test.ts` / `notes-content-oracle.ts`：A5d单行CTE正文更新与独立原SQL对照，复用不变的A5a正文编排oracle；保留四个原始绑定、原生结果、文件/时钟/字数/SQL顺序与catch边界，成功零变更仍通知且不读changes。旧focused/原生应用观察器仅增加固定CTE识别，原断言和故障注入不变。
- `notes-create-writes.test.ts` / `notes-create-oracle.ts`：A5e立即准备的CTE/INSERT SELECT工厂，以独立原INSERT和创建编排对照九个绑定、三次输入读取、文件先行及忽略结果语义。原生和真实应用套件追加约束/触发器/事务及实际创建文件回归，不改旧观察器；显式NULL只按030结构验收，不把SQL回滚当作文件恢复。

- `user-script-legacy-claim.test.ts` / `user-script-legacy-claim-oracle.ts`：事务式 legacy 认领对照独立原函数，保留 17 字段读取、两次时钟、原 namespace、严格 changes 与空内容回滚。`user-script-legacy-claim-native.test.ts` 通过真实 Electron/SQLite 验证约束、触发器、实际 COMMIT 及嵌套事务，由 DB/all runner 串行执行并从 Vitest 精确排除。

## 3. 运行方式

```powershell
cd algo-electron
node node_modules\esbuild\bin\esbuild tests\db\repositories.test.ts --bundle --platform=node --format=esm --external:better-sqlite3 --external:electron --outfile=tmp\db-repositories.test.mjs
$env:ELECTRON_RUN_AS_NODE='1'; node_modules\.bin\electron.cmd tmp\db-repositories.test.mjs
```

纯 migration 辅助测试可用 `npx --yes tsx tests\db\<name>.test.ts` 运行。

Omnibox 建议聚焦测试：

```powershell
npx vitest run tests/db/omniboxSuggestions.test.ts
```

用户脚本身份聚焦测试：

```powershell
npx vitest run tests/db/userScriptIdentityMigration.test.ts tests/db/userScriptIdentityRepository.test.ts
```

## 4. 新增规则

中断矩阵的 schema29 来自固定 rc1 SQL/hash，schema28 明确由固定 beta2(schema24) 加未修改的25–28迁移构造，行数据均为合成样本，不是旧版安装器或用户原库。测试只在 `tmp/migration-interruption-tests/case-*` 下操作，清理前验证绝对路径；子进程测试通过测试自有 logger/native prototype 接缝暂停，不添加生产崩溃开关、不修改001–030。
两份中断矩阵与 migrationSafety 一样是独立 native 套件，必须由 `tests/verify.mjs` 串行 bundle/执行，并从普通 Vitest 发现中排除。Drizzle 矩阵仅在 `tmp/drizzle-interruption-tests/case-*` 内使用合成数据和经相同可信 loader 校验的测试资源，冻结基线/001–030保持不变；通过 logger/native pragma 接缝等待，不增加生产崩溃开关。旧矩阵保持 format-1，不把030完成但基线未登记的复合部分状态当作最终目标。这些不是 Electron 主界面或 NSIS 安装验收。

数据库 schema、repository 写入规则或统计口径变更必须补这里。每个用例应使用临时 DB，不读取或修改用户真实数据。

第一批审计可单独执行 `node tests/db/runAuditDataIntegrity.mjs`。它启动真实 Electron 并在 `tmp/audit-20260911/` 新建 profile，保留合成证据；修复后需将对应 `.repro` 的异常断言转换为正确行为的回归用例。详见 [第一批审计报告](../../../docs/OPERATIONS/PROJECT_AUDIT_BATCH1_2026_09_11.md)。
