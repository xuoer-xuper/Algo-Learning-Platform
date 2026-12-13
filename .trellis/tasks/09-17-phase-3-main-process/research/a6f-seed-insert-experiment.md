# A6f：内置站点 INSERT 的临时库对照

> 后续决定：维护者于 2026-12-02 回复“采纳”，已决定保留原生 `INSERT OR IGNORE`，2026-12-03 写入[执行计划](../implement.md)及[初始化规范](../../../spec/project/drizzle-site-seeding.md)。下文保留实验当时的建议与证据边界，不再作为待决事项。

**2026-12-02：验证完成，建议继续保留原生 `INSERT OR IGNORE`。** 在实际七站参数和冻结基线表上，三种写法的正常写入、回填、重复初始化及通知一致。但 `ON CONFLICT DO NOTHING` 不能替代原有的全部冲突处理：真实 `NOT NULL` 约束下的人为参数、额外 CHECK 和触发器都能产生区别，实际 Drizzle 写法还改变了列顺序及省略列的表达方式。

本报告只提出 INSERT 的处理建议，**没有把建议登记为维护者已批准的迁移决定**。正式代码未改，未提交、推送或发版。A6e 保留原生 UPDATE 的决定不变；两个站点列表和阶段 3 的其余工作仍未完成。独立结论见 [A6f 复核报告](./a6f-seed-insert-experiment-review.md)。

## 三组对照与来源

实验工作树为 `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`，基线提交为 `b4bb730976f2cf74eb2d23886ea59c07fff41537`。所有候选、脚本、运行包、日志和临时数据库均位于该树的忽略目录 `algo-electron/tmp/a6f-seed-insert-conflicts/`，没有写入 D 盘协作检出或用户数据库。

| 组别 | 实际执行的 INSERT | 用途 |
| --- | --- | --- |
| `native` | Git 原文 `INSERT OR IGNORE … VALUES (…)` | 原生参照 |
| `clause` | 只将句首改为 `INSERT`，句尾增加无目标 `ON CONFLICT DO NOTHING` | 单独观察冲突策略；十五列、十三个位置参数、字面值 `enabled=1` 和 `is_builtin=1` 均不变 |
| `drizzle` | 项目实际 `createDrizzleClient(db).insert(siteConfigs).values(...).onConflictDoNothing().prepare()` | 安装版本公开 API 的诊断；使用原始 SQL 占位符，绕过 Date 编码 |

`electron/db/repositories/site/builtins.ts` 来自 Git blob `65d8cb3de69bb518a78e17fb6ba92a4b429f511f`。派生的 `seed-service.ts` 保留整个七站服务主体，只换连接/时钟的测试入口及 INSERT 准备表达式；原生 UPDATE、两轮 JSON 序列化、准备顺序、逐站执行和结果短路读取都保持原文。通知使用项目真实的 `dataEvents.ts`，而非替身。程序仍不接收外部参数或用户导入内容。

每个临时库由 `drizzle/0000_baseline.sql` 全量初始化；其 Git blob 为 `62f7756966ab9416dadc19042cd4d3d24cc40b1f`。基线 `site_configs` 有 `NOT NULL`，**没有 CHECK**；额外的 UNIQUE 索引、CHECK、审计触发器、触发器写入表和 `deleted_at` 默认值均只用于标明的诊断，不代表产品原有表结构。实验不调用应用迁移/恢复流程，不能据此判断任意改表能通过正式启动校验。

Node 22.23.2 用于打包、启动器及类型检查；原生执行进程为已安装的 Electron 43.4.0（内含 Node 24.18.1、ABI 148），better-sqlite3 13.0.3、SQLite 3.53.4、Drizzle 0.45.4。连接启用 WAL、外键和 5000 ms busy timeout，观察到 `synchronous=NORMAL`。原生模块实际加载路径及 SHA-256 记入证据。

## 正常七站：三组观察一致

每轮有 10 个行为场景 × 3 种写法，共 30 条观察；另有 2 个列/default 场景 × 3 种写法，共 6 条观察。每个组合使用全新文件，失败与通知观察包含单独的只读连接。两次完整运行的 30 条行为和 6 条 SQL/default 观察分别逐项深度相等，不把计时纳入相等断言。

服务场景添加了只记录写入、不引入失败的 AFTER 审计触发器，用于核对每站先 INSERT 后 UPDATE；每次通知都保存另一连接已可见的行及写入记录。

- **空库：** 七站十六列的原始值和 SQLite 存储类型一致；通知七次，顺序为 Codeforces、AcWing、牛客、VJudge、PTA、洛谷、LeetCode.cn，每次通知时对应写入已提交。
- **重复初始化：** 三组均保持全部行值和时间不变；INSERT 因主键重复跳过，原生 UPDATE 仍命中七行并通知七次。实验没有把“值没变”误判为“没有 UPDATE 或通知”。
- **已有数据：** 旧内置行的空元数据被补齐，非空字段、停用状态、原时间与删除标记保留；占用内置 ID 的自定义行原样保留且不通知。此组共通知六次。
- **独立语句：** 纯重复主键，以及诊断 UNIQUE 索引下“不同 ID、相同 name”，三组均返回 `changes=0`，保留已有行，`lastInsertRowid` 保持该连接的前值。直接执行语句本身不通知。

