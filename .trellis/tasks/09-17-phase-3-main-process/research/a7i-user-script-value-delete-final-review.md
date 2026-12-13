# A7i GM 值删除：最终独立检查

2026-12-08，Asia/Shanghai。**FINAL_GO**。两套完整类型检查、全项目 lint
和 UTC 相关回归均通过；本轮未发现需要修复的问题，未修改产品或测试字节。
该结论允许父代理继续串行全量验证、正常 hooks、推送及精确远端验收，
不代表尚未执行的 all/UI/build、feature CI 或集成 CI 已通过。

基线为 `d76f8a1a57248333c0201f61d02376784f62fee1`，工作区为
`C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`。
按已加载的 check.jsonl、prd/design/implement 与激活的
`project/drizzle-user-script-value-delete.md` 审核，沿用此前完整上下文读取记录
`review-context-read.json`，并重新核对当前 A7i 规范、设计和相关源码。

## Findings (fixed)

无。本轮只新增独立审计、12 文件哈希快照和本报告，没有修复或重新格式化源码。

实施阶段首次 focused 测试中的 safeIntegers 预期错误已在本轮前修正；
原 `core-focused-01` 失败证据仍在。已核对安装驱动和最终测试：changes
为 number，lastInsertRowid 随模式为 number/bigint；产品和旧断言未变。

## Findings (not fixed)

无阻断或未修复发现。当前成熟 DELETE 模式符合已接受的范围与公开接口，
不需要新的产品决策、模块拆分、schema 或依赖变化。

## 源码和合同核对

- helper 只在传入连接上构造公开 Drizzle DELETE，按 scriptId、key 的顺序
  使用两个 bare placeholders，直接返回原生 RunResult，没有新增查询、
  父行条件、child ID 条件、时钟、事务、缓存或连接管理。
- 独立 AST/整文件核对证明：撤销唯一新增 import 并恢复 result initializer
  后，整个 runtime repository 与原文件逐字相同（归一 CRLF）；原 blob
  为 `584427372af6b247dbda2e9191aa60461bac5fbe`。原有两次独立
  changes > 0 读取、通知顺序和异常传播保持，33 个无关声明保持。
- oracle 的完整旧 wrapper token 和两份 SQL 与原源码一致；最终核心四个
  文件匹配已通过的来源审计哈希，native/runtime 两个文件匹配父实际执行时
  冻结的哈希。1252 个基线文件仅有七个授权文件变化，旧测试断言保持。
- focused 行为证据覆盖 NULL/空 child ID、墓碑父、相邻 script/key、缺失、
  原始参数引用、RunResult 身份与属性、独立 changes getter、各异常阶段、
  query_only，以及错误过滤和结果归一化的有限因果对照。
- native 源码及父首轮日志覆盖 readonly/query_only 的命中与缺失、trigger
  ABORT、真实外层提交/回滚、不同 topic 的嵌套回滚和关闭/重开/替换连接。
  所有订阅观察均在受保护回调外断言；本检查代理没有重复启动原生进程。
- actual runtime 测试使用真实 repository：直接通知时数据库已删除、缓存
  尚在；正常返回后清缓存，仓库 false 仍清缓存，原生错误保持缓存，禁用脚本
  在 prepare 前拒绝。外层通知作用域的提交后投递另有用例，generation 保持。
- 既有 bridge/protocol/main-world 回归保持 generation、脚本、grant 和输入
  边界。focused/native 入口各精确注册一次，native 精确排除，runtime
  用例由默认 Vitest 发现；四份 README 与激活规范描述一致。

## Verification

所有本轮命令使用固定 Node 22.23.2 PATH；相关 Vitest 使用 TZ=UTC。
证据位于 `algo-electron/tmp/a7i-user-script-value-delete-2026-12-08/`，
每个 gate 的首次 log/json 均以独立名称保留。

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| Lint | PASS，全项目零警告 | `review-lint.json/.log` |
| TypeCheck，生产程序 | PASS | `review-production-types.json/.log` |
| TypeCheck，完整测试程序 | PASS | `review-test-types.json/.log` |
| UTC 相关 Vitest | PASS，12 文件 / 201 项 | `review-focused-utc.json/.log` |
| 最终源码和独立 oracle 核对 | PASS，12 文件 | `review-source-audit.json` |
| 父实际 Electron 首轮 | 日志核对 PASS，8/8，74/74 句柄关闭 | `actual-native-first.json/.log` |

201 项包括新增 focused34/runtime6，既有 GM reads27/runtime3、runtime
repository1、runtime6、protocol4、bridge9、main-world13、dataEvents11、
dataChangeNotifications11 和事务式 legacy claim76。本轮 actual runtime
六个句柄全部关闭，既有 value runtime 三个句柄全部关闭。

`review-source-snapshot.json` 严格采用 `{ "files": { "algo-electron/path":
"sha256" } }`，精确覆盖七个修改文件及五个新增源码文件。父代理应将该快照
与后续完整验证、hooks 后源码核对相连；若源码字节变化，需要重新核对相应
证据，不沿用过期的原生 bundle 结果。

本轮没有运行 Git、native/Electron/full/UI/build，没有安装或重建依赖、
没有修改原 D 工作区，也没有创建递归子代理。父代理继续 all/build、正常
hooks/立即 push、精确 feature CI、受测 squash 树及精确 PR8 集成 CI；
全部接受后再按用户授权推进下一项。
