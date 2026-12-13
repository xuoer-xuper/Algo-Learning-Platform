# A7m 脚本资源 upsert 验收

基线 `a91bf5895ef1b52a6ffd1c4e95b40ba857d8ce81`（A7l squash）；runtime 仓库 blob `d3c3a224b5c03f978b40f02152a39f670b49fc34`。

**永久实现与三层测试通过；独立复核 GO 且意见全部落地；完整门与远端验收见下文逐项记录。**

合同为[规范](../../spec/project/drizzle-user-script-resource-upsert.md)。本切片不再单列设计与设计复核文档：合同即设计，独立复核在实现完成后对整片进行。

- [x] 共享夹具、helper、最小 wrapper、冻结 oracle、focused/native/caller。
- [x] 独立只读复核：GO（无 BLOCKER/HIGH），MEDIUM 2、LOW 3、NIT 4 已全部落地并以变异验证。
- [x] 完整 2types/lint/架构/安全/文档、all/UI/build。
- [ ] 正常 hooks/立即 push/特性 CI/受测 squash 树/精确集成 CI。

## 永久实现

仅迁移 `upsertUserScriptResource` 的三条语句。`userScript/resource-upsert.ts` 提供三个在既有句柄上急切准备的工厂：id-only 身份查询、UPDATE、INSERT。wrapper 保留校验顺序、`values` 数组、分支结构与通知行，只替换查找调用和两处语句位置。公共返回类型从 `string` 放宽为 `string | null`，如实反映已有 NULL 子 ID 时的返回（与 A7j 对 `setUserScriptValue` 的决定一致）；唯一调用方 `replaceUserScriptResources` 丢弃返回值。

- [focused](../../../algo-electron/tests/db/user-script-resource-upsert.test.ts) 35：经共享夹具与冻结 oracle 做新旧差分（结果、调用轨迹、事件、语句形状、绑定、run 结果与整库状态），覆盖插入 13 绑定/一次时钟/一次 UUID、原生默认值、更新 9 绑定、按 script/kind/key 的身份匹配、NULL 与空字符串子 ID、软删除父脚本的更新与插入两个分支、未修剪的 scriptId/key/sourceUrl 两个分支、六组两两无效字段的校验先后、各阶段失败（含 UPDATE 分支的注入失败与触发器 ABORT）、触发器 IGNORE/ABORT、UNIQUE 与外键、事务缓冲与回滚、`input.kind` 的读取时机；另有一条用例钉住三条 Drizzle 语句原文。
- [native](../../../algo-electron/tests/db/user-script-resource-upsert-native.test.ts) 7：共享原生夹具上对冻结模板库做新旧对照——两种资源的插入后更新、语句原文与调用顺序、NULL/空子 ID、软删除父脚本、UNIQUE/外键/INSERT 与 UPDATE 的触发器 ABORT/IGNORE、外层事务提交与回滚、关闭/重开/替换句柄；28 个句柄全部关闭。
- [caller](../../../algo-electron/tests/scripts/user-script-resource-upsert-callers.test.ts) 6：真实 `replaceUserScriptResources` 的字节与元数据入库、先删后插带来的新 ID 与时间、缺省字段的原生默认值、带空白的 scriptId/source URL 原样入库；公共 upsert 的原地更新分支（直接调用）与真实 `persistUserScriptInstall` 的创建→更新往返和提交后单次通知。

## 共享夹具（本切片新增）

- `tests/db/user-script-runtime-fixture.ts`：runtime repository 切片共用的 Vitest 差分夹具。同一场景在相同基线库上对冻结 oracle 与产品各运行一次，要求全部观察一致；语句同时记录归一化形状（新旧对照）与原文（路由断言）。
- `tests/db/user-script-runtime-native-fixture.ts`：runtime repository 切片共用的真实 Electron 夹具（不依赖 Vitest）。一次生成冻结模板库，固定时钟，记录 UUID 请求、通知、语句形状/原文与绑定，按表比较整库状态，结束时证明全部句柄已关闭。
- `tests/scripts/user-script-install-fixture.ts`：installer 调用方共用的真实库夹具（固定时钟、临时目录、导入决策、事件观察）。

行数对照：A7l 每切片 1789 行测试且无共享件；本切片 2195 行，其中三个夹具 738 行由后续切片直接复用。原生套件从内联夹具的 527 行降到 406 行，下一切片只需写场景与种子。

## 设计中确认的事实

- Drizzle 的 `buildUpdateSet` 与 INSERT 的列序按 **schema 的声明顺序**生成，与 `.set()`/`.values()` 对象里键的书写顺序无关。因此"交换 `.set()` 里两行"不是有效变异（实测全绿）；有效变异是只交换占位符名。本切片的 SET/INSERT 列序与原 SQL 一致，由两层路由用例的语句原文断言保证。
- 共享差分夹具不记录 `get`/`all` 的原生结果：Drizzle 的 select 经语句的 raw 模式读取，原生结果是数组，而原生 SQL 得到对象。查找结果通过 wrapper 的分支与返回值覆盖。
- 归一化会去掉引号与括号，所以原生夹具在做形状对照之外另行返回产品的语句原文；两层路由用例共用 oracle 模块里唯一的一份语句文本。

