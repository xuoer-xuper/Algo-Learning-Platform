# A7g 事务式 legacy 认领与内容更新：隔离可行性设计

2026-12-07。A7f已通过PR59／work34ed6e2／特性CI47754378886／squashb845385／testedtreeaa89b130／精确PR8CI47756294340全部验收。父从精确合并提交创建codex/drizzle-transactional-legacy-update。**独立源码GO_WITH_REQUIREMENTS已采纳，仅激活隔离候选证明；候选实际原生与独立证据门通过前不改产品。** 本设计由12-06源码草案更新；[独立设计评审](./a7g-transactional-legacy-design-review.md)与下列四项澄清为必要执行合同。

## 两句普通UPDATE作为一个事务边界

`updateScriptWithLegacyClaim(id, namespace, data)` 是实际installer认领legacy的入口。它与standalone `claimLegacyScriptIdentity`不同：这里的第一句没有OR IGNORE，后面还有17个可选内容字段更新；整个现有事务是一个不能拆开的行为合同。建议下一批只迁移这两处查询构造，不改变函数、installer、事件、schema或错误政策。

独立认领的原生保留决定不能扩展到本函数，也不能将A7e普通update helper直接代入：字段集合、WHERE namespace、准备／时钟次序、严格changes===1、空patch与异常处理均不同。

## 原始边界

1. 原值 `namespace.startsWith('local:')` 在取库前运行，true直接false，方法调用的异常原样抛出。
2. `getDb()` 和 `db.transaction(callback)` 构造均在try外。它们的异常不能被新增catch变成false。构造完成后，try包住 `withDataChangeTransaction(() => transaction())`，成功返回true；实际调用、callback和COMMIT异常都被现有catch变成false。
3. callback先prepare claim，再在run参数中读取第一次nowMillis，绑定namespace／clock1／id。WHERE是id等值、namespace IS NULL和deleted_at IS NULL；只SET namespace及updated_at。
4. 读取一次 `claim.changes !== 1`；不等于数字1时抛出现有“identity no longer available”错误。此之前不读取data内容。不能将`!== 1`改为`> 0`或缓存为共用策略。
5. 依次逐字段非undefined检查和第二次读取17项：description、version、match_urls_json、include_rules_json、exclude_rules_json、exclude_match_rules_json、grant_json、connect_json、noframes、run_at、update_url、download_url、last_install_url、antifeature_json、icon_url、code、file_path。noframes使用第二读取的truthiness。保留继承／nonenumerable／变化getter、不枚举未知键及第二读取undefined。
6. 空内容抛出现有“no content changes”，回滚前一claim；不读clock2，不准备第二句，也不发事件。它不等同普通update的空patch true。
7. 非空内容先push updated_at，再取clock2，最后push id，然后prepare内容UPDATE，绑定选中值／clock2／id／namespace；最少4、最多20个原始参数。WHERE是id等值、deleted NULL和namespace等值（非IS NULL）。clock2异常发生在第二prepare前。
8. 再读取一次 `update.changes !== 1`，非数字1则抛出现有更新失败；成功才emit scripts。事务成功后返回true；没有额外读取result或查询存在性。

现有installer外层`runUserScriptTransaction`还包装资源及更新状态写入。两层事务／savepoint与通知scope必须保持，尤其内层成功、外层child或实际COMMIT失败仍应一起回滚；内部catch false后installer现有throw行为、new/reused destination和source保护规则保持。

## 待证明的公共API候选形状

第一句需要一个显式连接的prepare helper，在clock1读取之前调用public Drizzle `.prepare()`。单行CTE以namespace／updated_at／id顺序承载三个bare placeholders；SET读取前两项，WHERE读取id并保持namespaceNULL／deletedNULL。返回的run包装器只能把原始三个值交给已准备语句，不获得clock/event/connection/transaction职责。这仅是待编译形状。

