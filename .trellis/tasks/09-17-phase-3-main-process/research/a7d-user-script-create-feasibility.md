# A7d 用户脚本创建：隔离可行性证明

2026-12-05（Asia/Shanghai）。**精确候选的完整类型、原生差分、负对照和有界成本证明通过；本报告不自行授予产品实施 GO。** 主代理实际 Electron 执行得到96组原生、32组受控接缝、12组负对照及4组限定 DDL，最终退出0，239个连接全部关闭。尚需独立候选／证据／成本评审，以及永久实现后的真实调用方和完整验收门。

前序 A7c 已由主代理确认通过 PR56、squash `64a47e3860f223efeacf87f77ae5394d71934109` 与精确集成 CI `47503619461`；当前分支为 `codex/drizzle-user-script-create`。这部分为主代理提供的集成事实，本实施代理未自行查询 GitHub。源码 oracle 追溯到 A7b 基线 `2d04b2364ce8c0e541f8f5068a7d69128eaff1aa`，其 createScript 在 A7c 中未改动。

## 1. 精确候选与范围

依照[创建设计](./a7d-user-script-create-design.md)与[独立设计复核](./a7d-user-script-create-design-review.md)，候选只有显式连接的 eager factory、公共单行 CTE 和 typed INSERT SELECT。26个裸 placeholder 实参按原生顺序产生，外层按真实 schema 的27列顺序投影，`deleted_at` 为 SQL literal NULL。内部 payload 有25个不同键，捕获的同一 `now` 被绑定两次；没有 Date encoder、额外NULL绑定、私有 API、伪造表、raw INSERT 逃逸或 schema 重排。

创建 wrapper 保留原次序：getDb → UUID → clock → namespace → identity → auto-update → prepare → 原字段表达式 → run → 无条件 scripts 通知 → 返回捕获 UUID。namespace 第一次非undefined时仍读取第二次，第二次允许变为undefined；identity fallback 可以在prepare之前读name，显示name随后独立读取。`auto_update_enabled ?? (namespace?.startsWith('local:') !== true)`、JSON的nullish默认、路径/site IDs的falsey默认以及truthiness标志都未改写。

helper直接返回原生RunResult；wrapper完全忽略结果，不读取changes或rowid。原生IGNORE零行仍通知／返回UUID；AFTER trigger改行或删行也不改成重查ID。没有新增校验、JSON解析、输入限制、时钟、UUID、事件、缓存、事务、冲突策略或文件行为。

候选及probe全部位于忽略目录 `algo-electron/tmp/a7d-user-script-create-feasibility/`。本批未写永久产品、测试、spec、runner、依赖或实际tsconfig，未改原D工作区、用户数据库、版本和发布内容。本报告是唯一新发布的任务研究文档。

## 2. 来源、类型与检查

主代理 `tmp/a7d-user-script-create-2026-12-05/source-provenance.json` 记录：

| 证据 | 结果 |
| --- | --- |
| 基线 mutations Git blob | `09aa1257ef51a73d0945603ebd9af77726c1ec9f` |
| 基线文件 SHA256 | `a195d98809497998b50525c112c3f7aecdca906c953854d57d81fe19682ad207` |
| 基线／当前／独立完整oracle create body | AST核验一致，SQL cooked文字逐字一致 |
| raw helper／完整wrapper SQL | 与原SQL一致，包含原始空白；26绑定 |
| 候选wrapper | 原6条前缀、2条尾部及26求值表达式对应一致 |
| 生产临时严格配置 | 原484个root完整保留，加3个proof root成为487；options／解析后references一致 |
| 测试临时严格配置 | 原347个root完整保留，加3个proof root成为350；options／解析后references一致 |
| 两套完整TypeScript | 首轮和最终均exit0；使用pinned Node22.23.2 |
| scoped typed lint | 3份TS通过；临时配置复用项目生产规则，只将作用路径映射到proof文件 |
| probe语法 | `node --check`通过；原生实际执行由主代理负责 |

临时lint没有修改永久eslint配置或减少规则。两套完整类型检查覆盖候选／oracle／类型合同，但JavaScript诊断probe不是这两个TS程序的类型检查对象；probe依靠语法检查、独立源码复核和实际执行验证。普通CLI格式化会忽略tmp，随后使用同一Prettier配置的API格式化，SQL模板内容保持。

