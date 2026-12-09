# A7g 事务式 legacy 认领与内容更新验收

2026-12-07。基线 `b84538507edfb830eb51d9072419ca83f65aafa5`，分支 `codex/drizzle-transactional-legacy-update`。前序 A7f 已通过 PR59、特性 CI47754378886、squash b845385 与精确 PR8 CI47756294340 验收。

**A7g 已完成本地、正常钩子、特性 CI、受测合并树与精确集成 CI 的全部验收，自动继续 A7h。** 阶段 3 保持 in_progress，主 PR8 保持 draft、base dev。

## 范围与契约

只替换 `updateScriptWithLegacyClaim` 的两条普通 UPDATE，通过专用 explicit-handle helper 保留原事务和 wrapper。第一句在 clock1 前准备，第二句只更新选中内容，保留原 namespace 条件和 clock2/prepare 顺序。17 个字段的逐项检查与第二次读取、四个设置字段保持未读、两次严格数字 1 判断、空内容回滚、原 catch 边界与提交后通知不变。

独立 `claimLegacyScriptIdentity` 的原生 `UPDATE OR IGNORE` 例外保持。安装器及 local/remote/update-service 产品不改；永久回归验证其资源、状态、文件和通知行为。UpdateService 的 checking/error 状态操作属于安装事务外既有操作。

执行合同：[事务式认领规范](../../spec/project/drizzle-user-script-transactional-claim.md)。

## 已完成的可行性门

- 完整 production/test strict 程序保留全部原入口并分别从 486/355 增至 490/359；临时四个 TS 文件均纳入，typed lint 通过。
- 独立原 wrapper/SQL 来源、公共 API、3 与 4–20 个原始参数、最小替换通过 CORE_STATIC_GO；实际 installer 只在打包内替换目标函数和 helper import，其余产品源不变。
- 九项 JS syntax、JS lint、注入后的完整 production strict 与三份 bundle 通过。首次构建检查只因 esbuild 将局部变量 db 改名为 db2 而误报，首次日志保留；修正检查未改变候选实现。
- PRE_NATIVE_GO 后，父首次串行实际运行在 `native-first-run-wg3hoR` 通过：53 组原生配对、2 个闭库检查、32 组受控接缝、8 个因果负对照、4 组执行计划和 3 组 helper 成本。
- 真实旧版/候选 WAL installer 各通过 14 个行为案例和 6 个成本样本，除耗时外保存的全部语义字段一致；顶层与安装器外层真实 COMMIT 失败分别验证。176 个连接全部关闭，418 个冻结输入全程一致。
- 实际运行时为 Electron43.4.0 / embedded Node24.18.1 / ABI148 / SQLite3.53.4 / better-sqlite3 13.0.3。runner 134.739 秒，父命令含外围开销 135.584 秒，首轮成功无原生重试。
- 独立 IMPLEMENTATION_GO 后，父按持续推进授权接受已披露的有界安装路径成本，固化规范并激活永久实现。

实际 WAL installer 的三样本中位数：64 B 内容旧版 5.645ms、候选 5.724ms；4 MiB 内容旧版 66.254ms、候选 65.106ms，另有 metadata envelope。无专用 warmup，包含文件、资源、状态、通知和 callback 观察读取。直接 DELETE/FULL helper 成本另行记录；full-small 中位数增加约 2.831ms。执行计划保持 ID 索引、无 OpenEphemeral，但增加 CTE/coroutine 指令。有限样本不证明性能等价、稳定分位数或内存上界。

完整证据：[可行性报告](./research/a7g-transactional-legacy-feasibility.md)、[独立实际复核](./research/a7g-transactional-legacy-feasibility-review.md)、[执行前复核](./research/a7g-transactional-legacy-pre-native-review.md)。实际输入和首次日志保留于 ignored `algo-electron/tmp/a7g-transactional-legacy-feasibility/`；父执行、保护和交付证据位于 `algo-electron/tmp/a7g-transactional-legacy-2026-12-07/`。

## 永久实现与交付门

- [x] 专用 helper、最小 wrapper、独立 oracle 和 focused 回归完成，76/76 通过。
- [x] 实际 Electron native 9/9、真实 installer/local/remote/update-service 回归 39/39 完成。
- [x] runner、精确 native 排除、README 与任务规范同步，独立完整复核及完整 types2/lint 通过。
- [x] 首轮串行 test:all 271 文件、4789 项通过（另1项既有跳过）、全部 native/Electron、UI23 与 build:check 通过，1247 源文件与 12 份独立复核文件稳定，原 D 工作区保护通过。
- [x] 正常 hooks 提交后立即完整推送，精确特性 CI 通过。
- [x] squash 受测树一致，主 PR8 精确集成 CI 通过；最终身份如下，自动启动 A7h。

原 D 工作区 62 项未提交改动及其 HEAD 已按原哈希验证保留。没有使用用户库、安装/重建运行时、改版本或发布。

## 首次诊断记录

