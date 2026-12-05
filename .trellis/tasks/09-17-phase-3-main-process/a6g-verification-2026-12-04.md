# A6g 站点列表验收记录

日期：2026-12-04（Asia/Shanghai）。基线：`fe63cc42953b4ebf4068aad4d94b9a51b260ec37`。
工作分支：`codex/drizzle-site-lists`。阶段 3 保持 `in_progress`。

## 交付边界

两条列表查询改为同一原生连接上的 Drizzle SELECT，保留全部十六列、三个原始时间字段、原排序、零绑定和原十三字段 mapper。列表、导出和 preload 读取类型承认已有 NULL ID；详情、创建、导入及各公共动作的输入类型不变。

凭据自动填充／捕获保留首个域名及登录规则匹配，NULL ID 在既有生命周期效果之后、Vault 调用之前终止，不转向后续站点，不扩大查询范围。Parser 保留显式和 URL adapter，仅阻止配置规则生成 NULL platform。脚本运行时只作读取类型适配。

站点管理、账户、脚本编辑三个界面保留全部行。站点／Cookie 动作使用原 1–200 Unicode 码点规则；脚本使用独立的非空字符串规则。无效动作有持久可访问说明，Cookie 结果按行关联，URL 登录入口仍可用，已有空脚本绑定保持选中且禁用。

规范：[Drizzle Site Lists](../../spec/project/drizzle-site-lists.md)。设计与复核见 [设计研究](./research/a6g-site-list-design.md)、[设计复核](./research/a6g-site-list-design-review.md)、[完整实现复核](./research/a6g-site-list-implementation-review.md)。

## 本地验证

本地证据根目录为 `algo-electron/tmp/a6g-site-lists-2026-12-04/`；临时库、日志和截图不提交。

| 检查 | 结果及证据 |
| --- | --- |
| 后端新旧调用方定向回归 | 18 文件 / 433 项通过，`../a6g-backend/focused.log` |
| 前端新旧组件及 ID 回归 | 3 文件 / 18 项通过；包括原凭据页面用例 |
| 独立复核完整应用／测试类型 | 两套通过，`review-typecheck.log`、`review-typecheck-tests.log` |
| 独立复核全项目 lint | 零警告通过，`review-lint.log` |
| 独立 UTC 定向回归 | 7 文件 / 89 项通过，`review-focused-utc.log` |
| 实际 Electron 新列表原生回归 | 修正测试准备后 10/10 通过，`native-corrected.log`；Electron43.4.0 / Node24.18.1 / modules148 / SQLite3.53.4 |
| 实际宽窄屏三界面检查 | 首轮 2/2 通过、禁用重试，`ui-first.log`；六张截图均经主代理检查，`ui-first-screenshots/` 和 `ui-visual-inspection.md` |
| `pnpm test:all` | 首轮完整门通过，254 文件 / 4147 项 Vitest、全部原生／Electron 测试、21/21 UI；`test-all-first.log` |
| 全量门其余项目 | 两套类型、lint、架构22、敏感文件、重复率、覆盖率、文档、打包、安全／性能及启动桥接均通过 |
| `pnpm build:check` | 通过，`build-check.log`；原有大 chunk 与运行时 drizzle URL 提示保留，无错误 |

`test:all` 包含完整 DB Vitest 集及所有 DB 原生入口，未重复执行同一 DB 子集。新用例共 89 项，旧测试正文和 oracle 未修改；仅 runner 增加新列表 DB/native 入口，Vitest 精确排除该原生入口，Playwright 自动发现两个新 UI 用例。无条件跳过或覆盖率放宽。

全量 Vitest 的 386.62 秒主要由既有 `resolve-upgrade.test.ts` 的 378.132 秒构成；新 IPC 文件为 6 项 / 41 ms。观察到长运行后核查了实际日志，没有改动测试或引入推测性优化。

## 原始失败及修正

1. 新消费者首轮 27/28：导出 IPC 测试的 trusted-sender double 缺少 `getShellWindowOwner`。仅补齐该 double，保留真实 handler、安全规则及所有断言；最终后端定向 433 项通过。
2. 新原生首轮 9/10：损坏 DDL 的准备阶段将 live-WAL 库反序列化到内存后执行 DROP，发生 `SQLITE_CANTOPEN`，候选查询尚未执行。仅改为在当次新建且校验过的 run 目录中，以 `wx` 写入每个目标的独立快照文件后打开；全部原查询和断言保留。更正后 10/10，通过全量门再次验证。

首轮 bundle、`native-first.log` 及 `case-Zp3sR6` 保留；修正后 `case-SrqQnO` 及全量运行 `case-97fyPw` 分别保留。没有打开或修改旧失败数据库以覆盖结论。详情见 [后端实施报告](./research/a6g-site-list-backend-implementation.md)。

## 来源与保护核验

- 原 SQL 和 mapper 从已接受的 `fe63cc4` 读取，Git blob 和 SHA256 保存在 `oracle-provenance.json`。两个查询和 mapper body 与独立 oracle 相符；这是一次性来源核对，不是源码字符串回归测试。
- 全量门前后 1037 个产品／测试／工作流／文档文件 SHA256 相同；独立复核的 32 个源文件也相同，见 `source-verification-after-all.json`。
- 原 D 盘工作树仍为 `20ee62c`，62 个未提交文件的状态及 SHA256 与初始快照完全相同，见 `preservation-after-implementation.json`。
- schema、冻结迁移、两条已接受的原生 seed、导入导出实现、输入 schema、依赖和工作流均未改。

## 已知范围与后续集成

显式十六列投影只保证冻结 030 结构；手动删除未消费的时间列仍可能使候选提前失败。匿名行的位置 key 不保证重排后的持久身份。NULL 行仍可导出且被现有导入跳过，不声称无损往返。Parser NULL platform 抑制属于明确接受的行为修正。

本记录提交时本地验收已通过，正常提交钩子、立即推送、特性 PR CI、squash 测试树一致和主 PR8 集成 CI 由主代理继续执行，具体编号在后续任务检查点记录。验证无误后按既定顺序推进 user-script。PR8 保持指向 dev 的草稿；本切片不发布版本、不归档阶段 3。

2026-12-04 集成续记：工作提交 `36efdfb` 通过正常提交／立即推送门（254 文件 / 4147 项、UI21）；PR53 特性 CI `47289373861` 通过（core9m56s、renderer3m4s），随后 squash 为 `bd64aa4`。合并树 `6b8865baeb7ccbcfbee43e3cbebb5288e9481718` 与受测树完全相同。精确合并提交的主 PR8 集成 CI `47290889425` 两项通过（core5m59s、renderer2m46s）。A6g 验收完成，自动推进 A7a；PR8 保持草稿／目标 dev，阶段 3 保持进行中。