第二句需要独立的selected-only内容helper，有限17字段加updated_at联合类型，单行CTE保存选中值／clock2／id／namespace。SET仅选中字段+updated_at，WHERE绑定原id和原namespace。如考虑复用A7e内部构造，须先证明确有稳定同一概念且不扩大普通update合同；当前建议保持明确专用helper，先证语义再决定是否值得抽象。

禁止raw UPDATE逃逸、private query/dialect API、schema重新排序、Date编码器、预查或插入代替、额外transaction/catch、getter缓存、双clock合并、all-column SET及返回存在性检查。保留native错误由原外层try/catch处理，不能让helper转换错误。

## 建议证据和验收

独立设计审核后先证明严格两套完整类型与真实候选SQL构造。保存完整旧wrapper和两句SQL来源，有限差分覆盖正常claim+content、真实canonical UNIQUE、已认领／missing／tombstone／NULL-ID、空内容rollback、17字段的selected-only目标及双getter、两clock和准备顺序、两次严格changes检查、真实callback／COMMIT／嵌套scope、只读及异常阶段。不能用A7e已有21字段证明替代本函数的特定事务轨迹。

完整27列及四类child快照、before/after触发器与返回/通知匹配。负对照优先区分错误的空内容成功、提前内容getter、合并clock、宽松changes谓词以及错误namespace过滤。测量仅限候选必要的有限构造与实际installer路径，不自动复刻A7e全部性能矩阵。

永久调用方回归通过真实installer的claimLegacy分支和已注册local/remote导入，覆盖设置保留、sourceURL选择、resources/state、内层false及外层失败回滚／文件清理／stage重试。既有identity与registerScriptsIpc中的legacy测试保持。最终仍需独立完整审查、all/UI/build、正常hooks/立即push、featureCI/受测树/精确integrationCI。

## 独立评审采纳的四项澄清

1. 公共UserScriptUpdateInput包含但本函数不读取name／site_ids_json／enabled／auto_update_enabled；仅这四项仍在claim后按空内容回滚。以throwing getter证明未读，不修改公共类型。
2. 第二句必须以原namespace等值过滤。AFTER-claim诊断trigger改namespace后，原函数内容changes0并整体回滚；删除namespace谓词的负对照须可被区分。
3. 顶层本函数callback成功后真实deferred-FK COMMIT失败返回false，与installer内层savepoint成功后外层真实COMMIT失败分开证明。用捕获观察后在guarded listener外断言，不能让sites-only外层事件掩盖脚本通知泄漏。
4. 除已注册local／remote导入，UserScriptUpdateService也是实际生产入口。永久计划保留真实installer legacy成功／失败与该入口回归；service的前后状态写入是既有独立操作，不误称整体都随installer回滚。

## 文件与验证边界

隔离阶段只写ignored tmp/a7g-transactional-legacy-feasibility/的候选／独立旧wrapper／probe／runner／类型与lint配置，以及本任务research报告。两个helper的建议形状和完整有限矩阵以独立评审为准；冻结候选、oracle、harness、完整bundle依赖及运行时。完整生产与测试strict程序必须实际包含新临时TS，typed lint明确检查tmp并保留实跑argv、首错、exit和源哈希。独立执行前复核通过后，由父串行actualnative；不读取用户库、不重开保留样本、不安装或重建ABI、不移动鼠标或窗口。

永久实施前须再独立评审实际证据，固化English project执行规范。预计产品边界仅electron/db/repositories/userScript/legacy-claim.ts和mutations.ts该函数最小替换；新增独立oracle／focused／native／真实caller回归，父登记runner、native精确排除、README与任务规范。旧测试断言、A7e helper、installer／IPC／service产品及schema／依赖保持。最多3活跃代理，无递归。

矩阵按17逐字段、稀疏／全选、有限异常／原始参数／因果负对照／顶层及嵌套真实事务分组，避免任意子集穷举。计划／成本只测少量single／full及small／一个代表大内容，包含实际WAL installer事务样本；不照搬A7e全部性能矩阵，不声称性能等价或峰值内存。缺少任一必要合同证据就不激活产品，仍按持续授权自主修正和推进。