## 冲突时：结果不是完全等价

| 输入/约束 | 原生 `OR IGNORE` | `clause` 和实际 `drizzle` |
| --- | --- | --- |
| 人工参数 `name=null`，基线真实 NOT NULL | 返回 `changes=0`，没有新行 | 同步抛 `SQLITE_CONSTRAINT_NOTNULL`，没有新行 |
| 重复主键，同时 `name=null` | 返回 `changes=0`，已有行不变 | 仍抛 `SQLITE_CONSTRAINT_NOTNULL`，不能因主键重复而忽略另一种约束 |
| 人工插入 VJudge；诊断 CHECK 排除该 ID | 返回 `changes=0` | 抛 `SQLITE_CONSTRAINT_CHECK` |
| 诊断 AFTER INSERT 触发器向额外 NOT NULL 表写 NULL，再写一条后续标记 | 外层 INSERT 返回 `changes=1`；站点和后续标记留下，NULL 写入被跳过 | 抛 `SQLITE_CONSTRAINT_NOTNULL`；当前站点插入、审计及后续标记均不留下 |

这两种错误码分别来自真实原生驱动，记录同时核对了返回对象、实际行、存储类型、触发器效果和通知。每个行为场景的 `clause` 与 `drizzle` 观察完全相同，说明上述行为差异由冲突策略本身即可重现，而非必须归因于 ORM 的列重排。

`name=null` 是直接调用语句时构造的参数，七站常量没有这个值。CHECK 和错误触发器是额外诊断表结构，不能写成“正常用户启动会丢站点”。本表只报告所安装版本在这些具体输入下的实测，不推断所有约束或所有触发器的行为。

## 第四站受阻：部分写入、通知和外层事务

用诊断 CHECK `id <> 'vjudge'` 只阻止七站顺序中的第四站，服务输入仍是 Git 中原有的七个常量。

| 执行边界 | 原生 `OR IGNORE` | 两个 `DO NOTHING` 组 |
| --- | --- | --- |
| 原服务的逐语句自动提交 | 跳过 VJudge，继续后三站；最终六行、六次已提交通知，正常返回 | 第四站抛 CHECK 错误并停止；前三行和三次已发送通知保留，后三站未执行 |
| 测试调用方用真实数据库事务，并由 `withDataChangeTransaction` 包住事务调用 | 六行提交后，只发一次合并通知 | 异常使调用方回滚；最终零行、零次通知 |

外层事务案例还在提交/回滚前读取写连接与独立只读连接：两组 DO NOTHING 的写连接当时有前三行，另一连接仍看不到这些未提交行，事件也尚未送出。原服务没有新增事务；上表第二行是显式测试调用方的行为，不是对真实启动包装方式的宣称。本轮未增加 COMMIT 故障或应用启动调用链实验。

## 实际 Drizzle 还有哪些表达差异

原生与 `clause` 都写十五列、绑定十三值、省略 `deleted_at`。实际 builder 按 schema 顺序写十六列：在中间将 `deleted_at` 显式写为 SQL `null`，十三个占位符仍存在，但登录元数据与 cookie、adapter、时间列的位置发生重排。`enabled` 和 `is_builtin` 仍是 SQL 字面值 `1`。这些是记录下来的实际 SQL，同时由原生驱动 verbose 回调捕获展开后的 INSERT；原始数值 `created_at=0` 也按 INTEGER 保存。

在冻结基线中，省略可空且无默认值的 `deleted_at` 与显式 NULL 产生相同值。诊断性地为该列增加 `DEFAULT 731` 后，原生和 `clause` 保存 731，实际 Drizzle 保存 NULL。这一对照隔离了 builder 的列表达差异，**不把新增默认值描述为现有产品契约**。

本轮没有穷举非法绑定值、getter 或更改后的表结构，也没有证明任意参数读取/报错顺序等价。实际 builder 是诊断候选，不是经过批准的全等实现。

## 耗时：七站初始化函数

每次运行分别测空库和七站完整库；各预热 6 组三种写法，再测 12 组。采用全部六种执行顺序，每种顺序在测量中出现两次。每组各用独立新库，完整库由原生服务预先填充，计时前完成 WAL checkpoint。计时包含两条语句准备、七站序列化、INSERT、原生 UPDATE 和通知函数；没有审计触发器或订阅者。

这里不是应用冷启动：不含建库、迁移、进程启动、其他服务或 UI；同一进程已执行过行为验证和预热。两轮结果如下，单位为毫秒。

