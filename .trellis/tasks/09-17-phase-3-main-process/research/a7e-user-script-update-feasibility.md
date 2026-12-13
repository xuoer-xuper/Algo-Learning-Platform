# A7e 用户脚本动态更新：隔离可行性证明

2026-12-06，Asia/Shanghai。**首轮实际 Electron 隔离证明通过：85原生／38接缝／10负对照／3限定DDL，237连接全关、源码稳定；独立最终证据／成本评审和父代理永久激活待完成。** 本报告不将 A7d 的通过结果充作本切片证明。

## 基线与边界

A7d 已通过 PR57，work `8e7d0b13a884251c53c2fd73b0a7c2e9105642bc`，squash `c86143db4d4ad6ec91834571beaf78de89adbd90` 与受测树 `c0478a6c9ccd079fe0ec7b0001dfdde8f52e18b0` 相同；特性 CI47525537148、主 PR8 精确集成 CI47527343796 通过。当前为 `codex/drizzle-user-script-update`。阶段3仍 in_progress，主 PR8仍草稿／base dev。

本切片仅拟迁移普通 `updateScript` 动态 UPDATE，`toggleScript`保留原委托。隔离候选与全部实验输入位于 `algo-electron/tmp/a7e-user-script-update-feasibility/`。产品、旧测试、schema、migration、legacy claim、创建、调用方、依赖和 ABI 都未修改；不访问用户数据库、旧运行样本或原 D 工作区，不操作窗口／鼠标。

设计依据为 [源码草案](./a7e-user-script-update-design.md) 与 [独立设计复核](./a7e-user-script-update-design-review.md)。原草案已明确三条修正：实际 SAVE 必有 name/site_ids_json、TOGGLE必有enabled，空更新只是仓库层行为；冻结schema的唯一键不在普通patch中，因此UNIQUE错误只用明确trigger诱发；普通installer更新在无truthy source URL时仍写state并清空validators。当前隔离测试不自称实际registered IPC或installer验收。

## 精确候选与来源

父代理从 work8e7d0b1提供原 `mutations.ts` Git blob 9289字节，SHA256 `c19826a78d5dbb45c2e3416ec6b3c87087329e1839b4a1a5147dd3efe3f1b6fd`。独立 oracle 保留完整旧 update／toggle 函数，仅做工厂依赖注入、export visibility与缩进变化；原 SQL 动态拼接和 `run(...values)`保持。原函数片段、Git来源和SHA存在 `original-update-toggle.ts.txt`、`original-mutations.git.txt` 和 `oracle-provenance.json`。独立复核的精确来源检查保存在相邻 `tmp/a7e-user-script-update-review/source-provenance-first.json`。

候选保持21个显式if、第一读判断／第二读绑定、三个flag第二读truthiness、getDb→clock、空更新true、values最后now/id和独立两次changes读取。仅列容器改为有限联合键，push去掉SQL片段，末尾普通prepare/run替换为helper。新helper使用公共单行 `user_script_update_values` CTE，按原列容器顺序投影裸placeholder，最后追加ID。`Partial<Record<UserScriptUpdateColumn, SQL>>`只构造选中列的标量子查询SET；绑定值保留引用和出现顺序，不经过Date encoder。公共with/update/set/where/prepare/run直接返回原生结果，无额外生命周期、事务、clock/event、fallback、private API、强转、伪造schema或raw UPDATE逃逸。

原values数组仍为公开合同的string/number/null。内部绑定映射如实含undefined，保留第二getter在运行时变为undefined的情况，不改变公开UserScriptUpdateInput。

冻结的十份输入／配置／来源见 `worker-source-freeze.json`：

| 文件 | SHA256 |
| --- | --- |
| candidate.ts | `510e90e4cf960fdcac6813899229f19d594a8d0049829a82bbd088dcf7c323ce` |
| oracle.ts | `ed1571f0b46471aee94a72b32bbdb68a3a9404d6614d2c7cab54c178d6a95988` |
| type-contract.ts | `48fe8382fc76892e7fa2c89b2745b016c333226ef8b297d2d7e598431066f57d` |
| probe.mjs | `fd10c207e7025af878f6b7f1522ae16bf832655e0c8e01b09010542cb190ecda` |

## 已执行的静态门

