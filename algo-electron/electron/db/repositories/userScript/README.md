# User Script Repository

## 1. 职责

`electron/db/repositories/userScript/` 是 `userScriptRepository.ts` 的内部实现目录，负责用户脚本完整 metadata、启用状态、匹配规则 JSON、源码兼容字段和本地文件路径的 SQLite 访问。GM values、资源、host 授权和更新状态由同级 `userScriptRuntimeRepository.ts` 管理。

本目录不打开文件对话框、不复制脚本文件、不解析 userscript metadata、不注入脚本到页面。导入和文件管理在 `electron/ipc/registerScriptsIpc.ts`，匹配与注入在 `electron/scripts/`。

## 2. 当前实现程度

- `types.ts`：用户脚本对外记录、数据库行和写入/更新输入类型。
- `rowMapper.ts`：把 SQLite 的启用状态 0/1 归一为布尔值。
- `queries.ts`：脚本列表、启用脚本列表、按 ID 查询和精确身份查询。
- `detail.ts`: Drizzle point reads on the caller's native handle, selecting all
  27 frozen030 columns and preserving raw timestamp values and native bindings.
- `lists.ts`: active ordered Drizzle lists on the existing handle, preserving all
  nullable identities, 27 raw columns and zero bindings, including literal enabled1.
- `delete.ts`: physical Drizzle deletion on the existing handle, with one raw
  ID binding and the unchanged native result. The mutation wrapper retains its
  two independent changes checks and scripts notification between them.
- `create.ts`：在既有连接上提前准备公共单行 CTE 与 INSERT SELECT，按原顺序绑定二十六个原始值并写入二十七列；`deleted_at` 使用 SQL NULL，两个时间参数复用捕获的数值。
- `update.ts`：在既有连接上用公共单行 CTE 保留动态更新的参数顺序，只 SET 本次选中的字段和 `updated_at`，直接返回原生结果。
- `value-delete.ts`：在既有连接上按 script_id/value_key 删除 GM 值，保留两个原始绑定和原生结果；wrapper 独立读取两次 changes 并在其间按原条件通知。
- `value-reads.ts`：为 runtime repository 的 GM 值 get/list 提供完整六列 Drizzle 读取，保留两个原始时间标量、可空子记录 ID 和 value_key 升序；原 JSON mapper 与错误顺序保持。
- `mutations.ts`：脚本创建、部分更新、启停、删除、legacy canonical 身份认领和导入链路的事务边界。
- `../userScriptRepository.ts`：兼容导出口，外部调用方继续从原路径 import。

- `value-set.ts`：既有连接上的 id-only 查询与两个提前准备的普通写入工厂，保留 2/3/6 原始绑定、原生结果及 SQL NULL 等值行为。

- `resource-reads.ts`：既有连接上的两条资源列表查询，保留 kind 分支、1/2 原始绑定、13 列与两种排序；BLOB／三时间保持原值，ID 类型如实可空，既有 kind／encoding 类型由单一来源导出。

- `resource-delete.ts`：既有连接上的单条资源删除，保留 scriptId 原始绑定与原生 RunResult；wrapper 保持两次 changes 读取、条件通知与原始数字返回。

- `resource-upsert.ts`：既有连接上的 id-only 身份查询与两个提前准备的写入工厂，保留 3/9/13 原始绑定、与 SQL NULL 等值的零行更新和原生结果；SET／INSERT 的列序由 schema 决定，与原 SQL 一致。

## 3. 封装函数

- 查询：`getAllScripts()`、`getEnabledScripts()`、`getScriptById(id)`、`getScriptByIdentity(namespace, identityName)`、`getLegacyScriptByIdentityName(identityName)`。
- 写入：`createScript(data)`、`updateScript(id, data)`、`toggleScript(id, enabled)`、`deleteScript(id)`、`claimLegacyScriptIdentity(id, namespace)`、`updateScriptWithLegacyClaim(id, namespace, data)`、`runUserScriptTransaction(operation)`。
- 行映射：`normalizeUserScriptRow(row)`。

