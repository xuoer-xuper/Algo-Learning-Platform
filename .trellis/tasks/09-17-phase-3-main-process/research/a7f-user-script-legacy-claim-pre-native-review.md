# A7f standalone legacy claim：有限实验执行前独立审查

2026-12-06，Asia/Shanghai。当前受测工作提交 `a120e3c2514a25d4e72b56b6291ec67a412fe6af`，A7e 树 `3c86222abc887def5c42d098e880025f9ddc76df`。本报告与所有本复核者证据只写在 ignored `algo-electron/tmp/a7f-legacy-claim-review/`，未改变 tracked／unignored 文件、产品／测试、runner 或正式保留规范。

**结论：PRE_NATIVE_GO。最终静态包与384项来源清单已逐项核验，所有271个metafile输入已纳入冻结；作者完整两套strict、explicit typed lint、最终JS lint与语法检查均通过。** 本文不表示原生实验已执行，不批准产品替换或正式保留登记。原生执行只由父在本地 all／UI／build 空闲时串行安排。证据范围限 standalone `claimLegacyScriptIdentity`，不是事务 `updateScriptWithLegacyClaim`，也不是完整 Drizzle 迁移候选。

## 来源与哈希差异

独立从 Git 读取历史源 `8e7d0b13a884251c53c2fd73b0a7c2e9105642bc`、A7e 前基线 `c86143db4d4ad6ec91834571beaf78de89adbd90` 和当前提交 `a120e3c2514a25d4e72b56b6291ec67a412fe6af`，AST 提取 standalone 原函数的原文。三者和当前工作文件完全相等。保存的 `original-mutations.git.txt` 精确等于历史 Git 全文件；当前 whole mutations 因 A7e 普通更新而不同，不把历史 whole 文件误称当前全文件。

设计报告 SHA `6e028df742379c77b8fdaf0e89d37cecb26cd109ed4d89d2e69d14cf234d3419` 是函数 `getText()` 无尾换行的字节。作者快照 SHA `2f960a0f0fe7f9100118c05bf5615339f615c92eba0aab157208f8e2871f91d3` 是完全相同函数后追加一个 LF；已独立断言 `stored === expected + '\n'`。这是提取规则区别，不是代码变化。作者已在 `provenance.json` 区分 historicalSourceCommit、a7eBaseCommit、currentReviewHead 和两种 hash，首次标签仍保存在 `provenance-initial.json`。

`oracle.ts` 保留完整原 wrapper 的执行体，只做工厂依赖注入与外部缩进；独立 AST printer body 对照通过，SQL template literal 字节也精确。`plain-control.ts` 相同，只把 `UPDATE OR IGNORE` 改成 `UPDATE`，对应 `.sql.txt` 也仅该变化。临时 `type-contract.ts` 将两者工厂返回类型与真实产品函数双向检查。观察／SQL／typed oracle没有共享修改后的判定逻辑。

独立记录为 `initial-provenance-review.json`。未调用 author checker 覆盖其首次结果；本 reviewer 的读取和比较没有导入运行任何数据库模块。

## 因果对照与有限场景

已逐段审阅 probe、oracle、plain control、运行器和静态配置。范围为 11 normal、3 policy group／8 query variants、12 controlled seams、6 lifecycle；没有多字段、成本、EXPLAIN 或大源码矩阵。

| 组 | 设计与断言 |
| --- | --- |
| 11 normal | 非空／空 namespace、local前缀、missing／墓碑／已认领、NULL与存储空ID、case区别、0／fraction clock。原wrapper成功／false、SQL数量、事件、成功raw三参数及完整27列预期。 |
| canonical冲突 | 真实baseline partial UNIQUE；IGNORE返回false，plain抛具体UNIQUE。父完整行及四类child保持；无scripts事件。 |
| canonical冲突＋BEFORE audit | IGNORE／plain／catch-false／prefilter四策略，明确比较audit保留或撤销。prefilter多一个namespace绑定，标为四参数诊断，未伪称原三绑定等价。 |
| AFTER内部NOTNULL | 两策略保留相同原SQL参数；具体NOTNULL code、父更新／回滚、后续marker、内部表零行、child和事件各自有预期，不只判断双方不同。 |
| 12 seams | getDb→prepare→clock→run→changes1→event→changes2、七个阶段故障、local早退／namespace方法异常、两次可变changes与中间事件。fake对象只用于阶段观测，未冒充native结果。 |
| 6 lifecycle | 实际产品函数＋真实当前连接下的成功事务、callback完成后真正deferredFK COMMIT失败、caught inner rollback后outer-only sites；query_only、closed、current handle。 |

