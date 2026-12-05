# A7b 用户脚本列表与可空消费者验收记录

日期：2026-12-04（Asia/Shanghai）。本批从已验收的 `82d44df9d1bb318c8f3556a0318f5b11b76ec861` 起步，在 `codex/drizzle-user-script-lists` 实施。阶段 3 保持进行中。

## 变更边界

两条列表使用既有连接和公共 Drizzle 查询，保留全部活动行、完整二十七列、三个原始时间、零绑定、literal enabled1 和 created_at／id 排序。原 mapper 文件不变，保留严格数值 1 标志和未解析 JSON。点查、父子写入、schema、历史迁移和公共输入规则保持。

列表及服务读取如实包含 NULL ID；运行时仅在 child hydration 和 snapshot 入口阻止空 ID 获得执行身份。导入保留首次 canonical／legacy 命中，本地空 ID 更新只提供副本／取消；远程先做全部 stale 检查，再拒绝空 ID 更新，保留 stage 供副本／取消。installer 在既有内容构造之后防御，保留外层文件准备和清理。完整活动列表仍用于共享文件引用。

批量更新为每个空 ID 返回真实名称／版本的 skipped 项，不访问状态、详情、URL、网络、时钟或持久化；UI 汇总包括跳过数。界面保留全部行和存储启用值，按不变的五个 IPC 输入规则禁用操作、提供持久可访问说明，并守卫回调和管理器操作。远程 create/null 保持正常创建。

## 已完成验证

| 检查 | 结果与证据 |
| --- | --- |
| 后端新定向回归 | 5 文件 / 79 项通过；新旧相关 20 文件 / 236 项通过，见后端实施报告 |
| 前端定向回归 | 新 helper／组件 19 项，连同既有站点／刷新回归 39 项通过，见前端实施报告 |
| 实施类型／lint | 完整应用与测试类型、完整 lint 通过；首次诊断与修正见下方 |
| 独立完整复核 | GO，唯一告警长度发现已修复；修复前 UTC24文件275项，修复后完整两套类型／lint 及相关UTC6文件56项通过；`review-*.log` |
| 实际 Electron 原生 | 首次实际执行 9/9 通过；`native-first.log`，样本 `case-ZjcUAx` |
| 原生环境 | Electron 43.4.0 / Node 24.18.1 / ABI 148 / SQLite 3.53.4 |
| 真实执行／GM 数据 | 修正测试网址后通过；`runtime-corrected.log`，隔离样本 `case-79NpyV` |
| 真实宽／窄 UI | 2/2 通过，8.5 秒；`ui-corrected.log`，四张截图均已人工检查 |
| 独立 oracle 来源 | 基线 Git 三文件一致，两条 SQL 含空白精确一致，original/oracle/candidate mapper AST body 一致且产品 mapper 整文件未改；`oracle-provenance.json` |
| 原有内容保护 | 1042 个基线源文件中 31 个属于本轮批准差异，核心保护文件不变；两处旧测试仅类型注解适配，所有原断言保持；`preservation-after-implementation.json` |
| 原 D 工作区 | HEAD `20ee62c`、62 项未提交状态与 SHA256 完全一致 |
| `pnpm test:all` | 首轮通过，263 文件 / 4305 项，全部 native/Electron 和23/23 UI；`test-all-first.log` |
| 最终真实执行 | 全量门重新执行修正后runtime，实际GM持久化通过；新native样本 `case-hWDWkF`、执行样本 `case-sRqUCD` |
| 覆盖率 | statements78.74%、branches72.79%、functions76.24%、lines81.93%，原门槛不变 |
| `pnpm build:check` | 通过；仅原有大chunk和运行时drizzle URL提示；`build-check.log` |
| 源稳定性 | 最终冻结的1227个非Trellis文件与45个独立复核包文件哈希不变，原D保持；`source-verification-after-all.json` |
| 旧测试类型适配 | 两份旧测试经TypeScript转译，输出与基线逐字相同；`old-test-type-only-proof.json` |