## 4. 边界规则

- `code` 字段保留旧版兼容；导入脚本默认使用 `file_path` 指向用户数据目录下的脚本文件。
- Repository 保存调用方传入的 match/include/exclude(-match)、grant/connect、run-at、更新地址等 metadata JSON/字段，不解释 URL 规则；JSON 数组基本形状由 migration 027 的 SQLite CHECK 约束。
- namespace 有三种持久化语义：`NULL` 仅表示迁移后尚未认领的 legacy canonical；明确没有 `@namespace` 的新 canonical 使用空字符串；本地副本使用保留前缀 `local:<id>`。
- `identity_name` 是稳定导入身份，显示字段 `name` 可编辑且更新时不联动身份。
- 创建时省略 namespace 会生成本地副本并默认关闭自动更新；新导入 canonical 必须显式传 metadata namespace 或空字符串；`null` 仅供迁移兼容和测试构造 legacy 行。
- `enabled` 和 `auto_update_enabled` 在数据库中是整数，对外统一返回布尔值。
- `noframes` 在数据库中是 0/1，对外统一返回布尔值；创建旧调用方未传 027 字段时使用安全默认值。
- 身份查询和 legacy 认领只处理 `deleted_at IS NULL` 的活动记录；legacy 可原子认领为声明 namespace 或空字符串，但不能认领为 `local:*`，且不会覆盖已存在身份。
- 不记录用户脚本源码、Cookie、登录态、完整请求体或可复用登录态信息。
- Schema 变化必须先写 migration，再同步 `docs/DESIGN/DATABASE_SCHEMA.md` 和本目录 SQL。

`userScriptRuntimeRepository.ts` 提供 JSON 值 set/get/list/delete、BLOB 资源 upsert/list/全量替换、host 授权 revoke/revive/use 和 update-state merge。四类记录都由 `user_scripts` 外键级联删除；资源严格保留 kind 与声明顺序，导入时与脚本 metadata 更新处于同一事务。

Point reads retain active-row predicates and exact namespace semantics. By-ID
equality returns the stored string ID; identity and legacy-name reads return
`UserScriptRead`, including existing NULL IDs. The mapper retains all properties
and converts only the three numeric flags using strict equality. JSON remains
unparsed. Both lists also return `UserScriptRead[]`, retaining every active row
and `created_at ASC, id ASC` ordering. List summaries expose nullable IDs without
source or paths. Runtime hydration/snapshots omit only null identities; import
matching and file-reference checks retain them. Null updates require copy/cancel,
and bulk update checks emit one skipped result per null row. Operation inputs,
successful IDs, point results and writes keep their string contracts.

Direct `deleteScript` physically deletes matching tombstones as well as active
rows; SQLite owns all four child cascades. It performs no active lookup, clock,
UUID, transaction or file operation. The existing IPC active lookup and managed
path calculation precede database deletion; full-list reference checks and any
file unlink follow it. Active null-ID survivors still protect shared files.

创建保留取库、UUID、时钟、namespace／identity／自动更新推导和准备语句之后的字段求值顺序。helper 返回原生结果；`createScript` 忽略该结果，每次 run 未抛错时通知 scripts 并返回捕获的 UUID，包括诊断 trigger IGNORE 未插入父行的情况。真实 installer 继续先准备文件，在既有事务中创建父行、资源与更新状态；失败时按原规则区分新文件、复用文件和源文件。没有增加存在性检查、补偿或事务。

创建等价限定于 frozen030 及已记录的有限 DDL 诊断。新查询增加构造和 coroutine 成本；带 trigger 时执行计划包含二十七列临时记录。隔离 DELETE-journal/autocommit 测量不代表生产 WAL 安装事务的端到端性能，详见 Trellis 创建规范和可行性报告。