## 变异检查

在同一工作树上逐个临时破坏实现，分别运行三层，随后原样恢复并逐字节比对（两个生产文件的 SHA256 前后一致）。数字为该层失败用例数：

| 变异                                 | focused（35） | native（7） | caller（6） |
| ------------------------------------ | ------------- | ----------- | ----------- |
| 身份查询漏掉 kind 谓词               | 21            | 6           | 0           |
| UPDATE 两列绑定互换（交换占位符名）  | 8             | 5           | 0           |
| INSERT 再读一次时钟                  | 12            | 5           | 0           |
| 查找的 key 被 trim                   | 1             | 0           | 0           |
| UPDATE 绑定错误的 id                 | 9             | 5           | 1           |
| 身份查询按活跃父脚本过滤（复核 M1）  | 21            | 6           | 0           |
| sourceUrl 被 trim（复核 M2）         | 1             | 1           | 1           |
| scriptId/key 校验顺序互换（复核 L2） | 1             | 0           | 0           |
| UPDATE 失败被吞（复核 L1）           | 1             | 1           | 0           |

后四项是复核指出的缺口：修复前"按活跃父脚本过滤"与"sourceUrl 被 trim"三层全绿。caller 层对谓词与时序类变异不敏感（夹具里的资源 ID 都是 UUID 字符串、调用方丢弃返回值），这些由 focused 与 native 覆盖；校验顺序是纯 wrapper 逻辑，只在 focused 层由 oracle 差分覆盖。

## 独立复核（只读，整片）

结论 GO，无 BLOCKER/HIGH，产品移植无缺陷。逐项处理：

- M1 三层都没有软删除父脚本的场景，查找里加"活跃父"过滤能存活 → focused 增加更新与插入两个分支、native 增加一条；变异实测 focused 21 / native 6。
- M2 用例标题声称未修剪 sourceUrl，实际没有测到 → focused 两个分支都断言带空白的绑定与存库值，native 与 caller 各补一条；变异实测三层各 1。
- L1 UPDATE 分支从未注入失败 → focused 增加注入 run 失败与 `BEFORE UPDATE` 触发器 ABORT，native 增加 UPDATE 触发器 ABORT；变异实测 focused 1 / native 1。
- L2 四项校验的相对顺序未测 → focused 增加六组两两无效字段；变异实测 focused 1。
- L3 记录滞后 → implement.md 与本台账同步。
- NIT：`not.toEqual` 改为"任一 ID 复用即失败"；NULL 子 ID 行改为整行相等；installer 夹具的临时目录清理移入 `finally`（路径断言仍是删除前的闸门）。
- 复核之外追加：原生套件改用共享原生夹具，并新增记录 UUID 请求与通知时序、返回语句原文；语句原文在 oracle 模块只留一份。

## 首次失败记录

以下均为新增测试自身的准备或预期错误，保留诊断；产品代码未因此改动：

1. focused 首轮 22 项失败：绑定数组的嵌套层级写错；在场景内又包了一层 `attempt`；路由用例把种子语句记了进去。
2. native 首轮全部失败：模板种子的 INSERT 值个数不匹配；测试自身读行的语句混入了轨迹与绑定序号；回调未声明夹具新增的 `read` 参数。
3. caller 首轮 2 项失败：空表上首次替换的 DELETE 不产生通知；`replaceUserScriptResources` 总是先删后插，并不会走到原地更新分支，用例预期按真实语义改写，并补了一条直接调用公共函数的原地更新用例。
4. 复核修复阶段 native 2 项失败：软删除用例把行数预期写成 6（原地更新不新增行，应为 5）；带空白 URL 的存库断言放在更新之后读行（更新会写入不带空白的 URL），改为在插入后、更新前读行。
5. 共享原生夹具首轮类型检查 4 个错误：`controlled` 的返回值漏了语句原文；解构掉 `db/marks/events` 后剩余对象不再是完整场景。

## 完整门

在最终树上运行；非 `.trellis` 文件的指纹 `4f864c61a9c4ca93dd9bcfe4db6fdd9232871b7aaceb9eb4dff671b005f20832` 在门前后一致。

- `pnpm typecheck`、`typecheck:tests`、`lint`、`test:architecture`（22/22）、`test:security`、`test:docs` 通过。
- `pnpm test:all` 退出码 0：283 文件、5057 项，覆盖率 79 / 73.03 / 76.52 / 82.13，30 次 Electron 原生执行，UI 23 通过；本切片原生套件的 28 个句柄全部关闭。
- `pnpm build:check` 通过，打包主进程保持 better-sqlite3 外置。
- 运行时说明：本机 `pnpm run` 脚本内的 `node` 解析到系统 Node 26.13.0，而非 Volta 钉住的 22.23.2；原生模块在两者下均可加载，CI 使用 22.23.2。该差异属于本机环境，前序切片同样如此。
- 复核前的树另跑过一轮完整门（283 文件、5047 项、退出码 0）。复核修复与夹具抽取之后在最终树上重跑，以上数字以最终树为准。

## 远端验收

待完成：正常 hooks、立即 push、特性 CI、受测 squash 树、精确集成 CI。结果由下一切片的提交回填。
