# Tests 目录说明

## 1. 职责

`tests/` 存放主进程核心逻辑、adapter、提交监测、parser、迁移和集成链路的 TypeScript 测试。

纯 Node 单元/集成测试由 Vitest 发现、隔离和报告，renderer 关键交互与截图由 Playwright Test 驱动真实 Electron。架构、安全、文档、打包和性能守卫继续使用独立脚本。`tests/verify.mjs` 是验证编排器，不实现测试发现、断言或报告；它只负责组合 suite，以及启动必须匹配 Electron ABI 或使用 `safeStorage` 的少数专项测试。

测试工具边界：

- Vitest 是默认测试 runner。纯函数、业务服务、adapter、parser、IPC 契约和无需 Electron 生命周期的集成测试都应直接注册为 Vitest 用例。
- Playwright Test 是 renderer UI/E2E runner。真实窗口交互、容器响应式布局、截图、ErrorBoundary 和 preload 到 renderer 的用户路径放在 `tests/ui/`。
- Electron 专项测试只覆盖 Node runner 无法真实证明的边界，包括 `better-sqlite3` Electron ABI、`safeStorage`、主进程启动和打包应用加载。
- `tests/verify.mjs` 只做跨工具串行编排和 Electron 进程启动。不要在其中添加自研用例发现、断言、重试或覆盖率实现；这些能力分别交给 Vitest 和 Playwright。

## 2. 目录覆盖

- `adapters/`
  - 站点 adapter、registry、实时 hook 字符串、提交 payload/table 解析。
  - 覆盖 Codeforces、AcWing、Nowcoder、VJudge、PTA、Luogu、LeetCode。
- `architecture/`
  - BrowserView、preload、renderer IPC、Nowcoder/VJudge 实时入库等架构红线检查（`check-architecture.mjs`，12 条）。
  - 分层与设计系统红线带棘轮白名单（裸 SQL 出 db 层、renderer 只经 `*Api.ts`、交互控件出 `ui/`）；裸 hex 那条按文件豁免而非棘轮预算，理由见 `architecture/README.md` §2。
  - `guards.mjs` + `guards.test.ts` 是守卫自身的反向验证：守卫全 PASS 只说明当前代码合规，不说明违规重现时会失败。反向用例随 `test:unit` 与 `test:core` 常驻。
- `ai/`
  - 本地 AI 建议规则、评分 helper、标签解析、可追溯性和敏感信息排除。
- `browser/`
  - OJ 提交 bridge 和 postMessage 转发。
