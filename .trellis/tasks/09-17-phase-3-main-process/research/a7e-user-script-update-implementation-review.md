# A7e 普通用户脚本动态更新：独立永久实现复核

2026-12-06，Asia/Shanghai。基线 `c86143db4d4ad6ec91834571beaf78de89adbd90`，分支 `codex/drizzle-user-script-update`，工作区为 `C:\Users\drxuo\.codex\worktrees\release-2-0-1\Algo-Learning-Platform`。

**结论：IMPLEMENTATION GO，12 个包文件已独立复核并冻结；未发现需要修复的实现或测试问题。** 冻结后首次完整生产类型、测试类型、全量 lint 与 UTC 21 文件 542 项相关回归全部通过。父首次实际 Electron 原生 14 组通过、159 个句柄全部关闭，执行的四份源保持不变。本结论允许父流程继续全量、UI、构建与提交集成门，不等于这些门已经通过，也不表示阶段 3 或主 PR8 完成。

## 审查依据与范围

已读当前 PRD／design／implement／check context、[动态更新规范](../../../spec/project/drizzle-user-script-update.md)、[核心实施报告](./a7e-user-script-update-implementation.md)、[原生与调用方报告](./a7e-user-script-update-native-callers-implementation.md)，并核对产品、原 SQL／完整 wrapper oracle、focused100、native14、caller43 全文、实际 installer／注册 IPC 路径与六份 runner／文档变更。使用 Trellis check 流程，未递归派发。

已接受的[可行性独立复核](./a7e-user-script-update-feasibility-review.md)继续有效，SHA256 `aafef303c850aac72c10e3e0635dfd4eb679f2903e0971d13c8ce16657cc4b71`。本轮不重跑可行性、不重开其数据库、不改冻结报告。原生永久测试由父代理串行执行；本复核者检查其源、首轮日志、result／source JSON，不把 Node-hosted Vitest 当作实际 Electron ABI 证明。

相对基线，包内变更恰为 12 文件：新 helper、最小 wrapper 调用变更、四个新增测试／oracle 文件，以及六个 README／runner／配置文件。既有测试、fixtures、公共输入／输出、其余 CRUD／legacy 路径、installer／IPC 产品、schema／history／recovery、依赖／ABI／版本没有变更。原 D 工作区和用户数据不在本轮写入范围。

## 实现与原实现来源

`update.ts` 使用实际 `userScripts` schema 和 public Drizzle API。22 项列联合类型仅为 21 个可选字段及 `updated_at`；按 wrapper 给定列顺序构造 SQL-wrapped bare placeholders 的单行 `user_script_update_values` CTE，绑定保留原值和引用，id 最后。SET 仅有选中列，每项读取该 CTE 的标量子查询。WHERE 仍为 bound-ID equality 与 `deleted_at IS NULL`。直接返回 `.prepare().run(bindings)` 的 native RunResult，不复制、不预读属性、不重查存在性。

helper 不取库、不读取时间、不发事件、不管理连接／事务，不添加校验、catch、Date encoder、缓存、raw UPDATE、private API 或假表。内部 bindings 类型诚实包含可能的 `undefined`，选中字段的第二次读取变成 undefined 时不会被 Drizzle 的普通 SET 省略规则丢弃。

`mutations.ts` diff 仅增加 helper/type import、列容器类型、22 个 push 的字段文字与最终 info 初始化替换。21 个显式 if 的顺序、第一次选中检查与第二次取值、三 flags 的第二读 truthiness、所有读取后才 prepare、getDb→clock、空 patch true、原始 values 顺序、事件前后两个独立 changes 读取保持。toggle 仍委托 update；create/delete 和两个 legacy 认领函数原文保持。

父已通过 `check-permanent-provenance.mjs`：完整旧 Git wrapper 与 oracle SQL、helper/type/wrapper 与接受候选一致，其余顶层语句和已有 imports 保持。复核直接检查 diff、完整 oracle 与候选，而非仅依据报告。旧 helper 的动态 SQL 与完整 wrapper 独立保存，没有共享 candidate 的字段选择／谓词构造器；fixture 仅复用既有合成存储初始化和快照。