`plain` 只是一条冲突子句控制，正确隔离普通UPDATE的ABORT语义；`catch-false`明确模拟吞错替代；prefilter明确模拟提前排除目标。没有将任一控制描述成完整 public Drizzle 候选。公开 UPDATE 类型与 dialect 缺少 OR IGNORE 的事实仍来自已审源码，不根据此 probe 推断新 API。

canonical fixture 在冻结schema下本就合法：legacy namespace NULL与canonical非NULL可同时拥有同identity。冲突来自认领动作本身，未禁用约束。BEFORE audit和AFTER NOTNULL表／trigger是明确附加诊断，不据此宣称支持任意外部DDL。

真实COMMIT case使用 `runUserScriptTransaction` 和 deferred FK trigger；marks 必须记录 claimed=true、事务内与更新后namespace，callback正常返回之后外层才抛FOREIGNKEY。随后全父／child／audit状态回滚、无事件。inner rollback外层只发sites，不做另一成功scripts写入，因此主题去重不能掩盖泄漏。listener仅收集tables／事务状态，无内部断言；`attempt`重新抛出AssertionError。

观察器只记录成功完成的native run实参／RunResult，失败run不进入raw数组。这不妨碍明确constraint结果，但证据不能称为“所有失败绑定序列均已捕获”。无plain性能或完整迁移等价声明。

## 新样本与失败证据

probe固定包cwd、实际Electron与ELECTRON_RUN_AS_NODE，目录通过ancestor symlink／realpath验证，新建唯一 `run-*`。每个case使用新的序号SQLite路径，校验父目录包含关系。普通诊断库执行冻结baseline；真实transaction/current库使用现有 `initDbAtPath`，没有访问旧证据库或user profile。

每个新库立即加入handles集合；正常case显式关闭，失败由最外finally逐一检查／关闭并记录closed状态和close errors。订阅、Date.now和prepare在各自finally恢复。baseline直接库的pragmas与实际initializer事务库的pragmas分别记录，不能把前者的DELETE条件当成后者WAL条件。

runner在执行前校验freeze，新label bundle/log/result采用不可覆盖写入，隐藏Electron窗口、同步等待exit。执行后逐项hash变化／读取失败写入result，然后才抛失败；probe同样将sourceHashErrors纳入FAIL并继续写evidence。不会因末尾来源校验抛错而遮住已有实验结果或关闭统计。开始前缺失来源仍直接拒绝运行；这时尚未打开任何DB。

## Findings (fixed)

以下是 reviewer发现后与原作者协调完成的临时局部修正。所有修改仅在作者owned ignored目录，发生于任何原生执行之前，没有修改产品或扩大样本数量。

- `probe.mjs`：NULL-ID额外行初始namespace非NULL，会让错误 `id IS NULL` 实现也被另一谓词挡住。改成 namespace=NULL、不同identity_name；现在false能单独观察bound NULL equality。
- `probe.mjs`：正常、AFTER成功与真实transaction成功原先主要断言namespace／clock。补齐before映射后的完整27列、未改行与child保持；记录实际initializer的pragmas；成功policy run明确0／1 changes和原三绑定，prefilter四绑定单独。
- `run-native.mjs`／`probe.mjs`：postrun来源读取／hash错误原会先throw而缺少result/evidence。改为收集sourceChanged/sourceHashErrors、先写结果再失败，保留首轮诊断。
- `provenance.json`／`check-provenance.mjs`：说明历史／当前commit与尾LF规则；增加完整函数原文和快照exact LF断言。初始provenance保留。

## 静态验证范围

