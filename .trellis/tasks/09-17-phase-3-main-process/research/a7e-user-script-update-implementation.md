# A7e 用户脚本动态更新：核心永久实施

2026-12-06，Asia/Shanghai。**核心产品、独立oracle及100项focused已完成并冻结；真实native／caller、独立全范围复核和全局／远端验收由父代理继续。** 没有把本报告视为整个A7e完成。

## 来源与批准

前序A7d于PR57 squash `c86143db4d4ad6ec91834571beaf78de89adbd90`，精确主PR8 CI47527343796通过。A7e已有源码设计、独立设计复核、首次实际Electron85native／38seams／10controls／3DDL及237全关证据，并经独立最终成本评审 `a7e-user-script-update-feasibility-review.md` SHA256 `aafef303c850aac72c10e3e0635dfd4eb679f2903e0971d13c8ce16657cc4b71` 授予有界IMPLEMENTATION GO。父代理在维护者持续授权下固化 `project/drizzle-user-script-update.md` 并激活本轮。

受测隔离候选SHA `510e90e4cf960fdcac6813899229f19d594a8d0049829a82bbd088dcf7c323ce`，原生source／bundle／样本均保留，不重开旧库。本实施仅转移已审candidate helper/type与wrapper，调整必要import路径和依赖接入。

## 核心产品修改

- 新增 `electron/db/repositories/userScript/update.ts`，有限22列联合类型包括21可选字段和末尾updated_at；公开Drizzle单行CTE按原values顺序承载选中字段、clock和ID，SQL-wrapped bare placeholders保持原始参数／引用。只选中列加入SET，每项为CTE标量子查询，原bound equality与deleted NULL谓词保持。
- `mutations.ts`仅新增helper/type import、updateScript列容器类型、22个push literalkey和末尾info initializer替换。原21显式if、双getter／flag表达式、getDb/clock、no-op true、values顺序、两个changes访问和事件尾保持。toggle与所有其他函数／顶层语句不动。
- helper直接返回native RunResult，不做clock/event/connection lifecycle、validation、transaction、cache、返回值复制、Date encoder、raw UPDATE或private API。

父代理源码checker最后通过：完整旧Git wrapper和原SQL oracle精确、helper/type/wrapper与接受候选一致、其余顶层语句和既有imports不变。oracle模板缩进修复见保留诊断章节。

## 独立oracle与focused

新 `tests/db/user-script-update-oracle.ts` 独立保存完整旧update/toggle wrapper和oldUpdateUserScriptRow动态SQL helper；仅工厂依赖注入，未引用candidate predicate或field builder。复用既有合成fixture的frozen030插入／完整状态快照，不改旧测试。

新 `tests/db/user-script-update.test.ts` 为100项Node-hosted行为回归，actual Electron ABI由另一作者套件和父代理运行负责。每个差分case独立创建frozen030内存库，mock连接／时钟观察真实产品入口，分别运行旧wrapper和新入口，并比较表／schema／storage class／事件／trace。

覆盖：

- 21各字段、稀疏与全部字段、所有27列完整存储、selected-only UPDATE OF、原3..23个prepare/run参数及Object.is引用；同值更新也保持native changes和一次事件。
- 空／未知／全undefined仍getDb/clock且零SQL／事件；missing/null/undefined-ID、tombstone0/73执行原WHERE；空／Unicode／NUL／lone-surrogate原始ID。
- selected-null路径、21 getter精确顺序、检查／第二读取、第一undefined跳过第二读取、第二undefined保持nullable或NOTNULL错误、改变getter、不枚举unknown、继承／nonenumerable已知字段、三flags第二读truthiness。
- getDb／clock／首／中／末getter／prepare／run／event异常对象与后续阶段停止；原结果identity、undefined result错误、两次独立changes读取和中间event、getter抛错、不观察lastInsertRowid、toggle原委托。
- 独立NOTNULL／CHECK、BEFORE IGNORE/FAIL/ABORT、AFTER删除后仍native成功；callback rollback、caught inner rollback仅outer sites事件、真正callback完成后延迟FK COMMIT失败、部分autocommit保留、guarded listener与同步reentrant可见性、显式closed handle。
- 负对照分别证明全列SET误触UPDATE OF、selected undefined被丢弃、通过公开sql.param显式应用Date编码器不能接受原数值clock，以及getter缓存造成实际数据库name-1/name-2差别。原生both-success container存储对照由隔离证明与专门native套件负责，未伪称本Node-focused重复了该证明。

