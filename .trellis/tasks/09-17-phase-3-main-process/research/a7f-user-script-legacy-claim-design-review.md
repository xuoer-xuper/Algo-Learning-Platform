# A7f 独立 legacy 身份认领：源码设计复核

2026-12-06，Asia/Shanghai。审查基线 `c86143db4d4ad6ec91834571beaf78de89adbd90`；A7e 永久源已获得独立 IMPLEMENTATION GO，父全量与精确集成门仍在进行。

**结论：有限实验 GO，产品迁移／原生保留登记尚未 GO。** [源码设计草案](./a7f-user-script-legacy-claim-design.md)的切片选择和语义风险判断成立。只研究 standalone `claimLegacyScriptIdentity` 的一条 `UPDATE OR IGNORE`。可以在父安排的后续独立实验中验证是否应明确保留原生；本文没有运行实验，也没有把源码观察写成最终保留决定。

A7e 产品／测试源和既有冻结证据保持不变。允许在 A7e 全量／远端门进行时，仅于 ignored tmp 准备冻结 oracle、子句控制与有限 probe，详见后文准备边界。A7f 正式决定时以父确认的 A7e 集成提交重新核对来源；actual native 只能由父串行安排，不能与 A7e 全量／UI／build 共用运行窗口，也不能操作原 D 工作区或留存数据库。阶段 3 与主 PR8 继续开放。

## 源码事实

已读取 standalone 函数及其 facade、另一个事务 legacy 函数、实际 installer 调用处、identity tests、事件事务包装、frozen030 schema／baseline，以及安装的 Drizzle 0.45.4 UPDATE d.ts／dialect。全仓 `electron/src/tests` 调用检索结果：

- `claimLegacyScriptIdentity` 由 `userScriptRepository.ts` 导出，当前直接调用只有 `userScriptIdentityRepository.test.ts`。没有生产调用方，不应为本实验新增调用方、删除 API 或合并函数。
- 生产 installer 在 `claimLegacy` 为真时调用 `updateScriptWithLegacyClaim`。该函数包含独立普通 claim UPDATE 和 17 可选内容字段 UPDATE、两次 clock、严格 changes===1 判断、空内容错误、transaction 与外层 catch false，须另切片审查；A7e 21 字段普通更新 helper 不能直接代入其语义。
- AST 提取当前 standalone 函数后与基线 Git 原文逐字相同；函数 SHA256 为 `6e028df742379c77b8fdaf0e89d37cecb26cd109ed4d89d2e69d14cf234d3419`。A7e 未改该函数。

原 public 签名与执行次序为：

```ts
claimLegacyScriptIdentity(id: string, namespace: string): boolean
```

1. 先执行原值上的 `namespace.startsWith('local:')`，true 直接 false。这里先于 getDb；不 trim、normalize、提前取库或转换 namespace，保留原 JavaScript method receiver／错误。
2. getDb 后 prepare；prepare 已完成才求 `.run(namespace, nowMillis(), id)` 的中间 clock 参数。不能把 clock 提到 prepare 前。
3. 原 SQL 仅 SET namespace／updated_at；WHERE 同时要求 `id = ?`、namespace NULL 和 active。绑定 namespace→clock→id，三个位置保持。NULL ID 是 SQL equality no-match，不是 IS NULL；空 ID／空 namespace 仍可表达原存储。
4. run 的 info.changes 先判断事件，再独立读取一次返回 boolean。无 rowid 读取、结果 copy、预查、catch、事务或补偿。

frozen030 活动身份索引分别是 `(namespace, identity_name) WHERE deleted_at IS NULL AND namespace IS NOT NULL` 与 `(identity_name) WHERE deleted_at IS NULL AND namespace IS NULL`。因此同一个 identity_name 可同时有 legacy NULL namespace 与 canonical 非 NULL namespace；把 legacy 认领到已有 canonical namespace 会直接触及真实业务 UNIQUE。普通 A7e 更新不选择 namespace／identity_name，两者风险不同。

已安装 `SQLiteUpdateConfig` 只有 where/limit/orderBy/set/table/from/joins/returning/withList 等，没有 conflict action；公开 builder 没有 `orIgnore`。`SQLiteDialect.buildUpdateQuery` 固定组合 `with...update <table> set...`。这支持“目前公开 UPDATE builder 无法直接表达原冲突语法”的判断，但单靠接口缺失仍不构成原生保留验收。

原生 seed 的已批准例外是审查方法参考，不自动覆盖本语句。不能以裸 SQL 数量清零为目标改用 INSERT／REPLACE／ON CONFLICT、private config、假表名、dialect monkey patch 或依赖升级。plain UPDATE 的 catch false 与额外 NOT EXISTS 筛选也不是默认等价替代。

## 最小实验与停止条件

