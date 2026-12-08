# IPC Tests

## 1. 职责

`tests/ipc/` 覆盖 preload 白名单、IPC channel 映射、主进程 handler 注册和 renderer 访问边界。

## 2. 当前覆盖

- `user-script-list-consumers.test.ts`：验证安全列表摘要保留空 ID、本地副本／取消映射、远程 stale 检查先于空 ID 拒绝、stage 保留与后续副本／取消、正常 create/null，以及共享文件保护和输入／成功输出仍为字符串的契约。
- `user-script-delete-callers.test.ts`：验证脚本删除的 active lookup／存储 ID、路径计算／数据库删除／完整引用检查／unlink／刷新顺序、空 ID 幸存行保护及原有错误／输入边界；使用符合实际托管命名规则的合成文件。
- `user-script-create-callers.test.ts`：通过真实 installer 与已注册脚本导入 IPC，检查 canonical／copy metadata、资源／更新状态、原更新路径、文件碰撞与 parent／child／实际 COMMIT 失败清理、两类 IGNORE 结果和 stage／刷新顺序；sender、dialog 与网络使用受控替身，不代替真实窗口安全验收。
- `user-script-update-callers.test.ts`：通过真实 SAVE／TOGGLE 注册和普通 installer 更新，检查严格输入、选中字段、更新状态、刷新顺序及事务失败时新文件／复用文件／源文件保护；受控 sender、dialog 和网络不代替真实窗口安全验收。
- `user-script-legacy-claim-callers.test.ts`：通过真实 installer、已注册本地/远程导入和自动更新服务，检查 legacy 认领的资源/状态/文件行为与失败回滚；受控 sender、dialog 和网络不代替真实窗口安全验收。
- `sites-update-ipc.test.ts`：47 项真实注册函数下的导入覆盖转发、严格字段／数量上限、刷新／通知／错误 envelope 和缺失直接更新通道；仓库与 sender 替身不冒充真实数据库、传输或登录验收。
- `sites-create-ipc.test.ts`：112 项真实注册函数／preload 替身回归，验证严格字段与 Unicode 码点上限、成功返回后刷新、错误透传及导入刷新／通知顺序；不宣称真实 sender、传输、数据库或登录验收。
- `sites-toggle-delete-ipc.test.ts`：启停严格对象／删除字符串输入、布尔结果及错误透传，只在仓库返回 true 后刷新脚本；IPC 替身不冒充数据库内置授权或真实登录验收。

- `sites-detail-ipc.test.ts`：站点详情的字符串输入校验、返回/错误透传，以及创建/导入严格形状和 `sites:update` 不可用边界；不扩大凭据或站点输入政策。

- `insight-list-schemas.test.ts`：三种洞察输出ID的string/null边界、复访string约束、整数时间和原请求校验保持。

- `channels.test.ts`：`IPC_CHANNELS`（`src/shared/constants/channels.ts`）的**值快照**。
  阶段 2 R1 把散落在 electron/ 的 channel 字面量收口为共享常量之前，先按四个口径实测
  （`ipcMain.(handle|on)`、`ipcRenderer.(invoke|send|on|off)`、`.(send|sendToAll)`、
  既有常量定义）得到 178 个 channel 并钉在快照里；常量表多一个、少一个、改一个字节都会
  在这里红。新增 channel 必须连同快照一起改，让"channel 集合变了"成为一次显式审查。
- R4 增加 `data:changed` 后共 179 个 channel；`data.onChanged` 的 payload 与退订语义由同一套契约/运行时测试验证。
- `ipcContracts.test.ts`：静态验证公开 send/invoke channel 都有主进程 handler，事件订阅有发送源（含 `userscript:hostPermissionRequested`），并确认 renderer 不能拿到通用 `ipcRenderer` 或内部 channel。R1 之后生产代码引用 `IPC_CHANNELS` 常量而非字面量，这份测试的文本扫描会先把 `IPC_CHANNELS.<域>.<键>` 引用解析回 channel 值再比对——契约表本身仍是 channel 值。
- `preloadSurface.test.ts`：真的 import `electron/preload.ts` 并逐个调用暴露出来的每个方法，用哨兵实参断言"一次调用只发一条 IPC、channel 带命名空间、实参按序透传、没有两个方法撞同一个 (kind, channel)"；订阅类方法反查注册的 channel、emit 一条事件，确认回调只触发一次且拿到 payload 而不是 event 对象。与 `ipcContracts.test.ts` 分工：那边是静态读源码看契约齐不齐，这边是运行时看转发对不对——实参顺序写反、方法只在类型里声明没实现、`dispose` 没真的摘监听，三类 bug 只有执行才抓得到。
- `registerScriptsIpc.test.ts`：覆盖父窗口绑定、导入创建/覆盖/副本/取消、legacy 原子认领、源文件保护、版本确认默认值和 `scripts:save` 白名单。
- `registerBrowserShellIpc.test.ts`：覆盖 Omnibox 内部页/搜索/危险协议三分流、面板摘挂 payload 校验、原生 AppMenu 坐标白名单，以及按 sender owner 路由的用户脚本 host prompt 查询/回执。

## 3. 运行方式

```powershell
cd algo-electron
npx vitest run tests/ipc
```

## 4. 新增规则

新增、删除或改名 IPC/Preload API 时必须更新这里，同时同步 `electron/preload.ts`、`electron/electron-env.d.ts`、renderer helper 和 `electron/ipc/README.md`。