首轮完整生产和测试严格程序均通过，包含原程序全部源及候选／oracle／类型合同，未用缩小配置绕过项目类型。首次typed lint仅报告隔离工厂依赖类型的6条unbound-method：依赖为无this函数，改为函数属性类型后，重新执行完整生产／测试严格程序及相同typed lint均exit0，源哈希前后稳定。最终日志为 `types-production-final.log`、`types-tests-final.log`、`lint-final.log`，对应JSON记录exitCode和六份源码hash。另实际执行完整 `pnpm lint` exit0，证据 `project-lint.log/json`。

JS probe不属于TypeScript严格程序；它经过 `node --check`、独立源码矩阵复核，语法日志 `syntax-check.log` exit0。预执行复核要求补齐同值更新与两个native array getter的首错sentinel、具体NOTNULL/CHECK路径，均在首次原生执行之前补完。十份源码随后冻结。

准备期format脚本首次因probe尚未创建而ENOENT，前三份TS已格式化，不涉及产品；首次诊断记录在 `preparation-diagnostics.json`。首次lint失败和后续通过分开保留。

## 有限原生矩阵与观察边界

首轮原生执行使用新建、路径受限、非链接的隔离目录和frozen030文件库。所有创建的handle先注册，再由最终finally逐个关库；关库前不执行可能抛错的日志或hash写入。正常case及时关闭，异常也由统一finally收尾。AssertionError不被操作错误捕获吞掉；真实guarded listener中的观察在callback外断言。每项记录摘要、检查点与最终evidence均另存，不覆盖初次样本。

- 全部21字段逐一更新，观察所有27列UPDATE OF审计，要求只触发所选字段和updated_at；全／稀疏／toggle三种形状捕获原始prepared SQL、确切3..23 native参数向量。完整27列及SQLite typeof快照、全部表状态同时比较；未选字段保持。
- 仓库空／unknown／全undefined仍getDb和clock、无prepare/run/event且true；非空missing、nullableID和tombstone0/73均实际执行语句而false。空ID、Unicode、NUL、lone surrogate保持原绑定；同值name与原updated_at也仍true／一次scripts通知，状态不变。
- nullable目标选null；description与code分别覆盖第二读undefined的可空成功／NOTNULL失败。raw clock0、fraction、bigint、Buffer、null/undefined，少量原生array/object/function/Date和多错误输入；两个不同array getter错误验证原始首错对象身份。容器诊断不扩大公开支持输入。
- NOT NULL、JSON／flag CHECK逐项具体错误码；BEFORE IGNORE/FAIL/ABORT、BEFORE/AFTER/both完整审计、AFTER修改／删除，trigger诱发UNIQUE且parent/四类children不被替换；query_only和实际readonly各覆盖命中及未命中。
- 受控接缝比较21 getter顺序、第二读取、nonenumerable/inherited/proxy known key、不枚举unknown、异常阶段／sentinel、prepare在getter后、exact raw result identity、changes两次读取与中间事件、flag truthiness和toggle委托。接缝不是Electron真实IPC证据。
- 实际native外层rollback、嵌套成功、inner失败但outer仅sites写入、callback完成后真正延迟FK COMMIT失败、部分autocommit保留、guarded/reentrant监听以及closed／替换／重新打开handle。事务通知使用现有dataEvents模块，不引入新事务抽象。
- 负对照拒绝schema-order直接SET（双方成功而container存储不同）、Date编码、全列SET、selected undefined丢弃、getter缓存、提前prepare、no-op false／跳过clock、changes缓存和结果复制。有限DDL仅覆盖移除选中／未选中icon列与新增default列，不能外推任意损坏schema等价。

首次打包esbuild对“新建spread对象与原result比较”的负对照提示equals-new-object：这是刻意的identity示意，不能据此声称描述符／getter次序已验证。候选helper的原生结果对象身份由每个controlled用例独立 `assert.equal(returned, identityResult)` 验证，无需改变正在执行的源码。

普通audit记录全部OLD/NEW字段，其中code为长度／存储类型而非完整文本；正常case完整快照另比较完整code。大payload只在计时区外逐字断言存储code及记录hash，不把整段源码反复序列化进证据。

## 计划与成本方法

EXPLAIN／QUERY PLAN有限采集单字段toggle、稀疏和全字段 × none/BEFORE/AFTER/both共12组，保留完整opcode和索引路径，并记录ephemeral／coroutine／Once计数。它只表示生成指令，不宣称每条都执行。

