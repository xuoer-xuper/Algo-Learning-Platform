# A7f 用户脚本独立 legacy 认领：源码研究草案

2026-12-06。父代理在A7e永久测试编写期间进行源码研究。**仅建议下一切片的决策边界，尚无独立评审、实验或产品GO。** A7e尚未通过永久全量与精确集成门，不能提前修改其余产品。

## 建议先决策一条 UPDATE OR IGNORE

A7e之后，建议先单独处理 `claimLegacyScriptIdentity` 的原生保留决定。它与 `updateScriptWithLegacyClaim` 中的事务普通claim/content两句SQL不同；不能把普通UPDATE的CTE证明推广成IGNORE冲突策略等价。若保留原生，这条语句应成为明确已审定例外，再继续事务认领与内容更新的独立设计。

现有独立函数没有生产调用方，仍由repository facade导出，identity repository测试直接调用。生产本地／远程导入及自动更新使用installer的 `updateScriptWithLegacyClaim` 路径。当前没有删API、合并两个函数或新增caller的需求。

源码锚点：`electron/db/repositories/userScript/mutations.ts`、`userScriptRepository.ts`、`src/main/db/schema.ts`、frozen `drizzle/0000_baseline.sql`，以及 `tests/db/userScriptIdentityRepository.test.ts`。当前基线c86143d，A7e只改普通update；该函数保持原文。

## 独立认领原合同

```ts
claimLegacyScriptIdentity(id: string, namespace: string): boolean
```

1. 首先执行 `namespace.startsWith('local:')`，真值时返回false，不取库、时钟或通知。原始JS方法调用／异常行为保持，不能先做normalize或读取DB。
2. getDb后prepare原UPDATE OR IGNORE。prepare发生在调用nowMillis之前，后者位于run的中间参数。
3. 三个原始绑定按 namespace／nowMillis()／id 顺序传入。只SET namespace与updated_at；WHERE `id = ? AND namespace IS NULL AND deleted_at IS NULL`。
4. `if (info.changes > 0)`决定scripts通知；随后独立读取 `info.changes > 0`返回。无预查、catch、补偿、transaction或rowid读取。
5. id绑定为null不变成IS NULL；空串／空namespace及case-sensitive身份保持。不存在、墓碑、已认领、canonical冲突按原native结果处理。

frozen030部分唯一索引分别约束活动非null namespace+identity_name，以及活动null namespace的identity_name。普通合法认领可以遇到现有canonical身份冲突；`UPDATE OR IGNORE`对此保持旧行、返回零changes、无通知。这个冲突属于真实业务边界，与A7e普通patch不能改unique字段不同。

## 当前公共接口观察

已安装Drizzle0.45.4的 `sqlite-core/query-builders/update.d.ts` 中SQLiteUpdateConfig没有conflict action；builder公开set／where／returning／with等，未见 `orIgnore` 或UPDATE conflict配置。`sqlite-core/dialect.js` 的buildUpdateQuery固定发出 `update <table> set ...`。

这支持提出原生保留建议，但源码读取本身不算实际等价或差分证明。不得调用private config、改依赖、重写schema，或将原UPDATE改为INSERT onConflictDoNothing／REPLACE。INSERT／DELETE再插入会改变触发器、外键、列遗漏和行身份；它们不是当前任务的可接受替代方案。

把普通UPDATE包在catch中并将UNIQUE错误转false也缺少依据：IGNORE是语句的冲突策略，可能影响trigger内部约束和部分效果；catch不能恢复原语句行为。通过NOT EXISTS提前过滤canonical冲突又会改变目标行的trigger观察和原参数出现次数。不得只靠普通成功/重复身份两例认定可替代。

已有site seed原生例外记录可提供审查方式，但不自动授权此函数保留。该条仍应有独立边界和有界证据，由主流程在持续授权内评审后记录。

## 建议有界验证与后续门

在独立源码评审后，用现有实际Electron运行时及新建隔离frozen030库，冻结完整原函数和SQL，比较原生策略与一个明确标记的普通UPDATE控制：

- 正常legacy认领到非空及空namespace、local前缀早退、missing／tombstone／已认领；完整27列、native结果、时钟/prepare/两次changes/通知顺序。
- 同identity的canonical冲突，隔离UNIQUE路径，证明IGNORE零变化和普通UPDATE抛错；保留父行及四类child状态。
- 少量明确标注的trigger诊断：trigger内部NOTNULL/CHECK约束、后续marker与FAIL/ABORT/IGNORE，以具体效果证明catch或预过滤的局限。不要交叉穷举所有错误/trigger。
- 原始3绑定顺序与0/fraction时钟、null/empty ID等有限诊断；控制仅改变冲突关键字时参数保持原顺序，不把一个未编译候选称为完整Drizzle实现。
- Caller-owned真实COMMIT与嵌套通知、query_only/readonly及关闭连接仅按必要边界覆盖。独立函数本身不获得新事务。

如果公共API确实无法保留合同，独立审阅证据并记录“保留原生UPDATE OR IGNORE”是可行的收口结果，产品不必改动。不要为证明已知语义差别构造完整替代服务或大规模性能跑分；语义门先于成本。记录清楚实验和真实调用方边界、首次诊断、源hash、连接清理。

A7e精确集成通过后才执行下一切片的正式决策／记录与正常hooks、立即push、特性CI、受测树和精确集成CI。事务 `updateScriptWithLegacyClaim` 的普通claim和17字段更新另行研究；它的两个clock、prepare先后、claim.changes严格等于1、空内容throw及外层catch false不能被普通update助手的合同替代。

本报告未编译或执行任何新候选，未调用数据库、未修改产品或规范。建议仍待独立评审，不是原生保留结论。
