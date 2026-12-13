# A7h 候选：用户脚本 GM 值读取

2026-12-07，父代理在 A7g 实施期间准备的后续源码设计。**尚未独立评审或激活；仅在 A7g 精确集成验收后推进产品。** 本文依据 A7 总清单和当前源码，未执行 A7h 原生验证。

基线为 b845385；`userScriptRuntimeRepository.ts` Git blob 为 `a2d6165da738c057516b3bd5b1c0999a07266504`，A7g 不修改该文件。候选下一步只迁移 `getUserScriptValue`、`listUserScriptValues` 的两条 SELECT 及必要的真实 nullable read 类型，保持 set/delete、资源、权限、更新状态和运行时产品行为。

## 最小语义边界

- get：一次 getDb、prepare、get(scriptId,key)，两个原始绑定。WHERE 只按 script_id 与 value_key 等值；无 LIMIT、parent join、active 检查或输入验证。无行返回 null，有行随后执行原 mapper。
- list：一次 getDb、prepare、all(scriptId)，一个原始绑定，`ORDER BY value_key ASC`，随后原 `rows.map(normalizeValue)`。不增 ID tie-break、筛选或去重。冻结 schema 的 script_id/value_key 非 NULL 联合唯一约束已排除同一 script 的合法相同 key。
- 原 mapper 解构去掉 value_json，展开剩余字段并最后追加 `value: JSON.parse(valueJson)`。保留六个输出字段的顺序、原始时间标量、JSON.parse 类型/错误及 list 中先遇到的解析异常；不能 catch 成空数组或把解析推入 SQL。
- 不加 clock、通知、事务、缓存、预查、输入规范化或第二个连接。墓碑父行的值仍能读，NULL/空 child ID 仍能返回。读取不以 child ID 为输入，不能从 script_id/key 条件推出 child ID 非 NULL。

## 类型与公共 API 候选

冻结 `user_script_values` 物理列顺序为 id/script_id/value_key/value_json/created_at/updated_at；table-level text PK 的 id 可 NULL，其他五列 NOT NULL。schema 位于 `src/main/db/schema.ts:723`，冻结 SQL 在 `drizzle/0000_baseline.sql:404`。

建议新增显式 native-handle helper `electron/db/repositories/userScript/value-reads.ts`。从 `typeof userScriptValues.$inferSelect` 推导 row，覆盖两个 timestamp_ms 输出为现有 raw number 边界；公开完整六列投影中对两个时间列使用 raw sql scalar，保持其余字段为原 schema 列。通过现有 `createDrizzleClient(db)`、public select/from/where/prepare/get/all，bare placeholders 保留参数和原生错误。

原 `UserScriptValueRow` 只服务此 mapper，可改为 schema-derived row alias；`UserScriptValue` 保留既有导出名、以该 row 去除 value_json 并追加 unknown value，从而诚实声明 id:string|null。不新增与事实冲突的 id:string overload、不用 assertion cast。get/list 的公开函数名和参数不变，mapper 函数体保持。setUserScriptValue 的 existing-id SELECT、可能返回 NULL 的旧类型债留到它自己的写入切片，不能借此修改执行行为。

源码搜索显示：get 的消费者是既有测试；list 的唯一产品消费者是 `UserScriptRuntime.refresh`，仅使用 value_key/value 生成 Map，从不使用 child ID。`UserScriptRuntimeDependencies.listValues` 采用 typeof 原函数，预计自然接收真实 read 类型。运行时 snapshot/protocol/IPC 不暴露 child ID，产品无需新增过滤或策略。

## 有限永久证据

沿用 A7a 的成熟读取构造，无需默认再建大型隔离可行性工程。独立设计复核后以永久 oracle/focused/native 证明：

1. 冻结完整旧 get/list/mapper，独立于生产 schema/helper；完整 raw6 与 mapped6/key order 对照。正常 JSON 对象/数组/字符串/数字/null/布尔、Unicode/SQL-looking key、缺失/多 script、NULL/空 own ID、墓碑父行及精确排序。
2. 两个 raw 时间列的零、负数、小数、超 Date 范围及有标注的 TEXT/BLOB/bigint 诊断；不把诊断存储扩大为支持的公共输入。JSON CHECK 正常保留；malformed JSON 异常顺序使用明确标注的诊断 CHECK 开关/受控 seam。
3. 精确 2/1 原始绑定、getDb/prepare/执行/mapper 阶段顺序、同一错误对象、无时钟/写入/通知；readonly/query_only、当前事务可见、关闭/重开连接。少量因果反例识别 Date 解码、丢 NULL ID、额外 parent-active 条件、提前解析/吞错与丢排序，不复制写入 COMMIT/trigger 矩阵。
4. 真实 `UserScriptRuntime.refresh` 通过实际 list repository 接线：NULL-ID 子记录仍产生值，某个 script 的解析错误保持其既有 logger+空 Map 分支，合法其他 script 正常，generation 规则不变。subscriber assertions 仍在受保护监听函数外。
5. 两套完整类型/lint、相关旧 identity/runtime/notification 测试、独立完整评审、父串行实际 native/all/UI/build、正常提交立即推送、feature/精确 integration CI。

预计产品边界为新增 `value-reads.ts` 与 runtime repository 的两查询 initializer/type alias；原 mapper body 和其他函数执行体保持。新增独立 oracle/focused/native/runtime caller 测试及精确 runner、README/规范由后续计划登记。若真实类型程序发现消费者闭包超出上述判断，先修订设计并复核，不能隐式强制转换。

不搬目录、不改 schema/历史迁移、既有断言、依赖/版本或公共 action ID；原 D 工作区与用户数据保持。具体永久文件与实现分工由 A7g 合并后的激活步骤确定。