small分别测三种形状和四种trigger；4MiB、8MiB采用全字段更新和none/both。每项一次warmup、三次计时样本；构造部分三次warmup、15次采样。构造阶段真正prepare但拦截native run以排除写入，prepared run采用捕获SQL和原参数，完整服务包含新prepare及no-op通知。每次计时外重建原行／清空audit，计时后验证code。文件库为DELETE-journal／FULL／FK ON／default temp_store。此测量不代表生产WAL、installer事务、真实订阅者、峰值内存、无限大小或整应用吞吐。

## 首轮实际结果

父代理于12-06在600秒总上限内串行执行首轮实际Electron，样本 `run-r5SrSn`。probe耗时192758.48ms，父runner约193694ms、exit0。实际运行时Electron43.4.0／Node24.18.1／ABI148／SQLite3.53.4，完成85组native、38组controlled、10项negative controls、3项qualifiedDDL、12组plans和32项成本记录。237个连接全部关闭，无关库错误，remainingOpen0，十份proof源及父代理冻结的1237份产品源均不变；未重开旧样本。

最终 `run-r5SrSn/evidence.json` 为4,172,871字节，SHA256 `f34cb085500685e6b8fa94b481dd0e39170748e71283aee779657d1cd6a6e56f`；父执行bundle SHA256 `d9aa03f87f821daee5e62cea4d87c58041c9460e6886261a00986c55f1b0ab9b`。进度、完成摘要和分段checkpoint均保留。没有原生失败或重试，静态准备诊断保留如前。

schema-order负对照两边均原生执行成功，原vector把icon/code/updated存为 `icon-first`／`code-second`／17；错误直接SET把它们存为 `code-second`／`17.0`／`icon-first`，明确证明不能以普通keyed `.set`替代有序carrier。这里17.0为实际native TEXT affinity结果，不使用JS字符串化猜测。native双array getter确认为第一个sentinel对象，第二个getter未读；同值更新、selected第二undefined与真实COMMIT失败断言均通过。

所有12组计划都保持 `sqlite_autoindex_user_scripts_1 (id=?)` 索引目标查找，双方均无OpenEphemeral。各形状candidate重复标量子查询生成额外coroutine/Once路径：

| 形状 | none opcode旧／新 | both opcode旧／新 | candidate InitCoroutine／Once |
| --- | ---: | ---: | ---: |
| toggle | 50／94 | 369／413 | 6／3 |
| sparse四字段 | 61／150 | 377／466 | 12／6 |
| all二十一字段 | 122／466 | 421／765 | 46／23 |

BEFORE/AFTER也完整保存：all289/633与282/626，sparse245/334与221/310，toggle237/281与210/254。以上是发出的指令和路径，不是执行次数、内存峰值或未来SQLite计划保证。

构造的small中位数旧约0.0084–0.0629ms，新约0.1737–0.8868ms；完整all新构造约0.5820–0.8868ms。完整服务有限中位数（单位ms，三样本、no-op event）如下，不能因磁盘噪声某项较快便宣称没有回归：

| 输入／形状／trigger | old | candidate |
| --- | ---: | ---: |
| small toggle none | 8.0928 | 7.1931 |
| small toggle both | 7.7686 | 9.5729 |
| small sparse none | 7.5080 | 8.9318 |
| small sparse both | 9.1070 | 9.0239 |
| small all none | 8.0144 | 9.2399 |
| small all BEFORE | 7.8854 | 10.8373 |
| small all AFTER | 7.8120 | 9.8050 |
| small all both | 7.8707 | 9.7580 |
| 4MiB all none | 20.0897 | 21.4377 |
| 4MiB all both | 18.9827 | 20.5621 |
| 8MiB all none | 30.2312 | 33.3654 |
| 8MiB all both | 32.1507 | 31.3098 |

8MiB prepared-only none中位数旧30.3135／新35.2369ms；both旧31.3089／新31.0020ms。首次采样不是性能基准承诺，仍需父代理和独立复核明确接受构造与完整服务的披露成本。无新cap、缓存、查询替代或支持大小承诺。源码输入为合成4／8MiB emoji，写入完成后逐字校验及hash均通过。

## 永久实施前门

实际隔离证明与静态门已完成；尚待独立最终证据／成本评审和父代理明确激活。永久实现仍需新focused/native/actual installer／registered SAVE和TOGGLE、旧回归、完整types/lint/all/UI/build、普通hooks立即push、featureCI、受测合并树与精确集成CI。产品尚未激活。