建议一次清晰的实际 Electron 实验，保留原函数完整来源和原始 SQL，另外只建立**冲突关键字控制**：从原语句仅移除 `OR IGNORE`，其余 SQL 字节、三个 binding 位置、输入与存储均不变。这个控制是因果诊断，不叫作已编译的 Drizzle 候选。当前没有理由构造完整替代服务或再跑性能／大源码矩阵。

实验记录按下表分组，不做 namespace×ID×clock×trigger×事务的笛卡尔积：

| 组             | 必需的最小观察                                                                                                                                                                                | 目的                                                     |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 来源/API       | exact 原函数与 SQL；安装版本、UPDATE public 类型／实现 hash；输出实际 runtime／pragmas                                                                                                        | 明确“原生保留决策”的对象和限制                           |
| 正常行为       | 正常非空 namespace、空 namespace；local: 提前 false；missing／墓碑／已认领 false；NULL ID、存储空 ID；一个大小写区别样本                                                                      | 记录真实函数合同，不把拒绝认领当故障                     |
| 真正身份冲突   | legacy 与 canonical 同 identity 的 baseline UNIQUE；比较 IGNORE 与 plain control                                                                                                              | 正常产品 schema 就能触发的语义差异                       |
| 可观察副作用   | 同一身份冲突加一个 BEFORE UPDATE audit；另一独立样本用 AFTER UPDATE 内部 NOTNULL 写与后续 marker                                                                                              | 检查 catch／预筛选不能自动恢复的行内语义，不混淆参数顺序 |
| 调用次序       | 一个受控阶段 trace；local／非法 namespace 早退或异常；prepare 错误先于 clock；raw0／fraction；两次 changes getter及事件间隔                                                                   | 保留封装合同，不需要重做 A7e 所有 getter／容器矩阵       |
| 事务与生命周期 | 使用真实现有 `runUserScriptTransaction` 的提交成功、callback 已完成后 deferred FK COMMIT 失败、caught inner rollback 的 outer-only sites；一个 query_only 写失败和 closed/current-handle 边界 | 明确事务属于调用方，确认事件作用域涵盖真实 COMMIT        |

以全部27个父列、适用时四类child完整快照、原生 changes／错误 code／事件／audit／事务状态作为观测；每个样本先有期望结果，再做差分。控制组只在需要判别冲突策略的样本运行，不必每个 lifecycle／seam 都重复两份查询。已有 identity/runtime 回归可在最终记录阶段作为相关检查，不能代替实际 native 冲突样本。

两个最有价值的诊断应保持独立：

- **canonical UNIQUE＋BEFORE audit**：设计预期原 IGNORE 返回0 changes／false、无 scripts 事件但 BEFORE audit 可能保留；plain UPDATE 默认 ABORT 则会抛 UNIQUE并回滚语句内 audit。应运行后断言实际效果，再据此讨论 catch。将错误捕获并映射 false不自动恢复被 ABORT 撤销的 audit。若要把 NOT EXISTS 预筛选写为“已测不等价”，只增加一条明确标记的筛选控制并直接观察它跳过 BEFORE；不必构造迁移候选。没有跑筛选控制时只能称设计推论。
- **AFTER 内部 NOTNULL＋marker**：设计预期 outer IGNORE 对内部违反约束的语句有影响，可能允许父更新和后续 marker，而 plain 的 ABORT效果不同。必须以实际 SQLite 观察为准，记录具体 constraint code、父与audit行，不能仅凭“都成功/失败”作结。CHECK、RAISE(IGNORE/FAIL/ABORT) 不必全部交叉增加；只有所选最小样本不能清楚分离行为时，再各加一个标明诊断的独立case。

上述 trigger 表／constraint 是实验诊断，不能声称正式迁移接受任意外部修改的schema。原生 OR IGNORE也不保证忽略 FK失败；真实 deferred FK 的 COMMIT样本应明确断言 callback正常返回且观察到写入，随后错误发生在提交，父行／child／topic回滚。caught inner rollback 不在外层做成功 scripts写入，避免去重掩盖泄漏。guarded subscriber 只收集观察，断言放外部；操作捕获必须重新抛出 AssertionError。

一旦 canonical冲突和至少一个副作用样本清楚证明普通 UPDATE／catch不等价，且 public API缺口已确认，应停止扩展替代方案。剩余少量原合同／生命周期记录用于防止错误文档；不需要 EXPLAIN、opcode统计、4/8 MiB输入、性能跑分、泛化的多字段helper或全部非法binding组合。若实际结果与设计预期不同，保存首轮失败、指出差异并修正实验假设，不以无解释重跑替换证据。

## A7e 等待期间的准备边界

**允许临时准备，不要求 A7e 远端门结束后才开始写实验代码。** 可由父指定所有者在本 worktree 的新 ignored `algo-electron/tmp/a7f-legacy-claim-*` 目录中复制并核验完整原函数／SQL、保存 public API 来源、编写上述 clause-only 控制与有限 probe／运行器，进行显式覆盖临时程序的 strict 类型与 lint、静态来源核对和 bundle 构建。目录不能覆盖 A7e 证据或旧 A7f样本；probe 不得被加入package/test runner/永久配置，不得写产品、公共schema、依赖、ABI、版本或正式保留规范。