核心作者先前两项诊断已在终审前修复并保留首次记录：工厂体缩进意外改变 SQL template literal 空白，恢复原 Git 四行模板；Date 编码器负对照直接把 Placeholder 放入 Date typed 列未通过 TypeScript，改用 public `sql.param(17, userScripts.updated_at)`，没有 cast 或放宽 schema。父最终来源门与作者后续类型／focused 均通过。当前规范的签名、§7 矩阵与两项教训和代码一致；这些是已有修正，不是本 reviewer 新发现或新修复。

## Focused 与实际原生证据

focused100 在独立 old/new 库运行完整 wrapper，比较 schema／完整行／storage classes／轨迹／事件，另外断言明确预期值、代码或原值 identity。捕获函数重新抛出断言错误；guarded listener 只记录数据，在外部断言，避免吞掉测试失败。

覆盖全部 21 单字段、完整和稀疏 patch、完整 27 列、未选列／child 保留、UPDATE OF 精确目标、3..23 个原始参数和引用。空／unknown-only／全 undefined 仍取库和 clock但零 SQL／事件；非空 missing／NULL／undefined／墓碑返回 false。同值写入保留 native changes。继承／nonenumerable／Proxy 输入不枚举，改变／抛错 getter、第二次 undefined、flag truthiness，以及 getDb／clock／getter／prepare／run／event 的错误停止点均有明确断言。

helper 原结果 identity、未定义 native result、两次可变 changes getter 与中间事件、changes getter 抛错、禁止读取 rowid 均由 controlled seams 验证。selected-only、undefined 丢失、Date 编码、getter 缓存的负对照分别产生真实可观察差异。没有用“双方都出错”代替期望行为。

父永久 native 首轮记录：

| 项目          | 证据                                                               |
| ------------- | ------------------------------------------------------------------ |
| 实际 runtime  | Electron 43.4.0／Node 24.18.1／ABI 148／SQLite 3.53.4              |
| 新建样本      | `algo-electron/tmp/user-script-update-native/case-14IMAu`          |
| 结果          | 14/14；0 fail、skip、cancel；159 handles closed                    |
| 时间          | node:test 3231.503 ms；wrapper 3461 ms                             |
| 源稳定        | helper／mutations／oracle／native 四文件不变                       |
| bundle SHA256 | `e1cd8def75bad203e1d37a98c16ec937cf9fe504a6d0adf0f9d806cdc7d80252` |
| log SHA256    | `1bf05d900f1db7df1a78a63dc3ea3513eab526fe29f89b14030df40a803d6741` |
| result SHA256 | `40ae54fc4244c80582f6a000ab66abc77f8b64d08de3ebd0d299694f52e88e12` |

日志／result／source／bundle 位于 `algo-electron/tmp/a7e-user-script-update-2026-12-05/permanent-native-first*`。目录日期为历史命名，不代表本轮执行日期。

14 组实际覆盖 selected-only 与完整存储、空 patch／同值／toggle、missing／tombstone／NULL 和字符串边界、raw 数值／BigInt／Buffer／undefined／array 参数、getter 在 prepare 前完成、孤立 NOTNULL／CHECK 和标明 trigger-induced 的 UNIQUE、BEFORE IGNORE／FAIL／ABORT 与 AFTER 修改／删除、readonly／query_only、真实 COMMIT 失败、嵌套 scope、autocommit／重入、关闭／替换／重开本轮 handle、4/8 MiB UTF8 内容及 SHA 一致。

COMMIT 用 deferred FK 让 callback 已正常返回且观察到更新行／事务中状态，随后提交才失败；行、child 和 scripts topic 回滚。caught inner rollback 的 outer 仅发 sites，避免已有 scripts 去重掩盖 topic 泄漏。schema-order SET 负对照双方都成功，却把 icon/code/clock 存入错误列，明确检验原参数序列而不依赖单纯绑定数量错误。所有 actual-native 路径均使用真实 SQL／native binding；controlled clocks／observer 仅用于记录边界。

## Caller 43 项与跨层核对

新 caller suite 直接使用真实 repositories、`persistUserScriptInstall`、`registerScriptsIpc`、远程 installer 和 registry；没有 mock 仓库成功。替身仅为 trusted sender／Electron app path／dialog／网络／时间及一项 unlink 故障。数据库、事务与受控目录内的文件真实执行。43 个用例每次新建 store，finally／afterEach 恢复订阅、spy 和连接；不是实际窗口、sender 安全或外网验收。