来源检查初始两次诊断均保留：LF基线与CRLF工作副本使AST printer输出不同，修正检查器在解析前规范换行并独立比较cooked SQL；嵌套临时配置的reference原始相对路径元数据不同，改为比较解析后path／prepend／circular，同时保持根集合与compiler options严格比较。两次均未修改候选、真实配置或产品。

## 3. 实际执行与证据位置

主代理串行、隐藏启动已安装Electron并设置 `ELECTRON_RUN_AS_NODE=1`，从包目录运行同proof目录内的ESM bundle，external为electron／electron-log／better-sqlite3。本实施代理没有运行实际native，也没有重新打开任何原生证据库。

| 项目 | 最终结果 |
| --- | --- |
| 新样本 | `tmp/a7d-user-script-create-feasibility/run-g9zpvo/` |
| 实际环境 | Electron43.4.0／Node24.18.1／ABI148／SQLite3.53.4，已安装better-sqlite3 13.0.3 |
| 整体运行 | 约187.5秒，600秒外层有界执行，退出0／无signal |
| 原生差分 | 96组通过，每组独立old／candidate观察 |
| 受控接缝 | 32组通过，与原生证据分列 |
| 负对照 | 12组产生目标差异，包含两个双方成功但存储不同的container证明 |
| 限定DDL | 4组已记录；本轮观察均一致 |
| 连接 | opened239，remainingOpen0，errors0 |
| 源稳定 | sourceBefore等于sourceAfter，parent sourceChanged为空；本次读证据时仍一致 |

完整最终数据为 `run-g9zpvo/evidence.json`（1,022,403字节），SHA256：
`bfe420070314a3ff4dafd7c6a3df0a648b0497d5e557dd9bd0cb20f09b995475`。
主代理wrapper日志／结果在 `tmp/a7d-user-script-create-2026-12-05/native-checkpointed.*`。

关键源与bundle哈希：

| 文件 | SHA256 |
| --- | --- |
| `candidate.ts` | `6ad8d594b364eabc88d6ebf55eb5c1797bf6a912e885b00fa9c69073ae55d5e9` |
| `oracle.ts` | `473b9f5ed9dbba4896025a3a0bafe8f106589c47974b87eaf906613fd8b1c035` |
| 最终 `probe.mjs` | `feada39f142222cbd41dcdeb84a9ebfe50216a4334d25ce11fe69789b2662c33` |
| `native-checkpointed.bundle.mjs` | `4d51c7ee21c32bfbb55635c08034601bf5bf69ff2b9f3e2731ad0f373fb37207` |

每个old／candidate使用新建run目录内各自初始化的frozen030合成库，先检查cwd、绝对路径与symlink包含关系。比较schema、全部表、存储类型、native counters、pragmas和事务状态；未把这些完整snapshot写入每个进度行。首次及最终原生库均保留，测试未访问历史或用户资料。

## 4. 已证明的行为

96组原生比较覆盖minimal/full输入、全部27字段、六种namespace与三种override组合、identity fallback与空identity、JSON／URL／路径默认值、flags和两个相同timestamp。helper逐项观察一个prepare、26个原始实参及引用身份，并确认直接返回native result、普通prototype、完整属性描述符和safe-integer结果。NULL／undefined／空白／引号／Unicode／NUL／lone surrogate ID，以及数字、Buffer、int64、fraction、无穷、NaN、array／object和多错误绑定保留原生结果或相同错误。

约束组包括NOT NULL、JSON-array CHECK、flag CHECK及组合错误优先级，PK／canonical／legacy重复保留父行和四类children，墓碑身份可以共存。BEFORE／AFTER审计比较NEW字段，代码审计记录字节长度及类型；IGNORE、FAIL、ABORT各自的原有audit／row／error／event结果保持。测试也覆盖AFTER修改／删除刚插入行及trigger自己执行REPLACE；后者只是诊断，不是产品新增冲突策略。

32组接缝把不适合用普通native对象表达的阶段和结果观察单独列出：getDb／UUID／clock／input getter／prepare／run／event抛出身份；namespace第二读undefined、第一读undefined仅读一次；identity name早读及display name晚读；startsWith的receiver、getter、call、非布尔返回与显式override bypass；late getter错误先于早字段的native绑定错误；event之后不再访问input。poisoned／undefined native-result替身证明service忽略结果，helper不观察或复制它；显式替身还证明helper不调用lifecycle／pragma／transaction。这些是受控接缝证据，不冒充实际driver对象。