本地证据目录为 `algo-electron/tmp/a7b-user-script-lists-2026-12-04/`，四张 UI 截图在 `algo-electron/tmp/user-script-read-actions-ui/`。测试均使用新建合成数据，不访问用户资料或重新打开旧证据样本。宽窄截图确认说明换行不遮挡操作、存储选中状态保留、远程副本／取消可见。真实执行 smoke 通过实际 repository/service/runtime/catalog/bridge 和 preload，证明空 ID 行保留在服务缓存，正常相邻脚本读取 GM seed7 并持久化 proof42，空 ID 不获得执行／GM 权限。

## 初始诊断与修正

1. 后端首次 focused 从仓库根目录设置 Vitest `--root`，但测试中的 cwd 仍为根目录，基线文件读取得到 ENOENT，实际执行零测试。进入 `algo-electron/` 后同一读取套件 35/35 通过；测试断言未改。
2. 首次执行 smoke 在 navigation snapshot 得到空数组。测试 `@match` 误写带临时端口的主机，而既有严格 matcher 不允许 pattern 主机包含冒号；修正为合法 `http://127.0.0.1/*`，追加服务级端口匹配回归后真实执行通过。未改变产品 matcher，首轮 bundle／日志／样本 `case-lcOQdh` 保留。
3. 新组件测试两处 Testing Library `getByRole` 不支持 `exact`，改为锚定名称正则。既有 IPC metadata-only helper 的输入改为 `UserScriptRead`；既有站点 UI 的正常脚本 fixture 改用 `satisfies UserScriptRecord` 保留具体字符串推断。两处旧测试的正文和所有断言保持。
4. 首次真实 UI 两种尺寸均到达最后 create 步骤，定位器的部分名称同时匹配“安装脚本”和“关闭 安装脚本”。仅新增定位器设置 `exact: true`，原行为断言保持；首轮 trace／日志在 `ui-first-artifacts/` 和 `ui-first.log` 保留。
5. 独立复核发现新缺失 ID 告警直接记录原始名称，虽匹配设计示例，但未满足规范的有界 metadata 要求。仅该新增告警把名称预览限为 256 UTF16 单元，原始存储／读取名称不变；新增长名称回归验证一次告警、无空 ID child 查询及正常相邻脚本。此修正后的完整类型／lint／相关测试和全量门另行记录。

## 完成门与范围限定

[后端实施报告](./research/a7b-user-script-list-backend-implementation.md)和[前端实施报告](./research/a7b-user-script-list-frontend-implementation.md)均已冻结。[独立完整复核](./research/a7b-user-script-lists-check.md)、最终全量／构建已通过。正常提交／立即推送、特性 CI、受测 squash 树一致及精确集成 CI 尚待完成；后续在此记录结果。下一批物理删除的[研究](./research/a7c-user-script-delete-design.md)、[独立设计复核](./research/a7c-user-script-delete-design-review.md)和规范已GO，等待本批精确集成后激活。

显式投影保证限定 frozen030 的二十七列形状／顺序。真实非 NULL deleted_at 记录被排除，第三 decoder 使用单独标识的 materialization 接缝。UI 输入规则为 200 Unicode 码点与非空白，运行时 UTF16 规则及站点绑定规则保持独立。现有编译器在 per-script try 之前验证 ID 的顺序不变。无版本发布、schema／数据修复或阶段 3 归档；PR8 继续指向 dev 的草稿。

2026-12-04集成续记：work `ae4618d391b23f9bf04c57bb9d11707a2a5c328b` 正常提交／立即推送完整hooks通过。PR55特性CI `47328367555` 全通过（core10m29s／renderer2m46s），squash `2d04b2364ce8c0e541f8f5068a7d69128eaff1aa` 与受测树 `9539db912e831b9cf1539ef931645cf860a4fa71` 完全一致。精确合并提交PR8集成CI `47330133203` 全通过（core7m38s／renderer3m25s）。A7b验收完成，自动创建 `codex/drizzle-user-script-delete` 激活A7c；PR8仍OPEN/draft/base dev，阶段3继续进行。