- SAVE 输入严格要求名称和站点 JSON，成功规范化 JSON但保留名称文字，仅 SET name/sites/time；无效／多余／缺少字段拒绝。missing／墓碑／IGNORE false 抛现有错误且零 refresh。SAVE 无法表达空 patch，测试没有伪造该通路。
- TOGGLE 总会传 enabled；同值仍遵从原生变化结果，只有 true 才刷新。两通道都验证 event→refresh，并证明 refresh 失败保留已提交行／事件。
- 实际普通 installer 的 sourceUrl undefined／null／空串／truthy 四分支逐列核对 27 个父列、完整资源列／BLOB／排序、全部 update-state。undefined 不选择 last_install_url，null／空串会选择；只有 truthy 带 validators。显示名、身份、enabled／auto-update／site bindings 与 values／host permissions 保持。诊断 trigger 防止误走 create 或 identity claim。
- 空资源／无 URL 普通更新仍清资源并替换 current state／清 validators。parent ABORT、parent IGNORE false、resource、state、实际 COMMIT 五种失败，分别覆盖新目标与复用目标。记录 parent 写之前文件已就绪，真实 callback 完成与提交失败分开；完整父／child 回滚、无 topic，新目标删除、复用目标和选中源／旧文件保留。
- cleanup EACCES 验证原错误优先级和拒删文件保留。成功清理覆盖无引用旧托管文件删除、选中源、NULL-ID 活动 survivor、非托管名与托管目录外文件保护。所有文件仍限于本用例目录。
- 注册的本地 IMPORT_FILE 覆盖成功／parent failure／refresh failure；远程 7 项覆盖成功、五类持久化失败和 refresh failure。event→consume stage→consume registry→refresh 顺序明确；失败保留 stage／registry，去掉诊断 trigger 后同 installId 重试成功，证明 finally 释放确认锁。refresh 失败时已消费状态保持。

对照实际 `UserScriptInstaller.ts` 和 `registerScriptsIpc.ts` 的执行路径，上述断言对应可达分支。两份旧 legacy 入口不属于 A7e 普通更新证明，测试和规范未把普通更新等价推广至 `UPDATE OR IGNORE`。

## 本复核者完整检查

所有作者停止改源之后，固定 Node 22.23.2、TZ=UTC，依次执行以下完整检查。使用包本地 CLI，参数与 package scripts 等价；没有装依赖或重建 ABI。首次日志分别写入，不覆盖历史结果。

| 门                    | 命令                                                                                           | 首次结果                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 完整 production types | `node node_modules/typescript/bin/tsc --noEmit`                                                | PASS，6825 ms                                             |
| 完整 tests types      | `node node_modules/typescript/bin/tsc -p tsconfig.tests.json --noEmit`                         | PASS，12522 ms                                            |
| 全量 lint             | `node node_modules/eslint/bin/eslint.js . --report-unused-disable-directives --max-warnings 0` | PASS，24417 ms                                            |
| 新旧相关 UTC 回归     | `node node_modules/vitest/vitest.mjs run <21 paths>`                                           | 21 文件、542 tests PASS；Vitest 10.40 s／wrapper 10848 ms |

21 文件的精确路径保存在 `review-related-utc-first.json` 的 command。组成是旧 19 文件399项，加新 focused100 和 caller43：A7a/b/c/d 的 detail/list/create/delete 与 callers、identity/runtime migration+repository、import、service、update service、remote installer 及列表 runtime/import/update。旧断言未修改。新的 caller 样本为 `tmp/user-script-update-callers/run-YSNq3r`，43 handles closed；旧 create caller 本次新样本 `run-pVsgbk`。

