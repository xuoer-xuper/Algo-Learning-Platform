# A7l 脚本资源删除验收

基线 `acdbdbef38bdf9ed4b6c28d3faa99f45fc622b09`（A7k squash）；runtime 仓库 blob `4eee61908eb87522e9e7eee7139b09eaa1c1d64f`。

**全门验收通过。**

合同为[规范](../../spec/project/drizzle-user-script-resource-delete.md)，依据[设计](./research/a7l-resource-delete-design.md)及[独立设计复核](./research/a7l-resource-delete-design-review.md)。

- [x] helper/wrapper/oracle/focused/native/caller。
- [x] 完整 2types/lint/架构/安全/文档、native/all/UI/build。
- [x] 独立全范围只读复核：GO（有条件），条件项已修。
- [x] 正常hooks/立即push/特性CI/受测squash树/精确集成CI。

## 中断与接续（2026-12-13）

上一会话在两个实施子代理（core、native/caller）启动后中断。接续时工作树里只有 helper、冻结 oracle、wrapper 的最小替换，以及父代理先行登记的 runner/Vitest 排除/四份 README/规范/任务记录；规范与 README 引用的 focused、native、caller 三个测试文件并不存在，runner 还指向一个不存在的原生入口。本次按已激活合同补齐这三个文件，未改动已写好的 helper、oracle 与 wrapper。

## 永久实现

仅迁移 `deleteUserScriptResources` 的单条 DELETE；helper 以单个裸占位符在既有句柄上 prepare/run 并原样返回原生 RunResult。wrapper 只替换 import 与结果初始化，末两行（条件通知、第二次 changes 读取与数字返回）逐字保留。`replaceUserScriptResources` 与 `persistUserScriptInstall` 产品代码未改。

- [focused](../../../algo-electron/tests/db/user-script-resource-delete.test.ts) 36：新旧在同一冻结基线库上逐项差分（5 行簇含两种资源、NULL/空子 ID、NULL BLOB、墓碑父），单原始绑定、急切 prepare、RunResult 同一性与描述符、两次独立 changes 读取、getDb/prepare/run/getter/coercion/emitter 失败阶段与 query_only；一条用例钉住 wrapper 与 helper 交给原生驱动的 SQL 原文；8 个有限反例各自在同一数据上运行冻结 oracle、产品实现与一个手写错误实现，要求"产品 = oracle ≠ 错误"。
- [native](../../../algo-electron/tests/db/user-script-resource-delete-native.test.ts) 8：真实 Electron 43.4.0（Node 24.18.1）上对迁移后的冻结模板库做新旧对照，覆盖多行/两种资源、墓碑父、只读与 query_only、触发器 ABORT/IGNORE、外层事务提交/回滚、失败嵌套作用域、关闭/重开/替换句柄；62 个连接全部关闭。
- [caller](../../../algo-electron/tests/scripts/user-script-resource-delete-callers.test.ts) 16：真实 `replaceUserScriptResources` 的空替换、原始未修剪 ID、逐项顺序与各自通知、监听器在写入前观察到空表，以及后续校验/迭代器/取值器/插入失败后已提交的删除与先前写入；真实 `persistUserScriptInstall` 的父记录→删除→插入→状态顺序与提交后单次通知，以及资源删除失败时的事务回滚、通知丢弃和新建/复用目标文件清理边界。

## 独立全范围复核（只读）

`trellis-check` 子代理在完整门运行期间做只读复核，逐条核对合同第 3/4/7 节、已安装的 drizzle-orm 0.45.4 与 better-sqlite3 源码、三层测试强度、测试自身风险、runner 登记一致性与任务记录。结论 GO（有条件），无 BLOCKER/HIGH。

- **M1（已修）**：三层测试都无法区分"wrapper 绕过 helper 直接写原生 SQL"——focused 的 SQL 断言做了去引号归一，而本台账曾写"路由由归一化断言与守卫保证"，该表述不成立。修法为新增一条 focused 用例，断言 wrapper 与 helper 交给原生驱动的 SQL 原文恰为 Drizzle 生成的语句。变异验证：把 wrapper 改回原生 SQL 后该用例转红（修复前全绿）。
- **L1（已修）**：原 35 项中有 8 项有限反例只运行原生 SQL、冻结 oracle 与手写错误实现，不经过产品代码却计入通过数。修法为让这 8 项同时运行产品实现，并要求产品结果等于 oracle 且错误实现与之不同。变异验证：谓词收窄时这 5 个谓词反例全部转红。
- **L2（无需修改）**：新旧行为等价是本切片目标，"纯缓存 changes 读取"在 native 与 caller 层不可区分（原生 changes 是不可变数据属性，caller 丢弃返回值），"复制结果"仅在 focused 的 helper 层可区分。复核对 native 谓词收窄的静态推算为 6/8，与实测 7/8 不一致；逐项核对后确认实测正确："诊断绑定"用例做的是新旧对照，收窄后新旧不一致会红。
- **N1/N3（已处理）**：同步 implement.md 勾选；把被 A7k 台账链接的未跟踪诊断文档纳入本提交。
- **N2（保留不改）**：设计文档引用的 `session.js` 行号偏差一行。该文档的 SHA256 已被独立设计复核记录，改它会破坏来源哈希，故仅在此备注。

