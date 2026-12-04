# Electron Tests

## 1. 职责

`tests/electron/` 覆盖真实 Electron 启动链路、preload 白名单和 WebContentsView 基础可用性。

## 2. 当前覆盖

- `startupSmoke.test.ts`：bundle 真实 main/preload/OJ preload，使用临时 `userData` 与 localhost HTTP 服务启动 Electron，验证 `app://shell` origin、严格 CSP、初始内部 home、旧默认首页迁移、基础 IPC、默认/OJ session 权限拒绝、about:blank/GET/POST/OAuth opener/postMessage 弹窗接管，以及标签移入完整新壳后关闭原壳仍能保留页面与壳 IPC。
- `userScriptRuntimeSmoke.test.ts`：bundle 真实 userscript catalog/bootstrap preload 和一个普通 preload，使用一次性 localhost 页面验证 `document-start` 早于页面内联脚本、`document-end`/`document-idle` 真实阶段、页面无法捕获私有端口、SPA 重匹配，以及延迟 load 中的 generation 刷新不执行旧 end/idle 脚本；同时固定记录 Electron 43 普通 iframe 不触发 session frame preload、普通 preload 先于 userscript preload 的 best-effort 边界。
- `user-script-list-runtime-smoke.test.ts`：使用新建隔离数据和实际 repository/service/runtime/catalog/bridge，验证空 ID 行保留在服务读取中但不获得执行身份，正常相邻脚本仍可执行并使用获准 GM 能力。沿用真实 bootstrap/ordinary preload，由 Electron/all runner 串行执行，Vitest 精确排除。
  - 此入口独立 split ESM，清除继承的 `ELECTRON_RUN_AS_NODE`，在延迟加载应用/native/log 模块前设置当次新建 userData/sessionData/log 路径，保留合成证据，不重新打开历史样本。其余 userscript smoke 保持原 bundle 方式。
- `ojSubmissionBridgeSmoke.test.ts`：bundle 真实 `ojPreload`，在 `sandbox: true` 的窗口里通过 per-session `protocol.handle('https', ...)` 提供合成 https 页面（全局 `ignore-certificate-errors` 项目禁用），验证 document token 由 preload 主动 pull 而非 main 推送：document-start 直接调用暴露的 `reportSubmission`、同窗口 `postMessage`、子 frame 向 `window.top` 的 `postMessage` 都能送达，真实导航后 token 保持稳定（旧的 did-navigate 推送方案在此处会丢 token），未注册的 webContents 与 http 文档一律不发放 token。
- `electronDouble.test.ts`：Vitest 下的 Electron test-double 冒烟，覆盖命令行开关、BrowserWindow/WebContentsView 生命周期和 view bounds；`electronMock.ts` 还模拟可取消 `close`→`closed`、Chromium 预创建 popup `webContents` 及销毁后失效引用，真实 Electron ABI 仍由 `startupSmoke.test.ts` 覆盖。
- `notes-file-path-storage.test.ts`：无窗口的真实 Electron/SQLite/Markdown/附件验收；隔离 userData/session/log 后才延迟加载 service 和存储。此调用单独使用 split ESM，防止单文件 bundle 把间接 native/logging external import 提到初始化前；外置 `better-sqlite3` 并清除继承的 `ELECTRON_RUN_AS_NODE`，原 coach runner 默认不变；由 `test:db` / `test:all` 注册，Vitest 排除该文件。
- 笔记应用套件也验证标题/类型元数据更新：成功、原生失败、回滚及真实COMMIT失败时，Markdown/附件的路径和字节都保持不变，通知仍由原有调用方事务控制。
- 删除迁移继续复用原有文件先行、清理失败、NULL列表、批量部分成功和事务回滚场景，仅补未覆盖的原生行为；数据库回滚不应恢复已删除的文件。
- 正文迁移复用既有文件先行、晚失败、IGNORE和事务场景；观察器只新增固定单行CTE识别，原trace断言不变。补充原生FAIL审计等缺口，不把数据库回滚等同于恢复Markdown，不改变runner生命周期。

笔记 runner 在工作区 `tmp/electron-tests/notes-storage-*` 创建独占目录，通过
`ALGO_NOTES_TEST_ROOT` 交给子进程，确认绝对路径/归属且拒绝符号链接。子进程关闭 DB、
订阅和协议后退出，由父进程在真实退出后检查归属再清理；不能在 Chromium session
仍存活时递归删除 userData，`closeAllConnections()` 不是销毁 session。
子进程失败与清理失败分开报告，清理不得掩盖原错误。

`electronMock.ts` 里有两处专为 preload 模块级测试存在，改动时别当冗余删掉：

- `exposedMainWorld` 记下每次 `exposeInMainWorld` 的内容，**同时真的挂到 `globalThis`**。preload 是纯副作用模块，import 即执行、没有导出可断言，这个 Map 是唯一的观察点；而"真的挂上去"是因为 `userscriptBootstrapPreload` 先 expose 一个带随机 nonce 的桥，随后在 `executeInMainWorld` 里用 `globalThis[bridgeKey]` 取回并删掉——只记账不挂载，那条路径在替身下永远走不通，nonce 又是随机的，测试没法提前替它挂好。`resetElectronMock` 会把挂上去的键清掉。
- `ipcRenderer.invoke` 先 emit 一条 `'invoke'` 事件再执行 handler，与 `send` 对称。没注册 handler 时 invoke 的结果是 `undefined`，据此判断不出"到底有没有转发"，只能靠这条可观察事件。

- `mainResilience.test.ts`：守卫单实例 gate、致命错误/壳恢复，以及应用级会话存储初始化、全部窗口恢复先于壳加载、关窗/退出最终 flush 和最后壳清理桌宠后退出；禁止重新引入无条件 `warmup()` 或旧的单窗口 persistence runtime。

生产代码中依赖 Electron 的薄壳应保持可注入。Vitest 通过 `vitest.config.ts` 将 `electron` 解析到 `electronMock.ts`；需要真实 Electron、`safeStorage` 或 better-sqlite3 ABI 的边界，必须继续放在 `tests/verify.mjs` 的 Electron 专项测试中。

## 3. 运行方式

```powershell
cd algo-electron
pnpm run test:electron
# 笔记真实存储验收由数据库门执行
pnpm run test:db
```

## 4. 新增规则

修改启动顺序、窗口创建、IPC 注册时机、preload 路径、`TabManager` 初始化、app 协议、session 权限策略、弹窗接管、userscript frame 时序或 OJ preload 与主进程之间的握手方向时，需要扩展这里。三个 preload 本身的逻辑分支已由 Vitest 下的模块级测试覆盖（`tests/ipc/preloadSurface`、`tests/browser/ojPreloadModule`、`tests/scripts/userscriptBootstrapPreloadModule`），但那些跑在替身上：任何"main 与 preload 谁先就绪"的时序假设、以及 preload 与真实 Electron ABI 的耦合，仍然只能在这里用真实 preload 验证。测试必须使用临时目录和一次性 localhost 服务，不触碰真实登录态；Windows 文件锁清理使用有限重试，不得无限等待。
