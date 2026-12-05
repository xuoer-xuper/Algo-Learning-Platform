# Site Repository

## 1. 职责

`electron/db/repositories/site/` 是 `siteRepository.ts` 的内部实现目录，负责 SQLite 中 `site_configs` 的 CRUD、内置站点 seed、配置导入导出和导入预览。

本目录不解析题目 URL、不实现提交监测、不注册 IPC、不读取 Cookie。运行时站点识别和提交逻辑仍属于 `electron/sites/`、`electron/parsers/` 和 `electron/adapters/`。

## 2. 当前实现程度

- `types.ts`：`SiteConfigData`、导入导出类型、SQLite row 映射和导入 payload 清理。
- `crud.ts`：站点列表、启用站点、按 id 查询、创建、更新、启停、删除非内置站点。
- `detail.ts`：按 ID 查询的 Drizzle helper，仅包装调用方连接；保留十六列原始值、单参数绑定，三个时间列均绕过 Date 解码。
- `lists.ts`：全部站点与启用站点的零参数 Drizzle 查询，保留原始十六列、排序、墓碑行和可空 ID；读取类型与详情／写入的字符串 ID 类型分离。
- `toggle-delete.ts`：启停与删除的 Drizzle helper，保留三个／一个原生参数，直接返回原生结果；不接管时钟、通知或事务。
- `create.ts`：创建的 Drizzle helper，先准备语句再读取调用方写入字段；通过单行 CTE 保留十四个原生参数顺序，不接管 ID、序列化或通知。
- `update.ts`：更新的 Drizzle helper，通过单行 CTE 与标量引用保留十三个原生参数和十二个 SET 目标；使用调用方原连接，提前准备并原样返回原生结果。
- `builtins.ts`：应用启动时写入默认内置站点，使用 `INSERT OR IGNORE` 保留用户已有配置。
- `importExport.ts`：站点配置导出、导入预览、确认导入和冲突覆盖。
- `../siteRepository.ts`：兼容导出口，外部调用方继续从原路径 import。

## 3. 封装函数

- CRUD：`getAllSites`、`getEnabledSites`、`getSiteById`、`createSite`、`updateSite`、`toggleSite`、`deleteSite`。
- Seed：`seedBuiltinSites`。
- Import/export：`exportSitesConfig`、`previewImportSites`、`confirmImportSites`。
- Helper：`rowToSite`、`parseImportedSite`、`findSiteDetailRow`、`listAllSiteRows`、`listEnabledSiteRows`、`toggleSiteRow`、`deleteCustomSiteRow`、`prepareCreateSiteInsert`、`prepareSiteUpdate`。

## 4. 边界规则

- 内置站点 seed 只插入不存在的记录，不能覆盖用户启停状态。
- 两个列表保留所有结果：全部站点仅按内置标记降序／名称升序，启用站点仅以 SQL 字面量 `enabled = 1` 过滤并按名称升序。重复 NULL ID 不删除、不填充；三个时间列均保持原始值，mapper 的十三字段、严格数值布尔与 JSON 失败顺序不变。
- 导出继续保留 NULL ID 行、版本 2 和原计数；现有 v1/v2 导入仍只接受字符串 ID，会跳过 NULL ID 行。这一边界不提供此类行的无损导出再导入，也不通过伪造 ID 修复数据。
- 删除始终由 SQL `is_builtin = 0` 限制，不能用 DTO 的 `isBuiltin === false` 代替；原生外键负责凭据级联，仅保留原 `sites` 通知。
- 启停保持取库、一次时钟、语句准备、布尔真值转换、执行的顺序；两次 `changes` 判断之间才可能通知。删除不读取时钟，缺失或相同值仍实际执行语句。
- 创建保留 `id || UUID`、原 JSON 序列化和可选字段的重复读取；语句准备先于其余字段读取。忽略整个原生结果，成功执行后总是通知 `sites` 并返回捕获的 ID，包括诊断触发器 `IGNORE` 的零行成功。导入不改为覆盖或 upsert。
- 创建显式写入 `deleted_at = NULL` 的等价范围仅为冻结 030 的无默认值结构；任意手动改默认值、删列或改视图不在保证范围内。单行 CTE 有构造开销，诊断触发器下还会产生十六列临时存储，不承诺性能完全相同。
- 更新保持原外层取库、时钟、独立详情取库、完整对象展开、原连接准备、JSON 序列化、执行、通知顺序；空补丁仍重写全部目标，显式 `undefined` 与被忽略字段／symbol 的 getter 不可跳过。WHERE 始终使用原方法 ID，不使用展开后的 ID。
- 更新完全忽略原生结果；成功执行即通知 `sites` 并返回 true，包括 `IGNORE` 零行或查询后行消失。导入仍独立复查存储的内置标记，覆盖错误在创建分支的 catch 之外，不能增加批量事务或创建回退。
- 更新的冻结 030／详情显式投影前提不变；十三个标量子查询有构造开销。当前四种触发器计划没有临时存储，不代表未来计划或内存保证；最大 50 项导入的有界实测约从 882 ms 增至 993 ms，不承诺性能相同。
- 导入预览必须跳过内置站点覆盖，并把自定义站点冲突交给用户确认。
- 导入确认仍按数据库存储的内置标记重新检查；不能把预览结果或渲染进程传入的 `isBuiltin` 当作覆盖授权。
- 详情缺失返回 `null`，命中时保留数据库返回的 ID 和原十三字段 mapper；局部 NULL 断言仅证明等值查询不可返回 NULL。列表使用单独的可空读取类型，不扩展详情、写入或导入输入。显式十六列投影的兼容承诺以冻结 030 结构为限，不保证任意手动删列后的等价行为。
- `siteRepository.ts` 是 DB 边界；新增平台时在 `repositories/site/builtins.ts` 补充 DB seed，并同步 adapter、parser、renderer 展示映射和测试。登录自动填充 pattern/selector 也必须随 seed 或站点配置一起进入 `site_configs`。
- 不在导入导出数据中写 Cookie、源码、请求体或可复用登录态。

## 5. 验证入口

```powershell
cd algo-electron
node node_modules\typescript\bin\tsc --noEmit
node node_modules\esbuild\bin\esbuild tests\db\repositories.test.ts --bundle --platform=node --format=esm --external:better-sqlite3 --external:electron --outfile=tmp\db-repositories.test.mjs
$env:ELECTRON_RUN_AS_NODE='1'; node_modules\.bin\electron.cmd tmp\db-repositories.test.mjs
```
