# DB Repositories

## 1. 职责

`electron/db/repositories/` 是 SQLite 读写函数层。每个 repository 负责一个业务域的数据访问，向 service、IPC handler 或 writer 暴露明确函数。

本目录不抓网页、不解析 OJ 结构、不注册 IPC、不做 UI 展示，也不绕过 migration 改 schema。

## 2. 当前实现程度

当前 repository：

- `accountRepository.ts`：账号 repository 兼容导出口；实际实现位于 `account/`。
- `account/`：平台账号 CRUD、当前 rating、peak rating 和 rating history。
- `problemRepository.ts`：题目 repository 兼容导出口；实际实现位于 `problem/`。
- `problem/`：题目 upsert、详情、最近题目、概览统计和删除。
- `submissionRepository.ts`：提交 repository 兼容导出口；实际实现位于 `submission/`。
- `submission/`：提交行类型、去重写入、按题目/平台查询和首次 AC 更新。
- `statsRepository.ts`：统计 repository 兼容导出口；实际实现位于 `stats/`。
- `stats/`：趋势查询、平台分布、时间线、复访、错题、未复习、连续活跃和日统计重算。
- `notes/`：文件路径查询、标题/类型/正文更新、删除、创建和三个完整读取均通过 Drizzle；service 保留文件、映射与通知编排。
- `site/detail.ts`：仅按 ID 查询改为 Drizzle；列表、创建、更新、导入与内置站点保护仍保持原实现。
- `siteRepository.ts`：站点配置 repository 兼容导出口；实际实现位于 `site/`。
- `site/`：站点配置 CRUD、内置站点 seed、导入导出预览和确认。
- `userScriptRepository.ts`：用户脚本 repository 兼容导出口；实际实现位于 `userScript/`。
- `userScript/`：用户脚本类型、行映射、查询、CRUD 和启停。
- `userScriptRuntimeRepository.ts`：GM values、`@require/@resource` BLOB 缓存、`@connect` host 授权和更新检查状态。
- `aiContextSnapshotRepository.ts`：AI 上下文快照 repository 兼容导出口；实际实现位于 `aiContextSnapshot/`。
- `aiContextSnapshot/`：每日快照类型、JSON context 序列化/解析、查询和幂等创建。
- `aiOutputRepository.ts`：AI 输出 repository 兼容导出口；实际实现位于 `aiOutput/`。
- `aiOutput/`：AI 输出类型、元信息序列化、查询、保存、更新和删除。
- `cookieRecordRepository.ts`：Cookie 元数据 repository 兼容导出口；实际实现位于 `cookieRecord/`。
- `cookieRecord/`：Cookie 元数据类型、幂等保存、按站点/domain 查询和安全摘要。
- `credentialRepository.ts`：站点凭据 repository 兼容导出口；实际实现位于 `credential/`。
- `credential/`：版本化 envelope 校验、脱敏查询、upsert、软删除和最近使用时间。
- `problemVisitRepository.ts`：题目访问开始/结束写入（`problem_visits` 与配套 `visit_start` activity event，事务内保证同时成功）。原为 `electron/tracking/trackingRepository.ts`，名字是 repository 位置却在业务层，SQL 因此落在 db 层之外，已归位。

## 3. 函数边界

