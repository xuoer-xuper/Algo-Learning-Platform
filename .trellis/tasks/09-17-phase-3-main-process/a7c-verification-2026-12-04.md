# A7c 用户脚本物理删除验收记录

日期：2026-12-04（Asia/Shanghai）。从 A7b 已验收合并提交
`2d04b2364ce8c0e541f8f5068a7d69128eaff1aa` 起步，在
`codex/drizzle-user-script-delete` 实施。A7b 精确集成 CI47330133203
通过后才激活本批，阶段 3 保持进行中。

2026-12-05续办：继续同一分支和任务。前轮独立复核命令已完成
完整两套类型／lint及UTC17文件274项（各exit0），报告与全范围源快照未落盘；
恢复后的独立代理复核当前冻结文件，完成正式结论和快照，明确区分复用结果与
重新执行的检查。原D保护与核心5文件冻结哈希重新核验一致。

## 变更边界

新内部 helper 使用既有显式连接和公共 Drizzle DELETE／ID equality／bare
placeholder／prepare／run，返回原生 RunResult。原 `deleteScript` 仅增加
import 并替换一个 initializer，保留 getDb、两次独立 changes 比较与中间
scripts 通知。其他 mutation、查询、mapper、公共类型与输入、IPC/UI、
文件策略、schema/history/recovery 及依赖保持原样。

物理删除包括墓碑，由 SQLite 执行四类 child FK 级联；不新增 active 筛选、
预查、软删除、应用级级联、事务、时钟或 UUID。既有调用顺序保持输入验证、
活动点查、路径计算、DB 删除／通知、完整活动列表引用、等待 unlink、刷新。
空 ID 幸存行仍保护共享文件，删除后引用失败和 unlink 失败的不同结果保留。

## 验证检查点

| 检查 | 结果与证据 |
| --- | --- |
| 核心新定向回归 | 首次52/52；最终新旧UTC11文件210项通过，`core-focused-first`／`core-regressions` |
| 调用方新回归 | 35/35，实际注册入口、真实隔离文件与数据库，sender采用既有替身 |
| 实施类型／lint | 完整应用和测试类型、全项目lint通过；独立最终运行另行记录 |
| 独立完整复核 | GO，无发现或修正；12-05重新执行完整两套类型／lint通过，复用并核验前轮UTC17文件274项通过；`review-*-first/resumed`与独立报告 |
| 首次实际 Electron | 12/12，2.1秒，`native-first.log`；新样本 `case-GkqGQO` |
| 原生环境 | Electron43.4.0／Node24.18.1／ABI148／SQLite3.53.4 |
| Oracle来源 | 原文件Git字节一致、独立原SQL／完整wrapper AST一致；当前wrapper反转唯一import／initializer后与基线一致，`oracle-provenance.json` |
| 原有内容保护 | 1057个基线文件只有7个批准的既有文件变更，其他文件全部保持；旧测试无改动，`preservation-after-implementation.json` |
| 原D工作区 | HEAD20ee62c、62项未提交状态及SHA256完全保持 |
| 文档门 | `tests/docs/check-docs.mjs`通过 |
| 最终源码冻结 | 1232个非Trellis文件与12个独立复核包文件一致，进入全量门；`pre-full-source-sha256.json`／`review-source-snapshot.json` |
| `pnpm test:all` | 12-05首轮通过，265文件4392项、全部native/Electron及23/23 UI；`test-all-first.log`／exit0 |
| 全量再次原生验证 | 删除12项通过，新样本`case-PZIjXa`；列表实际GM执行通过，新样本`case-FhZqny` |
| 覆盖率 | statements78.76%、branches72.83%、functions76.25%、lines81.94%，原门槛保持 |
| `pnpm build:check` | 12-05通过，打包主进程外置检查通过；仅既有chunk／drizzle URL及插件耗时提示；`build-check.log`／exit0 |
| 全量后保护 | 1232源文件、12独立复核文件哈希稳定；1057基线范围和原D62保持，`source-verification-after-all.json` |