断言错误穿透操作capture，guarded listener仅收集观察再外断言；所有本worker创建的数据库均finally关闭，mock／订阅亦清理。

## 检查结果与首次诊断

证据目录 `algo-electron/tmp/a7e-user-script-update-2026-12-05/` 沿用父任务日期名；实际实施日期12-06。

| 检查 | 首次／最终结果 |
| --- | --- |
| 首轮focused | 100/100，5.95秒；日志core-focused-first |
| 完整生产类型 | exit0；core-production-types |
| 首次scoped lint（4自有文件） | exit0；core-scoped-lint |
| oracle模板空白修正后focused | 100/100，2.10秒；core-focused-template-fix |
| 相关旧回归 | 19文件399项，8.62秒；core-related-first |
| 首次完整测试类型 | exit2，仅新测试Dateencoder负对照的Placeholder不在Date字段typed许可；原诊断保留core-test-types-first |
| 修正后完整测试类型 | exit0；core-test-types-fixed |
| 最终focused | 100/100，2.00秒；core-focused-controls-fixed |
| 最终scoped lint | exit0；core-scoped-lint-fixed |
| 最终来源checker | PASS：exact oldGit/oracle、acceptedhelper/type/wrapper、其他语句／imports保持 |

19文件399包含既有identity/runtime migration+repository、A7a/b/c/d focused与caller、import／service／update／remote installer／列表runtime/import/update等相关回归。全部旧断言保持，createcaller本次保留新样本run-kraDsR。

首次父来源checker发现：工厂注入增加函数体缩进时，完整oracle的SQL模板literal也增加了每行2空格；首次focused100虽然通过，但未满足精确旧SQL字节合同。父保留 `oracle-before-template-indent-fix.ts.txt` 及 `early-provenance-diagnostic.json`，本worker仅恢复该template的原Git4行空白，helper oracle和其余代码不改。重跑focused100通过，严格checker随后通过。冻结隔离oracle保留历史版本，不回写已运行proof。此前独立来源报告针对工厂变换的模板归一不能替代此处精确Git门，永久oracle以父最终checker为准。

首次完整测试类型发现负对照直接把Placeholder放入updated_at不满足生产typed Date列要求；改用公开 `sql.param(17, userScripts.updated_at)` 显式请求同一编码器，既保持负对照目的又不强转、放宽schema或改产品。自查同时把简单getter示意改成真实write差异。最终类型、focused和scoped lint通过；三轮测试各自日志不覆盖。

所有四份自有源已预先格式化为LF。每次检查JSON记录源hash前后稳定；最后冻结文件为 `core-source-freeze.json`。

## 最终核心源码

| 路径（algo-electron/相对） | SHA256 |
| --- | --- |
| electron/db/repositories/userScript/update.ts | `f4c259c29f2271e06f8bee7c74efdbda5e9cf29052ff767cf7b177c24f822410` |
| electron/db/repositories/userScript/mutations.ts | `2c235a65233982d43c9486f3eb27f12ddbd7d7a1367e170a35307b608eb86246` |
| tests/db/user-script-update-oracle.ts | `3917c97ff1eb51fd857636cb7f10f2b9c9b39af5325688fe6dd51b4db4f8beea` |
| tests/db/user-script-update.test.ts | `64e14bffc83e0118bc6e89b8ef0b42a0a84894367f0d4f2622142d177bd7af93` |

## 后续门与边界

本worker未运行永久actual Electron、all/UI/build，也未执行Git、依赖安装／ABI rebuild、旧数据库／用户profile或窗口鼠标操作。新native和真实installer／registered IPC由另一作者负责，父拥有runner/exclusion/README/spec/task和串行实际native／全量／构建／Git。最终完整两套类型、full lint和独立全范围审查待所有源完成后统一验收。之后仍需正常hooks、立即push、featureCI、受测squash树和exact integrationCI；主PR8与阶段3不因此完成。