事务与通知使用真实dataEvents及native transaction：成功嵌套只在提交后发一次；外层失败回滚；caught inner失败测试的外层没有成功scripts写入，topics为空，去重无法掩盖泄漏。真正deferred-FK COMMIT失败先在callback内捕获`id='script'`、`callbackFinished=true`、`inTransaction=true`和1行，再得到`SQLITE_CONSTRAINT_FOREIGNKEY`、行回滚和空topics。部分autocommit保留已成功的前一行；guarded／reentrant监听者内仅捕获观察，断言在外面执行。

query_only、真实readonly、关闭后的prepare／已准备statement、替换当前handle、重新打开本轮自己新建的库都得到相同结果。生命周期试验并不扩大生产连接所有权。

## 5. 负对照能发现的错误

两个关键container控制都实际成功写入，不能用普通绑定数量错误替代：

1. `namespace=[]`、`description=['desc','fill']` 保持总展开26绑定。错误地按schema顺序使用普通`.values()`后，两边changes均1，但例如description由`fill`变为`desc`，namespace由`Identity`变为`unparsed site ids`，enabled由1变为源码文本；完整多列差异保留。
2. `noframes=[0,'document-start']`、`updateUrl=[]`，把deleted_at改为插在update_url之前的额外NULL绑定。两边changes均1，但原deleted_at是NULL／update_url是`document-end`，错误写法变为deleted_at=`document-end`／update_url=NULL。这证明literalNULL及绑定位置不能任意变化，不声称任意末尾追加NULL都会产生相同反例。

其余10项分别暴露Date encoder、REPLACE破坏children、IGNORE时按changes门控通知、返回存储ID而非捕获JS ID、提前求值payload、缓存namespace、缓存name、把JSON的`??`换成`||`、把路径的`||`换成`??`及把startsWith精确true换成truthiness。返回ID控制使用相同原service和存储路径，仅返回方式不同：原捕获lone surrogate，重查返回替换字符。求值顺序的几个控制是明确的表达式／错误接缝，不是额外原生用例。

## 6. Schema限定与执行计划

支持范围仍为frozen030；没有因为四个损坏DDL诊断一致而宣称任意schema都等价。

| 诊断 | 实测 |
| --- | --- |
| deleted_at默认值改成73 | 两边仍显式写NULL，全部观察一致；不能继承site／notes的“旧省略／新NULL”例外 |
| 增加带默认值的额外列 | 两边保留该默认，观察一致 |
| 删除icon_url列 | 两边`SQLITE_ERROR`；记录中的完整message也相同。此组原断言只要求双方失败及同code，未把一般错误文字等价扩展到任意损坏DDL |
| 全字段view与INSTEAD OF trigger | 两边changes0／rowid0、audit等观察一致 |

EXPLAIN和EQP均完整保留，不能把EQP没有MATERIALIZE标签理解为无临时存储：

| Trigger | 旧opcode数 | 候选opcode数 | 旧／候选OpenEphemeral | 候选InitCoroutine | 旧／候选FK指令 |
| --- | ---: | ---: | --- | ---: | --- |
| 无 | 142 | 207 | 0／0 | 3 | 0／8 |
| BEFORE | 243 | 315 | 0／1 | 3 | 8／8 |
| AFTER | 240 | 312 | 0／1 | 3 | 8／8 |
| both | 314 | 386 | 0／1 | 3 | 8／8 |

候选trigger路径的`OpenEphemeral`在地址64，P2=27，确实增加27列临时记录。无trigger时也增加coroutine和四类children索引的FK搜索；这是执行计划／构造成本差异，不能声称仅SQL文本不同或性能相同。应用frozen030本身没有这些INSERT trigger，本轮触发器用于保留原生诊断行为和展示潜在成本。

## 7. 有界成本测量

测量使用新建文件库、foreign_keys=1、journal_mode=delete、synchronous=2、temp_store=0。选无trigger及候选spool／opcode最多的both路径；每组复用同一handle和固定payload，计时前在计时外DELETE父行／audit。构造5次warmup＋40次样本；prepared.run和完整service各2次warmup＋7次样本，记录原始samples/min/median/max。

“完整service”包含新prepare、原字段求值及run，注入的通知callback是no-op，**不包含实际订阅者成本**；prepared.run排除新prepare。两套计时分别采样，因此不应从单组差值推导准确构成。以下为一次Windows本地运行的中位数，单位ms，不是跨设备吞吐基准。