- 事实写入函数应保持幂等或显式说明 upsert/insert 行为。
- 查询函数可以做展示聚合，但不能修改事实数据。
- 笔记完整读取使用调用方连接，十列投影保留三个时间列的原生值；service 返回原九字段，不过滤墓碑或空 ID。读类型允许空 ID 和未知类型，创建仍返回字符串 ID。兼容范围为冻结 030 表结构，不保证任意手动删列后的 `SELECT *` 行为等价。
- 题目状态展示优先根据 submissions 实时计算，避免只依赖 `problems.status`。
- 提交写入优先通过 `SubmissionBatchWriter` 进入 `submissionRepository.ts`，由 writer 统一处理题目关联、首次 AC 和统计刷新；repository 自身只做去重插入和必要查询。
- 统计重算入口通过 `statsRepository.ts` 导出，内部实现位于 `stats/recompute.ts`；不要在 renderer 中复制统计 SQL。
- 站点配置导入入口通过 `siteRepository.ts` 导出，内部实现位于 `site/importExport.ts`；导入预览不能覆盖内置站点。
- 账号 rating history 通过 `accountRepository.ts` 导出，内部实现位于 `account/ratingHistory.ts`；重复 contest 不覆盖旧记录。
- 用户脚本 repository 只保存脚本元信息、匹配规则 JSON、兼容源码字段和本地文件路径；文件导入和 metadata 解析留在 scripts IPC/service。
- 用户脚本 runtime repository 只持久化主进程运行时状态，不执行依赖下载、不注入脚本、不发起 GM 网络请求；这些能力分别留给 B6.2/B6.3/B6.5。
- AI 输出 repository 只保存独立输出和追溯元信息，不反写题目、提交、笔记等核心事实表。
- AI context snapshot repository 只保存 `exportAIContext()` 的脱敏上下文快照；阶段总结聚合逻辑留在 `electron/ai/summary/`。
- Cookie record repository 只保存元数据和安全摘要，不保存 Cookie value，且 `sync_excluded` 必须保持为 `1`。
- Credential repository 只接收版本化 `electron-safe-storage` envelope；活动行必须有密文 envelope，软删除清空 envelope，且 `sync_excluded` 必须保持为 `1`。

## 4. 边界规则

- Repository 只使用 `getDb()` 获取连接，不自己创建 `Database`。
- 站点详情 helper 只包装显式传入的连接，保留十六列和三个时间列的原生值、单参数绑定；service 从数据库返回 ID 做局部空值证明，原十三字段 mapper 不变。兼容范围是冻结 030 结构，不保证任意手动删列后与 `SELECT *` 等价，也不扩展站点列表或凭据输入的空值政策。
- 站点启停／删除 helper 同样只包装显式连接，保留原生三个／一个绑定和 `RunResult`；service 保留时钟与两次 `changes` 间的通知。删除必须使用 SQL 字面量 `is_builtin = 0`，不能依据 mapper 的布尔值放宽；原生凭据级联不新增通知主题。
- 窄例外：`notes/file-path.ts` 接受 service 在原位置取得的显式连接，只包装该连接查询，不自行调用 `getDb()`；这保留文件操作与数据库错误顺序，不改变生命周期归属。
- A5b 同样批准 `notes/title-type.ts` 接受显式连接完成标题/类型两条元数据更新：只返回原生 `RunResult`，不获取连接、读时钟、发通知或操作文件；service 保留两次 `changes` 判断及事件顺序。
- A5c 的 `notes/delete.ts` 也接受显式连接并返回原生结果；service 仍先查询路径、清理文件，再执行删除和两次 `changes` 判断，helper 不接管文件或事务。
- A5d 的 `notes/content.ts` 用公开单行 CTE 保留正文、字数、时间、ID 的原生绑定顺序；只包装显式连接，service 保留先写文件再更新数据库及既有 catch/通知行为，完全不读取原生结果。成功但零变更仍通知属于保留旧行为，不是新写入规则。
- A5e 的 `notes/create.ts` 提供立即准备的窄类型 `run` 工厂：公开 CTE/INSERT SELECT 保留原始九个绑定，语句准备仍先于第二次输入读取，通知先于第三次读取。显式 `deleted_at=NULL` 只按当前 030 物理结构验证，不承诺任意改动默认值后的等价性；成功零变更仍通知，文件先行的部分成功不作补偿。
- Schema 变化必须先写 migration，再更新 repository。
- 不在 repository 中发网络请求、执行浏览器脚本或读取 Electron session。
- 不记录 Cookie 明文、用户源码或完整请求体。
- 返回给 renderer 的对象应是普通数据，不暴露 `better-sqlite3` statement 或连接对象。

## 5. 验证入口

```powershell
cd algo-electron
node node_modules\typescript\bin\tsc --noEmit
node node_modules\esbuild\bin\esbuild tests\db\repositories.test.ts --bundle --platform=node --format=esm --external:better-sqlite3 --external:electron --outfile=tmp\db-repositories.test.mjs
$env:ELECTRON_RUN_AS_NODE='1'; node_modules\.bin\electron.cmd tmp\db-repositories.test.mjs
```

涉及提交或统计时追加运行 submissions 测试和相关 UI 手测。