普通更新保留二十一个字段的逐项检查和第二次读取，全部输入读取之后才准备语句。空更新仍取库和读取时钟，随后直接返回 true，不写库或通知；非空更新保留原 ID 等值与活动条件，在通知前后独立读取两次 changes。`toggleScript` 继续委托普通更新，两个 legacy 认领路径各自保持原实现。

实际 SAVE 总会传名称和站点 JSON，TOGGLE 总会传 enabled。普通 installer 更新始终写入资源与更新状态；source URL 是否定义控制父字段是否更新，URL 是否为真值控制 validators，原事务和新文件／复用文件／源文件清理规则保持。动态 CTE 增加有限构造开销，隔离成本不代表生产 WAL 事务性能或内存保证，详见 Trellis 动态更新规范。

Projection compatibility covers the frozen030 27-column table. Externally added,
missing or reordered columns can change shape/order or preparation errors compared
with the original SELECT-star/rest mapper; arbitrary modified DDL is not covered.

GM 值读取只按 script_id/value_key 查询，墓碑父行及 NULL/空子 ID 仍返回；公共读取类型如实允许 null ID。既有运行时只消费 value_key/value，单脚本解析失败仍记录错误并保留其他脚本。等价范围限定冻结的六列 schema，外部新增列不属于显式投影承诺。

GM 值删除同样仅按 script_id/value_key 匹配，NULL／空子 ID 和墓碑父不改变删除范围。runtime 先校验脚本启用、调用仓库，再清除 Map 中的 key；仓库返回 false 也清除，抛错则保留。无外层通知作用域时，监听者在缓存清除前收到 scripts 通知；已有事务作用域继续在提交后投递。删除不增加 generation。

GM 值写入先校验 scriptId/key 并序列化，再取库和时间。已有记录即使 ID 为 NULL 也进入 UPDATE；prepare 先于第一次 ID 读取，run 后通知，再次读取 ID 返回，可空返回类型如实反映已有存储。缺失时才生成 UUID 并 INSERT。runtime 保留仓库之后的 optional-chain 克隆／缓存写入：重入刷新可移除 Map 并跳过克隆；克隆失败在直接自动提交时保留之前的数据库与通知效果，逃逸既有外层事务时由该事务回滚并丢弃缓冲通知。

资源列表保留 NULL／空子 ID 和墓碑父资源，不归一化 BLOB、时间或 kind。runtime 继续独立处理每个脚本的资源加载错误；材料化仍按声明数量、顺序、URL、integrity 和 fetched_at 校验，require 使用原 utf8 解码，resource 使用原 base64 转换。读取兼容范围为已验收的 13 列物理 schema。

资源删除仅按 script_id 匹配，包含两种资源、NULL／空子 ID 和墓碑父资源。直接 replacement 继续先删再逐项写入，失败保留既有部分效果；真实 installer 沿用现有事务／通知／文件清理顺序。

资源 upsert 先校验 scriptId/key/sourceUrl 与声明顺序，再取库和时钟。身份按 script_id/kind/key 只查 id，只读资源表，软删除的父脚本既不隐藏已有资源也不阻止插入；绑定保留未修剪的 scriptId/key/sourceUrl 原文。已有记录即使 ID 为 NULL 也走 UPDATE（与 NULL 等值不命中任何行，空字符串 ID 则命中自身），prepare 先于绑定求值，run 后通知并返回存储 ID，可空返回类型如实反映已有存储；两个分支的失败都在各自的 run 处原样抛出且不通知。缺失时才生成 UUID 并 INSERT，created_at／updated_at 复用同一时间。`replaceUserScriptResources` 总是先删后插，因此不经过 UPDATE 分支；真实 installer 沿用既有事务与通知缓冲。

## 5. 验证入口

资源 upsert 的独立旧实现差分与真实调用方验证：

```powershell
cd algo-electron
npx vitest run tests/db/user-script-resource-upsert.test.ts tests/scripts/user-script-resource-upsert-callers.test.ts
```

专用 Electron 原生资源 upsert 套件由 `pnpm test:db` 和 `pnpm test:all` 串行执行。