本地证据目录为 `algo-electron/tmp/a7c-user-script-delete-2026-12-04/`。
原生测试从本次新建、迁移完成并关闭的模板复制成对临时库，校验路径和符号链接，
不打开历史证据或用户数据库；保留全部原生文件。IPC 测试关闭数据库后，只删除
已检查位于本轮受控目录内的测试目录。

## 断言与证据边界

独立 oracle 来自基线 mutations blob
`09aa1257ef51a73d0945603ebd9af77726c1ec9f`。核心验证原始绑定引用、原生
结果身份／描述符／原型、双 changes 与 getDb／prepare／run／getter 失败。
受控结果 getter 属于显式接缝，不冒充实际原生行为。负对照能发现额外活动条件、
软删除、预查／NULL捷径、应用级级联、复制结果、缓存 changes 和额外绑定。

实际 Electron 矩阵覆盖四类级联、FK off、父子审计触发器、IGNORE／FAIL／ABORT、
匹配和未匹配只读写尝试、独立和嵌套回滚、真正延迟FK COMMIT失败、部分autocommit、
重入及抛错监听者、关闭／替换连接。COMMIT测试先在callback捕获成功结果和已删除
数据，再观察提交失败与恢复；嵌套失败测试无外层成功scripts写入，避免主题去重
掩盖通知泄漏。受保护监听器内仅捕获观察，断言在外部执行。

调用方使用实际合法 UUID `.js` 与 `slug--12hex--12hex.user.js`，覆盖存储ID、
完整NULL幸存引用及错误过滤负对照、待决unlink、ENOENT／普通unlink错误、
删除后引用错误及严格输入；它不证明真实BrowserWindow sender身份。

## 初始诊断

原生测试编写期间误用 Vitest 指定原生文件，精确排除返回
`No test files found, exiting with code 1`，未执行任何测试或实际原生代码。
没有修改排除或 runner；首次正确 Electron 执行12/12通过。核心首次检查和
后续相关回归均通过，删除一段冗余纯对象copy断言后仍保留行为负对照和52项计数。
独立最终类型／lint将覆盖两代理最终冻结文件。

父代理一次后续文档命令误从仓库根目录运行依赖包cwd的检查器，产生缺路径诊断；
之前包目录执行已通过，修正cwd后再运行并保留日志。没有为命令目录错误改动文档
或验证器，诊断摘要保留于 `docs-cwd-diagnostic.json`。

## 剩余门

[核心实施报告](./research/a7c-user-script-delete-implementation.md)与
[原生／调用方实施报告](./research/a7c-user-script-delete-native-callers-implementation.md)
已冻结。[独立完整复核](./research/a7c-user-script-delete-check.md)GO，无需修正。
最终串行all／build均通过，正常hooks／立即push、特性CI、
受测squash树一致及精确集成CI待完成；此检查点不宣称A7c验收完成。
A7d创建已有独立可行性设计GO，仍需候选严格编译／实际原生／成本证明和独立
证据评审；无产品激活。PR8仍为指向dev的草稿，无发版或阶段归档。

2026-12-05集成续记：work `d523a0a6f671cdc3c67b4c8ebdc4999b9fe98d19`
正常提交钩子与立即推送的完整test:ci通过。PR56特性CI `47502733448`
通过（core8m1s／renderer3m11s），squash
`64a47e3860f223efeacf87f77ae5394d71934109` 与受测树
`4dd04bfbee0cb30061cb9e8bdbf28e894cd88075` 完全一致。精确合并提交的
PR8集成CI `47503619461` 通过（core10m17s／renderer3m13s）。
1232源码及12复核文件、原D62再次核验稳定。A7c全部门验收完成，自动从该合并
提交创建 `codex/drizzle-user-script-create` 继续A7d隔离可行性；A7d产品GO仍需
实际证据与独立评审，阶段3继续进行。