`review-production-types-first`、`review-test-types-first`、`review-lint-first`、`review-related-utc-first` 各自 `.log/.json` 均在 evidence 目录，记录 exit0、runtime、UTC、时间、命令、日志 SHA 和 12 文件前后 hash。前三日志为空，SHA 为 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`；组合日志 SHA 为 `8adeeaba33f4ca30627a99f4cb0e314e8395dc890dcdd0dde92b3f85cc1512dd`。四次检查源 hash 全部相同，没有失败后重跑。

`tests/verify.mjs` 为新 focused 增加一条 DB Vitest 注册、为 native 增加一条串行 Electron 注册，`vitest.config.ts` 精确排除该 native 文件；既有注册与排除不变。四份 README 如实区分实际 native、controlled caller 和成本／schema 范围，规范索引及当前 task 文档已同步。

## 冻结来源

`algo-electron/tmp/a7e-user-script-update-2026-12-05/review-source-snapshot.json` 的 `files` 为仓库相对路径→SHA256，已核对与 Git 当前所有包内 tracked diff＋untracked 源的集合恰好一致。snapshot SHA256：`f20026e608e7c350a9c7c6fda3233374b0edf283058c9de0bc86af158e0cef09`。父 `source-gates.py` 可直接读取；后续更改任一源需重新解释该门。

| 文件（algo-electron/ 相对）                      | SHA256                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------ |
| electron/db/repositories/userScript/update.ts    | `f4c259c29f2271e06f8bee7c74efdbda5e9cf29052ff767cf7b177c24f822410` |
| electron/db/repositories/userScript/mutations.ts | `2c235a65233982d43c9486f3eb27f12ddbd7d7a1367e170a35307b608eb86246` |
| electron/db/repositories/userScript/README.md    | `2bceec601c213956f9e67b5bc9e5b4e413f09742210b01b558a1b04cf7b61cdd` |
| tests/db/user-script-update-oracle.ts            | `3917c97ff1eb51fd857636cb7f10f2b9c9b39af5325688fe6dd51b4db4f8beea` |
| tests/db/user-script-update.test.ts              | `64e14bffc83e0118bc6e89b8ef0b42a0a84894367f0d4f2622142d177bd7af93` |
| tests/db/user-script-update-native.test.ts       | `bf4b775e8f1c3c627ec9cc4531e516b044676335e1fcd02ddc0ea3315ba0bb2d` |
| tests/ipc/user-script-update-callers.test.ts     | `64d8212534c8ae0ec7f77b31a6185553fe04b1ac2f5de4f236eded5d5e5de33a` |
| tests/README.md                                  | `4002e40b84e7ae46b29c0da71db1c92f46d41ea00971919e7db9da5fc880946b` |
| tests/db/README.md                               | `a0923230d9aa9b1c4dde37a6632130b3443460db488fc09163ede8b2e3c07fb4` |
| tests/ipc/README.md                              | `92fba38456d4d6d89014aafaa1e513d30471c275a3f3971e31c548a19c6ed4a8` |
| tests/verify.mjs                                 | `772099df4534610392ad83ee41e6091f7557b5589ae5cbd28dbfeebb3345e2ac` |
| vitest.config.ts                                 | `25776948f14978e17b56acdc886d16b4130a0c6c8e32eac3a41bda3ce0d87858` |

## Findings (fixed)

无。本 reviewer 没有修改产品、测试或 runner。作者已修复的模板空白和负对照类型诊断在上文追溯，未冒充本轮新修复。

## Findings (not fixed)

无未解决的实现／测试问题，无因产品决策、公共接口或模块边界而搁置的发现。以下是验收边界，不是待修缺陷：

- 只对 frozen030 与已记录的有限 DDL 诊断授予等价，未穷举 2^21 子集或无限大小输入。
- 保留已批准的构造成本：小样本候选 toggle 0.174–0.254 ms、sparse 0.183–0.341 ms、full 0.582–0.887 ms，对照旧 0.008–0.063 ms。8 MiB 无 trigger 的 full 中位数旧30.2312／新33.3654 ms；both-trigger 32.1507／31.3098 ms不作性能提升声明。DELETE-journal／autocommit／no-op event 的隔离测量不证明生产 WAL installer 事务性能或峰值内存。永久大源码测试只验证正确性。
- 父仍须完成串行 all／UI／build、正常 hooks＋立即 push、feature CI、受测 squash tree 和精确 integration CI，并检查既有1237源码与原 D62项保护。源码 GO 不能替代这些后续门。

## Verification

- Lint: **PASS**，完整包、首次通过。
- TypeCheck: **PASS**，完整生产与测试两套、首次通过。
- Tests: **PASS**，本 reviewer UTC 21 文件542项；父首次实际 native14／159closed的源与证据已独立阅读。
- 来源：**PASS**，12文件四轮前后稳定并已冻结；无额外包文件变更。
- 全量／UI／构建／Git／远端集成：由父执行，本文不提前宣布完成。