## 变异检查

在同一工作树上临时破坏实现并确认测试会红，随后原样恢复并逐字节比对；三次变异均在最终树完整门结束后进行，恢复后树与受测版本一致。下表为逐层实测失败数。

| 变异 | focused（36） | native（8） | caller（16） |
| --- | --- | --- | --- |
| 谓词追加 `id IS NOT NULL` | 31 失败 | 7 失败 | 全绿 |
| wrapper 缓存第一次 changes 并归一计数 | 18 失败 | 5 失败 | 全绿 |
| wrapper 改回原生 SQL 绕过 helper | 1 失败（复核后新增的路由用例） | 全绿 | 全绿 |

- caller 层对谓词收窄不敏感：真实安装器写入的资源 ID 都是 UUID 字符串，NULL/空子 ID 只出现在 focused 与 native 的夹具里，谓词由这两层覆盖。
- caller 层对"缓存 changes"不敏感：两个真实调用方都丢弃返回值。
- 第三行在复核修复前为全绿，即当时的测试无法发现 wrapper 绕过 helper。

## 本地门

- 两套完整 TypeScript、全项目 lint、架构守卫 22/22、安全检查、文档检查通过。
- `pnpm test:all` 首轮（复核前）：281 文件、5015 项，覆盖率 78.98/73.03/76.49/82.12（门 65/60/62/68）；29 次 Electron 原生执行含本切片套件；UI 23 通过（1.4 分）；退出码 0。
- 复核修复后的最终树再次运行 `pnpm test:all`：281 文件、5016 项，覆盖率同上；29 次 Electron 原生执行，本切片套件 62 个连接全部关闭；UI 23 通过；退出码 0。逐层变异补测在该门结束后进行，产品文件恢复后逐字节一致。
- `pnpm build:check` 通过，打包主进程保持 better-sqlite3 外置。
- 运行时说明：本机 `pnpm run` 脚本内的 `node` 解析到系统 Node 26.13.0，而非 Volta 钉住的 22.23.2；原生模块在两者下均可加载，CI 使用 22.23.2。该差异属于本机环境，前序切片同样如此。

## 首次失败记录

以下均为新增测试自身的准备错误，保留诊断；产品代码与既有断言未因此改动：

1. focused 首轮 4 项失败：参数化用例的目标脚本 ID 与旁簇脚本 ID 同为 `deleted`，种子重复触发 `declaration_order` 唯一约束；反例用例对 `it.each` 的期望写成了三种变体合并的数组。分别改旁簇 ID、按变体给期望后通过。
2. "复制结果/缓存计数"反例首轮未检出：冻结 oracle 拿到的是原生结果而不是事后翻转的代理。改为新旧路径共用同一个带代理的语句后，三种错误实现均被检出。
3. caller 首轮 4 项失败：种子给了两条相同声明顺序的资源；事件监听器自身的观察查询混入了语句记录，且 `SELECT <列> FROM` 的表名解析错误。改为前置预备观察语句、按 `from` 定位表名后通过。
4. `typecheck:tests` 首轮 8 处错误：`unknown` 结果未收窄、`as const` 联合缺少可选字段、带注解的对象字面量多出 `scriptId`。仅调整测试类型后通过；另有一处漏导入 `describe`。

## 最终集成验收（2026-12-13）

**A7l 全门验收通过。** 工作提交 `bc612a7`（切片）与 `6a8b662`（会话日志）；PR #65 / 特性 CI `49079259778`；squash `a91bf5895ef1b52a6ffd1c4e95b40ba857d8ce81` 的树 `2de2f5814da5efb059f07b14fa4c5bc61cb5b63d` 与本地受测树完全一致，父提交为 A7k 的 `acdbdbe`；PR #8 在该提交上的集成 CI `49080217088` 通过。

正常钩子首轮即通过：提交钩子完成 lint-staged、两套类型检查与 commitlint；推送钩子在推送前完整执行 `test:ci`（281 文件、5016 项、UI 23）。上文各处"待完成"为历史检查点。A7l 已集成，继续 A7m 资源 upsert；Phase 3 与 PR #8 保持开放。