- `db/`
  - 数据迁移辅助逻辑和 repository 临时数据库读写测试。
  - 笔记路径查询、标题/类型/正文更新、删除及创建以独立旧 SQL 差分验证；原生 repository 门补充实际绑定、触发器和事务行为。
  - 站点列表以独立旧 SQL／mapper 对照十六列原始值、零参数、排序和可空 ID；真实 Electron 原生套件与凭据、parser、脚本、三个界面的回归分别验证查询等价和有界无效 ID 操作。
  - 用户脚本点查以独立旧 SQL／mapper 对照二十七列原始值、三列原始时间、严格布尔和精确参数；真实 Electron 原生套件验证命名空间、可空身份查询和连接行为，调用方回归验证代码查看、编辑、删除与更新边界。
  - 用户脚本列表以独立旧 SQL／mapper 对照完整行、活动筛选、排序和零参数；可空消费者回归覆盖首次身份选择、运行时权限、导入清理、更新计数、共享文件引用和界面动作。
  - 用户脚本物理删除以独立原 SQL／wrapper 对照单绑定和原生结果；实际 Electron 检查四类级联、trigger／事务提交失败，IPC 回归检查数据库删除之后的全量引用与文件清理顺序。
  - 用户脚本创建以独立原 SQL／完整 wrapper 对照二十六个原始绑定、二十七列和字段求值顺序；实际 Electron 验证原生错误／事务／结果，真实 installer 与已注册 IPC 回归验证资源、文件清理以及 stage／刷新顺序。
  - 用户脚本普通动态更新以独立旧实现对照选中字段、原始绑定、空更新及双 getter／changes 顺序；实际 Electron 和真实 SAVE／TOGGLE／installer 回归分别验证原生行为与调用链事务、文件和刷新边界。
  - GM 值 get/list 以独立旧 SQL/mapper 对照完整六列、可空子 ID、原始时间和 JSON 顺序；真实 Electron 专项与实际 runtime 接线分别覆盖原生连接及逐脚本错误隔离。
  - GM 值删除以独立旧 SQL／完整 wrapper 对照两个原始绑定、原生结果和两次 changes；真实 Electron 专项验证空子 ID、墓碑父、只读错误和事务通知，实际 runtime 接线验证成功、缺失、失败及通知与缓存清理顺序。
  - GM 值写入以独立旧 SQL／完整 wrapper 对照 identity lookup 与两分支写入的 2/3/6 原始绑定、两次 ID 读取和 JSON／时钟／UUID 顺序；原生套件及实际 runtime 覆盖可空身份、事务、通知、克隆与缓存行为。
  - 脚本资源读取对照独立旧 SQL／完整 wrapper，验证 13 列原值、1/2 绑定、kind 分支与原排序；原生和实际 runtime 验证 BLOB／时间、空身份与材料化及逐脚本错误边界。
  - 脚本资源删除对照独立旧 SQL／完整 wrapper，验证原始单绑定、原生结果和两次 changes 读取；真实替换／installer 回归保护部分写入、通知和文件清理顺序。
  - 脚本资源 upsert 以共享差分夹具对照独立旧 wrapper 的身份查询、UPDATE 与 INSERT，验证 3/9/13 原始绑定、校验先后、时钟／UUID 顺序、空子 ID 的零行更新、软删除父脚本不被过滤、未修剪的绑定、两个分支的失败、约束与触发器结果，并钉住交给原生驱动的三条 Drizzle 语句；共享原生夹具上的 Electron 套件与真实替换／installer 验证写入字节、通知缓冲与句柄生命周期。
- `docs/`
  - Markdown 相对链接、README 覆盖、README 内容质量、总索引覆盖和 `npm run` 脚本引用一致性检查。
- `electron/`
  - Electron 应用启动 smoke test，以及 Vitest Electron test-double 的薄壳契约测试。
  - 隔离的真实笔记存储测试覆盖文件路径编排、正文/创建的文件先行与事务部分效果，并证明标题/类型元数据更新不修改 Markdown 或附件；沿用受检临时目录和退出后父进程清理。
- `downloads/`
  - 受控下载路径、DownloadManager 结果状态和 `.user.js` 安装请求路由。
- `diagnostics/`
  - 浏览器导航/标题提取/用户脚本注入的可注入诊断记录；只保存状态元数据，不保存页面内容、凭据或脚本源码。
- `integration/`
  - 跨模块链路，例如 LeetCode 实时提交和题目标题提取 wiring。
- `ipc/`
  - Preload 白名单、IPC channel 映射和主进程 handler 契约。
- `parsers/`
  - URL 解析、自定义站点 pattern、浏览器标题清洗、标题兜底脚本。
- `packaging/`
  - electron-builder、NSIS、asarUnpack、打包输入白名单和敏感文件排除检查。
- `performance/`
  - Renderer 初始入口体积和重型依赖按需 chunk 检查。
- `scripts/`
  - 用户脚本 metadata 解析和 match/include 规则。
  - 可空列表的 service/runtime、导入和更新检查边界；真实 Electron 另验正常脚本在空 ID 行旁仍可执行并使用获准 GM 能力。
- `security/`
  - `.env`、本地数据库、日志和高置信 Cookie/header 明文模式检查。
- `submissions/`
  - 通用表格扫描、DOM scraper、实时 hook 注入、诊断、tab 激活、批量写入、提交页上下文、watcher core、sync service。
- `ui/`
  - Renderer 关键页面截图验收 harness。
- `windows/`
  - AppWindow、WindowManager、ViewRegistry、TabManager owner 生命周期和多显示器 bounds 恢复。

## 3. 标准验证命令

纯 Node 测试、watch 和覆盖率：

```powershell
cd algo-electron
pnpm run test:unit
pnpm run test:watch
pnpm run test:coverage
```