准备与 A7e 的 source gate 保持分离：12已审包文件、1242个父冻结非Trellis文件和原D保护集合不能因准备改变。不要在A7e测试运行时执行probe、建库或启动另一actualnative／Electron／UI；静态准备不包含数据库执行。父在 A7e all/UI/build 等本地串行门均无活跃进程、probe源经独立审查后，可在等待远端CI时安排一轮实际native实验，不必空等网络门。该轮仍是临时研究证据，不是A7f正式产品／保留验收。

若在A7e精确集成之前完成临时实验，最终决定必须对照集成提交重新检查 standalone完整原文／SQL、schema／baseline、client／事件事务模块和实际driver/Drizzle依赖等执行输入hash。全部相关输入相同可复用已有证据，提交号改变本身不要求重跑；任一相关源变更需解释影响并重新冻结，不能把旧结果无条件归给新基线。A7e未通过精确集成时，A7f正式保留登记、永久产品变更及其提交合并仍等待。

## 证据交付与后续决策

实验 bundle／源／schema／运行器 hashes、第一次日志／退出码／runtime、fresh目录、打开／关闭句柄数、零close errors和源前后稳定都应保留。任何运行时数据库仅为新建合成样本；先确认 resolved目录包含关系、symlink／realpath，结束关所有handle，不删除失败证据。原函数无产品改动，因此不需要在这一步重写 runner或永久套件。

若实现了任何额外 TypeScript临时函数，相关 strict生产／测试配置必须实际包含它，typed lint也须显式覆盖；不要让默认 `tmp/**` 排除造成“全量已检查候选”的错觉。只查看d.ts／源码不是编译。若根本没有新Drizzle候选，就直接注明“未构建候选；已证实公开能力缺口与原生语义差异”，不虚构候选通过。

完成有界实际证据后，先由独立复核核对因果差异／来源／关闭状态，再由父在维护者持续授权范围内作正式保留或继续研究决定，不另行向用户重复索取已经授予的推进权限。若采纳原生保留，应更新专门 executable contract、迁移清单与任务边界，准确标为“独立认领已审定保留”，不要把另一个事务函数的两条 UPDATE 同时标为完成。最终按任务范围完成正常hooks／立即push、featureCI、受测树与精确integrationCI；A7e先决门不能被本设计结论跳过。

## 来源冻结与检查结论

以下为本次纯源码读取时的身份。A7e后续合并可能改变所在commit，但standalone原文应仍按函数hash复核。

| 对象                                   | SHA256                                                             |
| -------------------------------------- | ------------------------------------------------------------------ |
| A7f设计草案                            | `8dd13ae73c5c76dad9fdba4915f2e304a65eacc99a461141f2e62a7eee38a39e` |
| mutations.ts（含A7e普通更新）          | `2c235a65233982d43c9486f3eb27f12ddbd7d7a1367e170a35307b608eb86246` |
| userScriptRepository.ts facade         | `56f4d541119e6c70fdfa53643b1fe52c4d29e3ee85745997088a405613fa079d` |
| src/main/db/schema.ts                  | `b7d8bd0cff2ed9409f29685ee25ccd18c8e5808a867f8465c056caef7849165e` |
| drizzle/0000_baseline.sql              | `b92f46f0e3cf2258b73dd4c1845c4646640b2f7d98309ef96d681bbf2bc20216` |
| drizzle-orm package.json               | `0053890bb51fa62e886e4c0ef549611249da665e23c8642586bdcf910de5da64` |
| sqlite-core/query-builders/update.d.ts | `663800dc36a836040573a5bb161d044da01e1eaf827ccc71a40721c532125a80` |
| sqlite-core/dialect.js                 | `bdfdc50408b0b175b413692fcc49c13f9ebcffc41805b7159a9022328aee281f` |

## Findings (fixed)

无产品或测试修复。本报告收敛实验规模并澄清证据标签，未改作者设计稿。

## Findings (not fixed)

无阻断源码设计的错误。原生保留仍是**待实际有界证据和独立审阅的正式决策**；这不是源码审核可自行完成的登记。后续 `updateScriptWithLegacyClaim` 另立切片，无授权产品修改。

## Verification

- 源码／调用方／schema／public API：已直接检查，standalone exact Git来源通过。
- Lint／TypeCheck：A7e冻结包的完整两套types与full lint已PASS，见独立实施审查；本A7f报告为Markdown源码设计，没有新增程序，未重复运行包门。
- Tests：**A7f未运行**。没有actual-native实验、没有打开数据库或运行UI；所有副作用预期明确为待实验验证。
- 结论：**有限实验 GO；产品替换与原生保留登记 NO-GO，待证据后评审。**
