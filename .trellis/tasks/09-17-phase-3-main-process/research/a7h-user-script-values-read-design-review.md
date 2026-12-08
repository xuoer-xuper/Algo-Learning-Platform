# A7h 用户脚本值读取：独立设计复核

2026-12-07，Asia/Shanghai。**DESIGN_GO：支持按草案直接实施两条 SELECT，并以有限永久测试验收。** 无需另建大型隔离可行性工程；本结论不代替候选代码、实际原生或最终集成验收。父代理仍须先完成 A7g 的精确合并提交 CI，再激活 A7h。

复核范围为 `userScriptRuntimeRepository.ts` 的 `getUserScriptValue`、`listUserScriptValues`、`normalizeValue` 及类型；冻结六列 DDL/schema、现有 Drizzle client/detail 查询模式、安装版本的 prepared SELECT/结果映射实现，以及全部产品与测试引用。未修改产品、测试、草案或规格。

## Findings (fixed)

无。未发现需要修正的源码设计问题；本次仅新增此报告和 ignored 来源审计。

## Findings (not fixed)

无阻断性设计发现。setter 的既有 nullable-ID 类型债已由草案明确排除，保留到写入切片；本次不改变它的执行行为。

### 设计依据

| 边界 | 独立核对结果 |
| --- | --- |
| get | 当前源码为一次 getDb/prepare/get，原始参数顺序为 scriptId、key；无 LIMIT、父表连接、active 检查或输入校验。无行后直接返回 null。 |
| list | 一次 getDb/prepare/all，唯一绑定为 scriptId；按 value_key ASC 返回后依次映射。冻结的非空 script_id/value_key 联合唯一约束使额外 ID 排序没有必要。 |
| 六列与空值 | schema 与 baseline DDL 顺序均为 id、script_id、value_key、value_json、created_at、updated_at。id 是没有 NOT NULL 的 TEXT 主键，不能由外键/键等值推导为非空。其余五列声明 NOT NULL。 |
| 时间 | 两列 schema 为 timestamp_ms；直接投影 schema 列会解码为 Date。沿用已落地的完整投影加 raw SQL 时间标量即可保留原数值；无需改变 schema。 |
| mapper | 原函数先去掉 value_json，再展开其余五列，最后追加 JSON.parse 的 value。保持函数体即可保留六个输出键的顺序、JSON 结果和异常；不得提前解析、吞错或返回默认值。 |
| 同一连接 | createDrizzleClient 只包装传入的连接。安装版本的公开 prepare/get/all 路径可保持一次 native prepare 和原始绑定顺序，raw SQL 标量采用原始解码。无需缓存、预查、附加事务或新连接。 |
| 行范围 | 两条查询均不检查父记录是否删除，也不检查子记录 ID；保留已有 NULL/空 ID 和墓碑父行下的值。 |

`getUserScriptValue` 的命名引用仅在既有 repository、notification 和实际 Electron repository 测试内。`listUserScriptValues` 唯一产品消费者是 `UserScriptRuntime.refresh`；其 `listValues` 依赖类型直接取原函数类型，只把 `value_key`/`value` 转为 Map。运行时 snapshot/protocol 传递键值对，不暴露子记录 ID。已搜索产品、测试及 scripts 中的命名引用和整个 runtime repository 的导入，没有发现必须保持 string-only 子 ID 的消费者。

因此可将私有 row 改为 schema-derived raw row alias，并保持 `UserScriptValue` 原导出名、让 id 如实成为 string|null。现有 string-ID 测试对象仍符合结构类型；无需 overload、过滤或非空断言。此判断仍由实施后的两套完整类型程序验证。

`refresh` 在单个 script 的值读取/解析失败时记录 `userscript.runtime-values-load-failed`，为该 script 写入空 Map，并继续其资源及其他 script。进入 refresh 时递增 generation，finally 通知监听者。草案保留这些实际路径，不需要修改运行时产品。

### 有限验证边界

草案已有的独立原始 SQL/mapper oracle、完整 raw/mapped 行、两参数/单参数、可空身份、原始时间、JSON/异常顺序、只读/事务可见/连接生命周期及真实 runtime 接线，足以针对本次成熟 SELECT 组合建立永久证据。正常 schema 的 JSON CHECK 保持；malformed JSON 的诊断 seam/fixture 必须明确标注。诊断 TEXT/BLOB/bigint 不能转为新的公共输入或类型承诺。

少量错误实现对照只需证明对应断言确实能拒绝 Date 解码、丢空 ID、增加父过滤、吞掉解析错误或丢失顺序。对排序反例应先确认所用样本能产生差异，避免仅凭 SQL 文本删除 ORDER BY 就声称已证明因果。无需复制事务写入的 trigger/COMMIT 矩阵，也无需增加独立性能工程。

父 draft spec 已明确限定冻结六列 schema：原 SELECT * 与 rest/spread 会携带外部增加的列，显式投影不会。不能修改 oracle 丢弃这些列或宣称任意改造 DDL 全等。这个限定应原样进入正式规格。

## Verification

- 源码与设计复核：通过；未执行 A7h 候选查询，也未声称原生等价已经验收。
- Context：按 fallback 读取 check.jsonl 的 181 条上下文及 prd/design/implement，共 184 个唯一文件；重点核对 project/backend/shared 规则。
- Lint / TypeCheck：本次为无实现的设计评审，不适用；未重复运行当前 A7g 的完整门。A7h 实施后须执行两套完整类型检查和项目 lint。
- Tests：未运行；此次授权明确排除 native/UI/全量测试。永久 focused/native/runtime caller、相关旧回归及父串行 all/UI/build、正常 hooks/feature CI/合并树/精确 integration CI 均保留为后续门。
- 未运行 Git、检查远端、打开数据库、触碰原 D 工作区、安装或重建依赖。

来源审计保存在 `algo-electron/tmp/a7g-transactional-legacy-2026-12-07/a7h-design-review-context.json` 与 `a7h-design-review-sources.json`。以当前 runtime repository 内容归一 LF 后重算 Git blob 格式 SHA1，得到草案记录的 `a2d6165da738c057516b3bd5b1c0999a07266504`；该核对未调用 Git。

已审设计 SHA256：`843b692aa5d5cd532a6a031cd2b2ae7f0936a6c56d4c82c57337404b75d4dbbf`。
已审 draft spec SHA256：`e696e5985c5289cf19e3ffd66a311eb87d682575d3a2b9d3af19d71fc0df1883`。