| 源码／trigger | 旧构造 | 候选构造 | 旧prepared.run | 候选prepared.run | 旧完整调用 | 候选完整调用 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 15B／无 | 0.0234 | 0.4642 | 7.7058 | 9.2266 | 8.8690 | 9.9722 |
| 15B／both | 0.0529 | 0.4476 | 9.7597 | 9.0554 | 9.0568 | 9.5500 |
| 4MiB／无 | 0.0264 | 0.5038 | 20.6470 | 20.9519 | 22.5628 | 22.2980 |
| 4MiB／both | 0.0528 | 0.2880 | 22.3971 | 24.4454 | 20.3103 | 24.3464 |
| 8MiB／无 | 0.0264 | 0.3126 | 34.0493 | 33.3583 | 33.3494 | 34.9858 |
| 8MiB／both | 0.0404 | 0.2976 | 35.3999 | 41.0255 | 34.7593 | 40.1146 |

4MiB输入为4,194,304 UTF8 bytes／2,097,152 UTF16单元；8MiB为8,388,608 bytes／4,194,304单元，均为emoji源码。三种大小另有完整raw差分及代码SHA256相同断言，不只测计时。

构造中位数由约0.023–0.053ms增加至0.288–0.504ms。8MiB both完整调用约增加5.36ms；4MiB both约增加4.04ms，其余组波动较小。这些观测须由主代理和独立评审判断是否接受，报告不代替该决定。没有测peak memory、无限大小、并发吞吐或真实installer端到端延迟；没有新增cache或应用大小限制。远程默认4MiB可配置，本地文件读取并无统一4MiB上限。

## 8. 首轮超时、补丁与保留证据

第一次实际运行的外层180秒上限触发ETIMEDOUT／SIGTERM，日志因当时只在finally输出而为空，无最终`evidence.json`；不能把文件存在或序号前进计为任何通过。首轮bundle、source freeze、空日志、result及新样本`run-b7kKsU`完整保留，此后没有打开首轮数据库。

仅目录元数据显示127–130成本文件约4.68MB，131-old仍为基线483,328字节，131-candidate为417,792字节并带零字节journal。`pair()`先初始化两份库再执行helper，因此最多支持“下一8MiB组的配对库初始化阶段耗尽整体时限”的定位，不能证明已经开始8MiB INSERT／比较，也不能据此宣布候选慢。首轮确切耗时分布未采集。

只增加了有界case／fixture／plan／payload／cost进度、完成摘要hash和不可覆盖的组／成本检查点，全部在原计时区域外；中间status仍RUNNING且注明`PARTIAL_ONLY_NOT_FINAL_PASS`。SQL、pragmas、矩阵、断言、样本大小和warmup／采样次数不变。独立复核指出新增finally开头的日志可能抛错阻断关库，已删除该唯一marker，最终finally与原版逐字一致。主代理随后用新的run和600秒有界执行得到本报告的187.5秒PASS。

首轮probe为`3131dc39b45bccb37f1802a8aad764907b3438a092f93c3c52f40b1ae667187b`，保存在`probe-before-checkpoints.mjs`；最终probe见上方哈希。诊断及精确增量在`first-timeout-diagnostic.json`、`checkpoint-amendment.diff`；独立执行前与补丁复核在主代理证据目录`pre-execution-review.md`。读取结果时一次打印lone-surrogate到UTF8终端产生分析脚本编码诊断，改用ASCII转义读取后完成；未修改原生JSON或执行结果。

## 9. 后续门与结论边界

当前证据支持精确eager CTE候选在已测frozen030条件下继续独立评审，没有观察到支持schema内的结果差异。公开输入合同、读取可空策略、child写入、迁移／恢复和文件策略保持。原生IGNORE／返回UUID／无条件通知是既有行为，不能顺带修复；后续需在规范中准确记录该窄例外。

独立候选／实际证据／成本评审通过并由主代理决定生产GO后，才转入永久helper与一个prepare/run表达式替换。永久回归仍需真实installer和registeredIPC：canonical／copy metadata与独立UUID、resources／remote state、update routing、create前文件collision、新建与复用文件在parent／child／真正COMMIT失败后的清理、IGNORE无child可成功与有child触发FK失败两条旧路径、stage消费及refresh顺序。临时证明没有复制installer冒充真实调用验收，也未证明真实sender／dialog／network。

最终仍需完整独立复核、两套类型／lint／相关旧回归、父代理串行native／all／UI／build、正常hooks／push、特性CI、受测合并树与精确集成CI。本报告不声明阶段3完成、不发版、不提前登记产品验收。