资源删除的独立旧实现差分与真实调用方验证：

```powershell
cd algo-electron
npx vitest run tests/db/user-script-resource-delete.test.ts tests/scripts/user-script-resource-delete-callers.test.ts
```

专用 Electron 原生资源删除套件由 `pnpm test:db` 和 `pnpm test:all` 串行执行。

资源读取的独立旧实现差分与实际 runtime 接线：

```powershell
cd algo-electron
npx vitest run tests/db/user-script-resource-reads.test.ts tests/scripts/user-script-resource-runtime.test.ts
```

专用 Electron 原生资源读取套件由 `pnpm test:db` 和 `pnpm test:all` 串行执行。

GM 值写入的独立旧实现差分与实际 runtime 接线：

```powershell
cd algo-electron
npx vitest run tests/db/user-script-value-set.test.ts tests/scripts/user-script-value-set-runtime.test.ts
```

专用 Electron 原生写入套件由 `pnpm test:db` 和 `pnpm test:all` 串行执行。

GM 值删除的独立旧实现差分与实际 runtime 接线：

```powershell
cd algo-electron
npx vitest run tests/db/user-script-value-delete.test.ts tests/scripts/user-script-value-delete-runtime.test.ts
```

专用 Electron 原生删除套件由 `pnpm test:db` 和 `pnpm test:all` 串行执行。

Focused point-read regressions and the independent original SQL/mapper oracle:

```powershell
cd algo-electron
npx vitest run tests/db/user-script-detail-reads.test.ts tests/db/user-script-detail-callers.test.ts tests/db/userScriptIdentityRepository.test.ts tests/db/userScriptIdentityMigration.test.ts tests/db/userScriptRuntimeRepository.test.ts tests/ipc/registerScriptsIpc.test.ts tests/scripts/userScriptUpdateService.test.ts
```

`pnpm test:db` also runs the dedicated actual Electron native point-read suite.

Physical-delete differential tests use a frozen original SQL/full-wrapper oracle:

```powershell
npx vitest run tests/db/user-script-delete.test.ts
```

The separate native and registered-IPC delete suites verify cascades, transaction
notification boundaries and managed-file cleanup through the normal test runner.

创建回归使用独立冻结的原 SQL／完整 wrapper，以及真实 installer 和已注册 IPC：

```powershell
npx vitest run tests/db/user-script-create.test.ts tests/ipc/user-script-create-callers.test.ts
```

`pnpm test:db` 和 `pnpm test:all` 串行执行创建的实际 Electron 原生套件；专用 native 文件从 Vitest 精确排除。

普通动态更新回归覆盖独立旧实现与真实保存、启停和安装调用：

```powershell
npx vitest run tests/db/user-script-update.test.ts tests/ipc/user-script-update-callers.test.ts
```

更新的专用 Electron 原生套件同样由 DB/all runner 串行执行，从 Vitest 精确排除。

事务式 legacy 认领由 `legacy-claim.ts` 构造两条普通 UPDATE，保留原 wrapper 的认领、内容选择、回滚和通知顺序。独立 `claimLegacyScriptIdentity` 继续使用已审定的原生 `UPDATE OR IGNORE`。

```powershell
npx vitest run tests/db/user-script-legacy-claim.test.ts tests/ipc/user-script-legacy-claim-callers.test.ts
```

专用原生套件由 DB/all runner 串行执行，验证真实 SQLite 的冲突、触发器、实际 COMMIT 和嵌套事务；调用方回归覆盖安装器、本地/远程导入和自动更新服务。

```powershell
cd algo-electron
node node_modules\typescript\bin\tsc --noEmit
node node_modules\esbuild\bin\esbuild tests\db\repositories.test.ts --bundle --platform=node --format=esm --external:better-sqlite3 --external:electron --outfile=tmp\db-repositories.test.mjs
$env:ELECTRON_RUN_AS_NODE='1'; node_modules\.bin\electron.cmd tmp\db-repositories.test.mjs
```