- `activated-docs-first` 在永久测试仍由实施代理编写时提前执行，报告 README 引用的 focused/caller 测试路径尚不存在。属于检查时序错误；原始 exit1 日志保留。文件落盘后 `activated-docs-files-present` 使用同一门通过，未改检查规则或删减文档引用。
- Trellis 上下文校验通过，implement/check 分别 189/181 条；三条既有超长上下文告警保持原样。
- focused 首轮 75/76：第八个故意错误实现的预期只考虑 icon/code 交换，未计入 Drizzle 按 schema 顺序重排的 updated_at。保留其实际错误结果，补充错位断言后 76/76；产品和正向案例不变。首次日志与 Python GBK 回显错误均保留，后续固定 UTF-8。
- 永久 native 首次启动使用相对 Electron 路径，Python 的 Windows CreateProcess 在子进程 cwd 生效前解析可执行文件，报 WinError2，未启动子进程。改用同一安装的绝对路径、同一 bundle 后，首个实际子进程 9/9 通过，无原生测试重跑或产品修正。
- caller 最终测试类型首诊 TS18047：copy 分支的新测试未显式排除 `getScriptById` 返回 null。增加 `assert.ok(copy)` 后，完整测试类型、scoped lint 与 caller 39/39 复测通过；旧断言和产品代码保持。

## 永久局部证据

- core 四文件 scoped lint 和来源审计通过：helper 仅 import 深度不同于获批候选；wrapper 与候选相同；mutations 其他部分不变；oracle AST 与原函数一致、两段 SQL 字面一致。core evidence：`tmp/a7g-transactional-legacy-core-2026-12-07/`。
- 完整 production/test 类型检查首轮通过；native scoped lint 通过。最终 whole-slice 类型/lint 与全量门仍待调用方完成后执行。
- 实际 native 在 `tmp/user-script-legacy-claim-native/run-1DdZlt/` 通过 9/9，77 个连接全部关闭；Electron43.4.0 / Node24.18.1 / ABI148 / SQLite3.53.4。父命令 1.904 秒，日志 `permanent-native-absolute-first`。覆盖完整字段/子记录、参数和 UPDATE OF、空内容、唯一冲突、顶层实际 COMMIT、嵌套回滚、只读及连接替换。
- caller 首轮 39/39，39 个连接全部关闭，样本 `tmp/user-script-legacy-claim-callers/run-1Otpfw/`，父证据目录 `caller-vitest-first`；scoped lint 首轮通过。包含 sourceUrl 四分支、安装事务与文件清理、本地 update/copy/cancel、远程重验与失败后重试、自动更新真实状态记录。
- 独立全范围 FINAL_GO，无 fixed/unfixed 发现，生产/测试完整类型与全项目 lint 通过，新旧组合 14 文件 255 项全部通过。[最终复核](./research/a7g-transactional-legacy-final-review.md) SHA256 `6ed7fe88486602cf986362cb3f25461776dfee5a31d2cd39501dfb9760a4a4c1`；12 文件独立快照 SHA256 `36e6399221c60ee3c92d677a15dedf8acae4571ed4910a65bf763b20c6e83ca0`。
- 父已冻结 1247 个非 Trellis 文件，1242 基线中仅 7 项批准编辑及 5 项新增；12 份复核文件哈希一致，原 D 工作区 62 项保持。`all-first` 串行运行，未完成前不作为通过记录。

## 最终本地门

- `all-first` 首轮 exit0，651.065 秒；271 文件、4789 项通过（另1项既有跳过），全部实际 native/Electron 和 UI23 通过。
- `build-first` 首轮 exit0，35.267 秒，完整生产构建与 packaged-main 检查通过。
- 构建后1247源文件及12个独立复核哈希一致，7处批准编辑/5新增，原D62与HEAD保持。
- 本地门不代替正常hooks/立即push、精确featureCI、squash受测树一致及精确PR8集成CI；最终远端身份待追加。

- 2026-12-08 续办：构建首轮35.267秒exit0，全部源哈希复核通过。准确全量计数为4789通过、1项releaseTooling既有条件跳过（合计4790）；直接Node启动缺少pnpm.exe上下文，该条保留在正常pnpm推送钩子执行。首次暂存检查发现研究设计文件末尾多余空行，提交前移除一行；未发生提交或产品修改。

## 最终集成身份

- Work `2d10583faa45959e645672d9df92639fa4101bf5`；PR #60，feature CI `47987802244`。
- Squash `30fdbaa53cb43b826ff67954cab5343cc5455be6`；受测树 `ec0ad49fddae8f4476091cdde59544169060f372` 完全一致。
- 主 PR8 精确集成 CI `47988710581` 两项 required jobs 均通过。
- 正常提交及立即推送完整钩子通过，1247source/12reviewed与原D62保持；前文待验收状态为历史检查点。
- 从该精确合并提交启动 A7h 用户脚本值读取，阶段3/PR8保持开放，无版本发布。

## 提交钩子格式化复核（2026-12-08）

正常提交的Prettier仅重排新增caller测试的一处mockResolvedValue换行；提交后哈希门在推送前发现并阻断。保留原始1247/12冻结清单，从lint-staged备份恢复精确原文，独立复核解析树、叶文本、注释及唯一文本替换一致，其余1246/11哈希不变。caller复测39/39且39连接全闭。独立GO后仅接受该文件明确before/after哈希，并执行同一提交的正常完整推送钩子；没有重写提交或改变断言。
复核JSON SHA256 4c09421ae83b162931592bde35af0a84e0b80ba1e02793a9293f5e8034f07011；详情见 research/a7g-post-hook-format-review.md。全部原始诊断保留在A7g证据目录。