作者首轮完整两套strict及explicit typed lint记录均exit0，六份TS／config前后hash稳定，日志均0B。未因只有命令字段缺失而重复执行相同检查；作者后补准确可执行命令的说明，不改首次结果。JS probe／runner后续修正以最终语法／显式JS lint门单独覆盖，不能由TS门代替。

本 reviewer独立用TypeScript解析临时配置：production原486入口全部保留，新增3入口共489；tests原355入口全部保留，新增3入口共358；strict=true、reference不变。三入口恰为oracle、plain-control与type-contract。ESLint calculateConfig/isPathIgnored确认三文件均未被tmp默认排除，实际使用临时production project，typed no-floating-promises及no-explicit-any为error。记录 `static-scope-review.json`；这次配置检查不是重新跑类型或lint，也不宣称JS受到TS检查。

## 最终冻结

作者 `prepare-freeze.mjs` 首次最终静态检查日志明确 executable／args／cwd／exit／时间／log hash；最终probe syntax65ms、runner syntax66ms、四个临时JS文件explicit lint1338ms均exit0，日志0B。静态esbuild构造961307B包、生成metafile，未执行bundle。前三TS源及配置hash仍与先前两strict／typedlint首轮一致，JS局部修正无需重跑无关类型门。

独立 `review-source-freeze.json` 已复制全部384个作者freeze映射并重新计算每个hash，271个metafile输入集合逐项相等且无遗漏。包括tree-shaken输入、runtime读baseline、实际driver JS与win32-x64 addon、external logger、Electron exe／资源、esbuild与Node工具身份。public API d.ts／dialect另标来源证据，不声称standalone运行Drizzle。A7g草稿、未执行报告和将来的native输出不属于A7f执行输入。

| 对象 | SHA256 |
| --- | --- |
| 作者 worker-source-freeze.json | `73b11cd55f62662ca06d44f633cd6270fdc88fb0235634e8acd9f6541ce7e857` |
| 本 reviewer review-source-freeze.json | `1e32ca1036760afb3f66204bc3e27ea2fa317e89e189a9f08420e67f75f7dff2` |
| probe.mjs | `c66fb34da6f991f42d401b222ead76bc31c3a353779b7646813c7ca6145386cd` |
| run-native.mjs | `82259c56c8ed89467115dccf5451081e4f7e6c32971992c140d0d0ca41e8673f` |
| oracle.ts | `59e8ff7ea018175797de63519bde2c91957bb8e2812dd560a7d1092e130fa9cf` |
| plain-control.ts | `af52beb233e9793a1153b51fb05a345ee557ea0ee64fc569e61b32d619e32a69` |
| static-first.bundle.mjs | `19aa34ca42b8cd8b9d0258a3e91eada0a31e4f8da692def0c48287f933ee72c7` |
| static-first.metafile.json | `267f8ff5f0fa02e42e8bd5ceedbf3f8140b77bb07a71bfafc6e210505f95661e` |

最终冻结检查时HEAD仍为a120e3c，`git status --porcelain`为空。父可用pinned Node22.23.2在包cwd执行 `node tmp/a7f-legacy-claim-feasibility/run-native.mjs native-first`，由运行器新建首次actual-native bundle／log／result并启动已冻结Electron。当前授权只针对这份冻结源；任何后续相关源变化需重新解释门。A7e最终集成后检查执行输入一致方可复用证据，提交号本身改变不是重跑理由。

## Findings (not fixed)

没有尚未解决的源码／静态问题。native运行、具体冲突／trigger实际效果、全部handle关闭、零错误及source稳定只能由后续真实执行确认。

## Verification

- 类型：作者首次production/tests strict均PASS；独立确认原入口＋临时3文件实际覆盖。
- typed lint：作者首次PASS；独立确认临时文件生效。
- JS lint／probe和runner语法：最终首轮PASS，实际覆盖最新源。
- 来源：历史／基线／当前函数、oracle body／SQL及clause-only control核对PASS。
- 冻结：384项hash、271项bundle输入全部PASS；当前Gitclean。
- native／DB／UI：本复核者未运行；当前报告不作已通过声明。
- 正式保留登记／A7e后续集成：保持父流程的既定门。