| 场景 | 运行 | 原生中位数 | 仅改冲突子句中位数 | Drizzle 中位数 | 配对差值中位数：Drizzle − 原生 |
| --- | --- | ---: | ---: | ---: | ---: |
| 空库 | 第一轮 | 3.077 | 2.736 | 3.031 | +0.188 |
| 空库 | 第二轮 | 2.806 | 3.269 | 3.250 | +0.240 |
| 七站完整 | 第一轮 | 0.157 | 0.122 | 0.409 | +0.243 |
| 七站完整 | 第二轮 | 0.120 | 0.126 | 0.359 | +0.220 |

空库有明显波动，Drizzle 在 24 组中有 14 组较慢，不能据此宣称普遍快慢。七站完整时 24 组中有 22 组较慢；这次实现没有显示稳定的初始化收益。配对差值逐组计算，不能用两个中位数相减替代。本轮未单独拆测准备与复用成本。

## 质量检查、失败记录与复现

生产和测试两套完整 TypeScript 检查均纳入三份临时 TS 源文件，Node 22.23.2 / TypeScript 6.0.3 下通过。项目完整 ESLint 通过，但配置排除 `tmp/**`，因此这个结果不代表临时脚本通过 ESLint。临时 MJS 做语法检查，并由原生执行验证。

独立复核再次通过两套完整类型检查和项目 lint。`task.py validate` 通过，保留三条既有的历史上下文超长截断警告；`git diff --check` 通过，`algo-electron/` 的产品 diff 为空。阶段 3 仍为 `in_progress`。

首次运行 `build-LZiUDD/run-YZuEZT/` 在已有内置/自定义混合行的存储类型检查处失败。探针写成 `SELECT typeof(id) AS id … ORDER BY id`，按输出类型别名排序，未按实际 ID 排序。**仅**把这条观察查询改为 `ORDER BY site_configs.id`；候选 SQL、服务、数据期望和严格断言未改。旧包、其 `inputs/` 脚本快照及失败证据完整保留，没有把失败计为通过。该失败运行也关闭了全部 56 个连接。

修正后生成独立的 `build-kdWZzM/`，同一冻结程序包执行两次，每次新建 144 个数据库文件并关闭全部 288 个连接。两次 Node `spawnSync` 均等待 Electron 子进程真实退出，退出码均为 0，标准错误均为空；没有用 PowerShell 图形进程的启动返回值替代执行结果。每次执行前后均核对 142 个输入文件及程序包哈希。

以下路径相对于 `algo-electron/tmp/a6f-seed-insert-conflicts/`，SHA-256 如下：

| 证据 | SHA-256 |
| --- | --- |
| `provenance.json` | `1cc62f6c4cfc99e73e44fbc8f013681899c139c095e7ff116ded5b1063c1bc59` |
| 修正后的 `behavior.mjs` | `72e01d57db07cb2704134f1f4d022d040c8a492c57f43ef788c33df17e375771` |
| `build-LZiUDD/run-YZuEZT/evidence.json`（首次失败） | `f65bc68ecd18194f54d261312f7f881e9bf0cb8dc47280ea2e5e1e2f828bd8bd` |
| `build-kdWZzM/bundle.mjs` | `5d76f2b6983f460523a2ab11749c4668e339ed8887da165dd67e79d7e48319bd` |
| `build-kdWZzM/freeze.json` | `0d8dc2301b4a6020064af680607a023b9187b64f72a2b00a475ec41a7a1b5b2b` |
| `build-kdWZzM/run-GfCC6i/evidence.json`（第一轮 PASS） | `c3f3dc50a135f9238f5dbd18901bea8b1400b02f238f978e350da1921fa1eda8` |
| `build-kdWZzM/run-nYaA1v/evidence.json`（第二轮 PASS） | `b62fbf2dd93465c01e8d9f3b850a5f8d002ed298d092fc9239876d622f5124ad` |

真实退出记录分别在 `build-kdWZzM/host-POgQtk/process.json` 和 `host-UcyFuY/process.json`。冻结目录 `inputs/` 保存本轮源码和检查日志，`meta.json` 保存打包依赖列表。实验文件没有加入 Git；提交本文档本身不会把这些本地证据上传。

复现时在上述工作树的 `algo-electron/` 使用 Node 22.23.2，先分别对 `tmp/a6f-seed-insert-conflicts/tsconfig.production.json`、`tsconfig.tests.json` 执行 `node node_modules/typescript/bin/tsc --noEmit --pretty false -p <配置>`，再执行项目 lint。候选输入保持哈希一致时，可运行 `node tmp/a6f-seed-insert-conflicts/launch.mjs tmp/a6f-seed-insert-conflicts/build-kdWZzM`；它通过 Electron 的 `ELECTRON_RUN_AS_NODE=1` 模式创建全新运行目录。需要重新打包时运行同目录的 `build.mjs`，脚本核对 Git 来源、完整类型检查/lint 日志和候选哈希，再输出新的包目录。不要手工打开或复用旧实验数据库。