覆盖率只统计 `electron/` 与 `src/` 生产代码，报告写入 `tmp/coverage/`，实测值以最近一次全量验证报告为准。`vitest.config.ts` 当前门槛为 statements 65%、branches 60%、functions 62%、lines 68%，只能随覆盖率上调、不能下调。新增测试应逐步抬高门槛，不能通过把测试文件计入覆盖率来抬高数字。

排除名单只剩三项，且都是"测不出信息"而非"没测"：`electron/main.ts` 是进程启动装配，真实链路由 `tests/verify.mjs electron` 跑，那在 Vitest 之外收不到覆盖率，改成在替身上 import 它只会让数字涨、信心不涨；`src/main.tsx` 是 17 行 `createRoot` 挂载，渲染树本身由 `tests/components` 覆盖；`src/vite-env.d.ts` 是声明文件。三个 preload 曾以"测试环境无法执行"为由排除，该论据不成立——它们是纯副作用模块，import 即执行，观察点是 `contextBridge` 收到了什么——现已全部纳入并测到 95%+。

类型检查：

```powershell
cd algo-electron
pnpm run typecheck
```

核心验证：

```powershell
pnpm run test:core
```

架构红线检查：

```powershell
pnpm run test:architecture
```

敏感文件检查：

```powershell
pnpm run test:security
```

AI 规则和追溯测试：

```powershell
pnpm run test:ai
```

Adapter 测试：

```powershell
pnpm run test:adapters
```

Submissions 测试：

```powershell
pnpm run test:submissions
```

DB repository 测试：

```powershell
pnpm run test:db
```

文档一致性检查：

```powershell
pnpm run test:docs
```

打包配置检查：

```powershell
pnpm run test:packaging
```

Renderer 性能门槛：

```powershell
pnpm run test:performance
```

Electron 启动 smoke test：

```powershell
pnpm run test:electron
```

Renderer 关键页面截图验收：

```powershell
pnpm run test:ui
```

全量验证：

```powershell
pnpm run test:all
```

`test:core` 会运行 typecheck、lint、architecture guard、security guard，以及核心 Vitest 用例。`test:ai` 会额外运行 AI 输出可追溯性临时数据库测试。`test:all` 会执行带覆盖率门槛的全部 Vitest 用例，再追加 Electron ABI、docs、packaging、performance、Electron smoke 和 Playwright UI 测试。

`better-sqlite3` 按 Electron ABI 编译，真实 SQLite repository 测试必须用 `ELECTRON_RUN_AS_NODE=1` 的 Electron Node 运行；`tests/verify.mjs` 已封装该路径。把这类测试直接放进普通 Node Vitest 环境只能验证 Node ABI，不能替代 Electron ABI 验证。

单个测试：

```powershell
npx vitest run tests/coach/arkClient.test.ts
npx playwright test tests\ui\rendererScreenshots.pw.spec.ts --grep "narrow container"
```

事务式 legacy 脚本认领的 focused/调用方回归可执行 `npx vitest run tests/db/user-script-legacy-claim.test.ts tests/ipc/user-script-legacy-claim-callers.test.ts`。其实际 Electron 原生套件由 `test:db` 和 `test:all` 串行执行，保持与普通 Vitest 的运行时隔离。

## 4. 新增测试规则

