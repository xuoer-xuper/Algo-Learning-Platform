# A7i GM 值删除：独立设计复核

2026-12-08，Asia/Shanghai。**DESIGN_GO：可按草案直接实施最小 DELETE
helper 与永久测试。** 未发现阻断性的查询、结果、调用顺序或范围问题。
该结论仅为源码设计 GO；父代理须先完成 A7h 受测合并树及精确集成 CI，
固化删除规范后才激活 A7i。无需另建大型可行性或成本工程。

## Findings (fixed)

无。只新增本报告及 ignored 来源审计；未改草案、规范、产品或测试。

## Findings (not fixed)

无阻断发现。以下为草案既有合同的执行精度说明，不要求改变产品或扩大范围：

- “通知先于 runtime Map 删除”指没有外层 dataEvents 事务作用域的直接调用。
  原仓库先调用 emitDataChanged，再返回 runtime 删除缓存；若已有通知作用域，
  emit 只缓冲，监听者在外层实际提交后接收。永久测试须区分这两种观察时点，
  不能把直接调用的时序推广到事务内，也不能为了测试改通知实现。
- 受支持前提为当前生命周期拥有的真实连接、冻结 schema 与已安装依赖。
  诊断 null/undefined/绑定容器不扩大字符串 API；损坏 DDL 的引用限定错误
  文本也不属于任意 schema 等价承诺。

## 独立源码依据

| 边界 | 核对结论 |
| --- | --- |
| 原删除函数 | getDb、prepare、run(scriptId,key)、第一次 changes > 0、条件 scripts 通知、第二次 changes > 0，顺序与草案一致。A7h 未改变此函数。 |
| 公共 DELETE | 已安装 Drizzle 0.45.4 的 SQLiteDeleteBase.prepare 以无 returning 的 run 路径调用 prepareQuery；后者只对传入原生 handle 调用一次 prepare。 |
| 原始绑定 | eq 的 bindIfParam 排除 Placeholder 的列编码；and 按参数顺序连接条件，fillPlaceholders 按 SQL 参数顺序取原值。显式 `{ scriptId, key }` 的 undefined 属性仍存在，不会少传参数。 |
| 原生结果 | better-sqlite3/session.js 的 run 直接返回 stmt.run(...params)；声明亦为 RunResult。helper 原样返回可保留对象身份、属性描述符和受控 changes getter。 |
| 连接所有权 | createDrizzleClient 包装给定连接；真实连接不进入 driver 的 string/undefined 新建分支。无额外生命周期、pragma、事务或缓存需求。 |
| 行范围 | schema/baseline 的 script_id 与 value_key 非空且联合唯一；TEXT table-level 主键 id 可空。删除不使用 child id，也无父活动条件；NULL/空 id 和墓碑父下的匹配行仍须删除。 |
| 通知与事务 | dataEvents 保留同步通知、订阅者异常隔离及外层事务缓冲；runUserScriptTransaction 包住实际同步事务调用与 COMMIT。helper 不另造事务作用域。 |
| runtime | deleteValue 先 requireEnabledScript，再调用仓库，最后删 Map key；不读取 boolean。仓库 false 仍删缓存，仓库 throw 阻止缓存删除。 |
| bridge | 既有端口/generation 检查、命令解析、allowedScripts 和 GM_deleteValue/GM.deleteValue 授权均在 runtime 调用之前；none grant 仍拒绝。 |

已搜索 electron/src/tests 中的 deleteUserScriptValue 与 deleteValue 调用。
仓库删除的产品消费者为 UserScriptRuntime；bridge 经既有 runtime 方法调用。
原 repository round-trip、runtime 和 bridge 回归已有基本路径，新增测试需补上
真实仓库接线的 false/throw/通知观察，不修改其既有断言或协议。

两个 changes 读取必须保持独立。受控 `[1,0]` 和 `[0,1]` 可分别证明事件与
返回判断未合并；首个 getter/coercion 失败停止后续事件，第二个失败发生在
可能已经通知之后。真实原生结果与这些诊断 seam 分开陈述，不声称正常
SQLite 会返回这种可变 getter。

## 有限验收精度

草案的 focused/native/runtime 三组永久证据足以针对这条成熟 DELETE。
在既定范围内保留以下断言点：

1. oracle 从 A7h 已验收提交冻结完整旧函数及 SQL，不从新 helper 生成。
   两个 native 参数分别验证数量、顺序与原始引用；不能用“值相等”代替
   受控绑定对象身份。getDb/prepare/run/changes/通知异常仍须在原阶段传播。
2. readonly/query_only 同时覆盖命中和缺失，防止添加预查后跳过原本会报错
   的写入。NULL/空 child id、deleted_at=0 的父记录和相邻 script/key 要有
   明确样本；不能把唯一约束推导成 changes 常量。
3. 事务断言使用已有真实外层事务作用域。成功与回滚分别观察库和事件；
   如复用 nested 案例，避免同 topic 的成功外层写入掩盖失败内层泄漏。
   不要求复制此前父行级联、安装器或全套 COMMIT/trigger 成本矩阵。
4. runtime 使用实际 repository。直接成功调用的监听者捕获“DB 已删、缓存
   仍在”，回调外断言；持久行预先消失后仍清缓存，SQL 失败则保留缓存，
   未启用 script 在仓库调用前拒绝。观察 generation 不被删除操作递增。
5. 原桥接授权与输入约束保留既有回归。精确注册新测试/排除 native，并在
   最终独立复核后完成两套完整类型、全 lint、相关回归和父串行实际 native、
   all/UI/build、正常 hooks/push、feature CI、合并树及精确 integration CI。

## Verification

- Source/design：通过，未执行候选代码；不等于 implementation/native/CI 验收。
- Lint：本次只有设计报告，未运行；A7h 的并行完整门由其独立检查代理负责。
- TypeCheck：本次未运行；A7i 实现后仍需两套完整类型程序。
- Tests：未运行；没有打开数据库、启动 native/UI/full/build 或安装依赖。
- 没有运行 Git、修改原 D 工作区或变更其他代理文件。

fallback 已读 check.jsonl 全部条目及 prd/design/implement，共 191 个唯一上下文；
关键 23 个设计/产品/schema/依赖/既有测试来源另存 SHA256。
原 saved runtime 归一 LF 后按 Git blob 格式计算 SHA1 为
`a2d6165da738c057516b3bd5b1c0999a07266504`；当前 delete 函数逐字与之相同。
此核对未调用 Git。

已审草案 SHA256：
`e74fa9aae3ab6fa08a9774859975e0891c05a7661e39d02e7854071604f01a77`。
删除函数（归一 LF）SHA256：
`5cb7be4756f44597438b976ef131cff0fff3def304d316ef80fc857f59722203`。
证据：`algo-electron/tmp/a7h-user-script-values-2026-12-08/a7i-design-review-context.json`
和 `a7i-design-review-sources.json`。产品激活仍等待前述 A7h 精确集成门。

## Draft spec 核对

父代理后续提供的 ignored `a7i-spec-draft.md` 与本设计一致，明确包含直接
同步通知和外层缓冲的范围限定。七节签名、错误矩阵、用例与有限验收均覆盖
该 DELETE 的既有行为；**DRAFT_SPEC_GO**，仍未激活产品。新增文件分工与
readonly/query_only 的命中/缺失等精度按上述报告执行。

已审 draft spec SHA256：
`333367db9e4cdf9b55b3e1b79b495b0ba397a7948e6779438d6a6f7fa33ac126`。
该草案哈希和激活前置状态亦单列于 `a7i-design-review-draft-source.json`；
本次没有执行候选或重复 A7h 的检查门。
