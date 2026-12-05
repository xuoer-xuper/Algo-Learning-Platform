# A7a 用户脚本点查验收记录

日期：2026-12-04（Asia/Shanghai）。本批从已验收的 `bd64aa4` 起步，迁移三条点查 SELECT 及 legacy 包装函数。阶段 3 保持进行中。

## 变更边界

使用既有连接和公共 Drizzle API，按 schema 顺序投影完整二十七列并保留三列原始时间。原 mapper body 不变，三个标志仍严格比较数值 1，JSON 不解析。三条查询仍为原生 1／1／2 参数，无新增排序、LIMIT、时钟、事务或写入。

按身份查询如实返回已存在的 NULL ID；按 ID 等值查询保留数据库返回的字符串，只对不可能的 NULL 结果抛出明确不变量错误。列表、写入、运行时、公共输入和 shared/preload/renderer 保持本批之前的行为，列表仅增加编译器所需的 `map<UserScript>` 类型参数。

## 已完成验证

| 检查 | 结果与证据 |
| --- | --- |
| 实施代理定向回归 | 12 文件 / 121 项通过，包含新增读取 50、调用方 9；`../a7a-backend/focused-final.log` |
| 实施代理完整应用／测试类型 | 两套通过；首次应用类型的两项重载推断错误及修正均保留 |
| 实际 Electron 新点查原生测试 | 首次实际执行 12/12 通过，无失败或跳过；`native-first-node.log` |
| 独立完整复核 | 无发现／无需修正；完整应用与测试类型、全项目 lint、UTC 12 文件 / 121 项通过；`review-*.log` 与独立报告 |
| 原生环境 | Electron 43.4.0 / Node 24.18.1 / ABI 148 / SQLite 3.53.4，`case-48Wymi` |
| 独立 oracle 来源 | 从 `bd64aa4` 保存三个源文件 Git blob／SHA256，三条 SQL 与两份 mapper body 核对一致；`oracle-provenance.json` |
| 原有内容保护 | 1037 个基线文件中仅 9 个已批准文件变化；旧测试正文、schema、历史迁移、输入、runtime、mutation、依赖和工作流保持；`preservation-after-implementation.json` |
| `pnpm test:all` | 首轮通过，256 文件 / 4206 项、全部 DB/native/Electron 测试、21/21 UI；`test-all-first.log` |
| `pnpm build:check` | 通过；仅保留原有大 chunk 和运行时 drizzle URL 提示；`build-check.log` |
| 全量源稳定性 | 1042 个源文件与 14 个独立复核文件 SHA256 不变，原 D 状态／内容不变；`source-verification-after-all.json` |
| 原 D 工作区 | HEAD `20ee62c`、62 项未提交文件状态与 SHA256 相同；`original-d-preservation.json` |

本地证据目录为 `algo-electron/tmp/a7a-user-script-detail-2026-12-04/`，表内未另标目录的文件均在其中。原生库均为新建合成样本；保留的旧样本未被重新打开或改写。

## 初始诊断与修正

首次完整应用类型检查遇到设计评审预见的两项重载推断错误：列表直接传 mapper 时推断为可空读数组。仅增加已许可的 `map<UserScript>` 类型参数，原列表 SQL、mapper body 和运行时行为不变。详见 [实施报告](./research/a7a-user-script-detail-implementation.md)。

主代理首次直接从 PowerShell 启动 GUI 可执行文件返回 0 但日志为空，未计为测试执行或通过。随后使用 Node `spawnSync`、隐藏窗口及同一 bundle 收集到首次实际 12 项测试全部通过的证据。没有因该调用方式调整测试断言。

## 完成门与范围限定

[独立完整复核](./research/a7a-user-script-detail-check.md)已通过，14 个复核文件哈希已记录。串行全量／构建均已通过。全量门包含两套类型、lint、架构、敏感文件、重复率、覆盖率、文档、打包、性能、全部 DB 原生、Electron 与 UI；未重复执行相同 DB 子集。全量新原生样本为 `case-6ekQDp`，12/12 再次通过。正常提交钩子、立即推送、特性 CI、squash 树一致及精确合并提交的集成 CI 尚待完成，后续在此记录具体结果。DB 定向入口已补齐两套新 focused、一个 native，以及此前未列入的两套既有 identity 测试；原生入口精确排除于 Vitest。

显式投影的保证限定 frozen030 的二十七列形状和顺序，任意改动 DDL 可能改变属性或准备阶段错误。真实查询均排除非 NULL deleted_at；第三列 decoder 和按 ID 不可能 NULL 的证明使用独立标识的控制接缝，不冒充可达查询结果。列表与运行时／导入／更新的可空处理留待 A7b。PR8 仍为指向 dev 的草稿；本批不发版、不归档阶段 3。

2026-12-04 集成续记：工作提交 `fdc7149` 通过正常 hooks 与立即推送的 test:ci。首次 SSH 远端关闭返回141，确认远端分支未建立；同一提交采用单命令 SSH 保活重试，完整钩子再次通过并上传成功。PR54 特性 CI `47300927609` 通过（core10m5s、renderer2m58s），随后 squash `82d44df`，受测树 `9378f5b43ebcf00acd4ac50638baf6f7cce22b2b` 完全一致。精确合并提交的 PR8 集成 CI `47302591057` 两项通过（core10m13s、renderer3m7s）。A7a 验收完成，创建 `codex/drizzle-user-script-lists` 自动激活 A7b；PR8 保持 OPEN/draft/base dev，阶段3未归档。