- 行为变化必须优先补靠近变更点的测试。
- 默认先判断被测代码是否需要真实 Electron 生命周期：不需要时使用 Vitest；需要真实 renderer 用户路径时使用 Playwright；只有 ABI、`safeStorage`、启动或打包边界才增加 Electron 专项验证。
- 不为了删除验证编排器而把纯逻辑测试搬进 Playwright，也不通过 Vitest mock 掉原生运行时后宣称 Electron ABI 已通过。
- 架构红线和禁止回归规则放 `tests/architecture/`。
- adapter 行为放 `tests/adapters/`。
- AI 本地规则、评分 helper、输出格式、可追溯性和敏感信息排除放 `tests/ai/`。
- 提交写入、实时 watcher、sync service 放 `tests/submissions/`。
- URL 识别和标题清洗放 `tests/parsers/`。
- 用户脚本 metadata、匹配规则和脚本管理纯逻辑放 `tests/scripts/`。
- 敏感文件、仓库级隐私和高置信 token/header 模式检查放 `tests/security/`。
- migration 辅助逻辑和 repository 临时数据库读写放 `tests/db/`。
- 文档链接和 README 覆盖规则放 `tests/docs/`。
- 长期目录 README 的职责、实现程度、封装入口、边界和验证入口规则也放 `tests/docs/`。
- 长期 Markdown 和模块 README 是否进入 `docs/README.md` 总索引，也由 `tests/docs/` 守卫。
- 文档中的具体 `pnpm run <script>` 是否仍存在于 `package.json`，也由 `tests/docs/` 守卫。
- 打包配置、发布输入白名单和敏感文件排除规则放 `tests/packaging/`。
- preload 白名单、IPC channel 和主进程 handler 契约放 `tests/ipc/`；preload 的运行时转发行为（实参顺序、订阅回调 payload）也在这里，与静态契约检查分开。
- Electron 启动、窗口和基础 preload IPC smoke 放 `tests/electron/`。
- 两个页面侧 preload 的模块级测试跟着它们的领域走：OJ 提交桥放 `tests/browser/`，用户脚本运行时装载放 `tests/scripts/`，不集中到 `tests/ipc/`。
- 跨模块数据流放 `tests/integration/`。
- Renderer 截图和交互验收放 `tests/ui/`，使用 Playwright Test，生成图片与 trace 只写入 `tmp/`，不得提交。
- 只有 Electron ABI/safeStorage 测试允许保留临时 bundle，输出统一写到 `tmp/electron-tests/`，不要提交生成产物。
- Electron 绑定模块在 Vitest 中使用 `tests/electron/electronMock.ts`，但不得以 mock 测试替代真实 Electron 专项验证。
- 不得用 `readFileSync` 读生产源码再 `includes()` 断言字符串来代替行为断言。这种测试两头都会骗人：接线断掉但字符串还在时它照样绿，纯搬移没改行为时它却变红。只有断言文本本身就是产物时才允许（例如 `tests/components/tokenGovernance.test.ts` 检查 CSS token）。
- 等待异步投递不得靠固定等一轮 `setTimeout(0)` 或固定毫秒数。worker 繁忙时投递会落到下一轮，全套里就变成按分片触发的间歇性失败——单跑和本目录都绿，只在完整 `test:core` 里偶尔红，极难定位。改成按条件轮询（收到就继续，超时才让断言报真实差异），见 `tests/scripts/userscriptBootstrapPreloadModule.test.ts` 的 `waitForDelivery`。
- 断言前先确认 test-double 的同步性。`tests/electron/electronMock.ts` 里 `close()` 同步发 `destroyed`、`reload()` 同步发 `did-finish-load`，照真实 Electron 的异步时序写断言会得到假绿；需要观测失败路径时先覆盖掉对应方法。
- **真实 API 有副作用时，替身不能只做纯 setter，要把调用次数记下来。** 纯 setter 让「被调了几次」不可观测，于是「事件 → 调 API → API 扰动出同类事件」这种回路在测试里完全隐形：桌宠 `follow` 档的置顶振荡就是这么在 1299 条全绿测试下活下来的——`setParentWindow` 在 Windows 上会扰动焦点，而决策又是焦点的纯函数，真机持续闪烁，替身却只看最终 parent 值、次数无从断言，两轮「修复」因此都没被判错。`setParentWindow` / `setIgnoreMouseEvents` 现在都带计数（`parentWindowSetCount` / `ignoreMouseEventsSetCount`），凡是「稳定后不该再动」的性质都要断言次数不变，只断言终值不够。
- 同一处逻辑注册在多个事件名上时（`will-navigate`/`will-redirect`，`did-navigate`/`did-navigate-in-page`），用 `it.each` 参数化跑全部事件名，让一份期望同时约束所有孪生实现。只覆盖其中一个，将来单边修改不会被发现。

## 5. 当前缺口

- Renderer UI 已有关键页面截图和布局断言，但完整交互路径仍需 `pnpm run dev` 手测。
- Electron session、CookieVault、真实 OJ 登录态依赖手测。
- 打包产物安装/卸载流程依赖人工验收。
- Q10 已完成 Coach、题目标题提取和启动接线的行为测试补充；架构守卫持续检查新增源码字符串断言，不能用历史测试数量代替新用户路径的回归。
