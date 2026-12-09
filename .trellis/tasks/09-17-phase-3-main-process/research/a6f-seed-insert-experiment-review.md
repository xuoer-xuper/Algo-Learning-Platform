# A6f 独立复核：建议保留种子 INSERT OR IGNORE

> 后续决定：维护者于 2026-12-02 采纳本建议，2026-12-03 在[执行计划](../implement.md)和[初始化规范](../../../spec/project/drizzle-site-seeding.md)登记保留原生 INSERT。以下是决定前的独立复核记录，原始实验结论与局限保持不变。

**2026-12-02：实验记录与结论通过独立复核，建议继续保留原生 `INSERT OR IGNORE`。** 正常七站数据一致，不能证明两类冲突语法全等。只改冲突子句就能重现已测的 NOT NULL、CHECK、触发器、部分提交和外层事务差异；实际 Drizzle builder 还改变列顺序及省略列的表达。本复核没有批准产品替换，也没有代替维护者登记最终保留决定。

本次独立工作读取源码、检查脚本和主代理留下的原始运行证据，重新计算哈希与统计，并独立执行完整类型检查和项目 lint。**没有再次执行原生数据库实验，没有打开任何留存数据库。** A6e 的原生 UPDATE 决定继续有效；两项列表查询和阶段 3 其余工作仍在本范围之外。

## 来源、三组对照和执行记录

路径均相对于工作树 `C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform`。实验目录为 `algo-electron/tmp/a6f-seed-insert-conflicts/`。

- 当前 Git HEAD 为 `b4bb730976f2cf74eb2d23886ea59c07fff41537`。`builtins.ts` 与该提交内容一致。独立逐字核对 `seed-service.ts` 从 `BuiltinSiteSeed` 声明开始的整个主体，反向替换 `prepareFixtureInsert(db)` 后与 Git 原文完全相同。只有连接/时钟测试入口和 INSERT 准备表达式不同；原生 UPDATE、常量、两轮 JSON 序列化、先 INSERT 后 UPDATE、两次执行之后才读取 `changes` 的顺序保留。
- `native` SQL 来自原文；`clause` 只移除 `OR IGNORE` 并添加无目标 `ON CONFLICT DO NOTHING`，十五个目标列、十三个位置参数和两个字面量 1 保留。`drizzle` 确实使用项目客户端、schema 和已安装的公开 builder；打包包含真实 `better-sqlite3/session.js`，该适配器最终调用驱动 `run(...params)`。原始 SQL 占位符绕过时间 Date 编码，结果仍来自驱动。
- 基线 SQL 与 Git 内容一致。`site_configs` 包含 NOT NULL，没有 CHECK；`deleted_at` 可空且无默认值。所有额外 CHECK、UNIQUE、审计触发器、错误触发器、额外表和 DEFAULT 均为诊断。没有以这些改表证明任意 DDL 可通过正式启动校验。
- 校验通过的冻结包为 `build-kdWZzM/bundle.mjs`，SHA-256 是 `5d76f2b6983f460523a2ab11749c4668e339ed8887da165dd67e79d7e48319bd`。142 个清单输入与当前文件哈希逐项一致；`freeze.json` 的 SHA-256 是 `0d8dc2301b4a6020064af680607a023b9187b64f72a2b00a475ec41a7a1b5b2b`。
- `run-GfCC6i/evidence.json` 和 `run-nYaA1v/evidence.json` 均记为 PASS。每轮 30 条行为观察和 6 条 SQL/default 观察；两轮之间相应观察逐项深度相等。这不表示单轮原生与候选在所有场景相等。每轮记录 144 个独立新库、288 个连接，结束时剩余打开连接为 0、关闭错误为空。
- `host-POgQtk/process.json` 和 `host-UcyFuY/process.json` 的子进程退出码均为 0，信号、启动错误为空，标准错误为空，标准输出指向对应运行目录。启动器是 Node 22.23.2 的 `spawnSync`；实际数据库进程是 Electron 43.4.0 / Node 24.18.1 / ABI 148，使用 better-sqlite3 13.0.3、SQLite 3.53.4、Drizzle 0.45.4。WAL、外键、5000 ms busy timeout 与记录一致，`synchronous=1`。这不是只观察 PowerShell 启动成功。

## 行为结论与适用范围

正常七站、重复初始化和旧内置/自定义冲突行的观察支持主报告。三组十六列结果与存储类型一致。重复初始化仍执行原生 UPDATE 并通知七次；已有自定义行原样保留且不通知。审计触发器及真实事件模块的订阅者保存写入次序和通知时另一连接可见的 ID，监听器读取失败会独立使检查失败，不能被订阅者隔离机制吞掉。

独立核对的差异如下：

| 已测场景 | 原生 `OR IGNORE` | 两个 `DO NOTHING` 组 |
| --- | --- | --- |
| 人工 `name=null`，基线 NOT NULL | 成功返回 `changes=0`，无新行 | `SQLITE_CONSTRAINT_NOTNULL`，无新行 |
| 人工重复主键且 `name=null` | `changes=0`，原行不变 | 仍报 NOT NULL，原行不变 |
| 诊断 CHECK 阻止第四站，服务自动提交 | 继续处理其余站点，六行、六次通知 | 第四站中止，前三行和三次通知保留 |
| 同样 CHECK，显式测试调用方事务与事件作用域 | 六行提交后一次通知 | 异常回滚，零行、零次通知 |
| 诊断 AFTER 触发器内部写 NULL，再写后续标记 | 站点插入成功、`changes=1`，NULL 写入被忽略，后续标记留下 | NOT NULL 异常，当前站点和触发器效果不保留 |
| 诊断 `deleted_at DEFAULT 731` | 省略该列，保存 731 | `clause` 仍保存 731；实际 builder 显式写 NULL |

原生与 `clause` 在纯主键冲突和诊断 UNIQUE 冲突下均返回 `changes=0`，`lastInsertRowid` 保持连接前值。各行为场景中，`clause` 与实际 builder 的观察一致；因此这些约束处理差异不需要列重排才能发生。DEFAULT 对照则明确区分仅换子句与 builder 的列行为。

这些实验没有把异常参数说成用户输入。七站服务无参数，真实种子常量没有 NULL name；CHECK 和错误触发器也不是冻结表原有结构。外层事务由测试调用方显式添加，原启动服务没有新增事务。本轮没有覆盖应用完整启动、真实 COMMIT 故障、任意绑定容器/非法值或任意 DDL；不从本次 PASS 推导上述等价性。服务返回值、实际行、事件与驱动错误均有各自断言，差异场景另要求原生与子句对照不相等。

## 计时复核

独立重新计算原始纳秒数据。每个数据状态先预热 6 组，再测 12 组；每组使用三个独立库，六种执行顺序各出现两次，每种写法在每个顺序位置各出现四次。完整库由原生服务提前填充，计时前执行 WAL checkpoint。计时期间无审计触发器或订阅者，包含七站同步函数的准备、序列化、两条写语句和通知调用，不包含建库、进程启动、迁移、其他服务或 UI。

- 七站完整：两轮 Drizzle 减原生的配对差值中位数分别为 **+0.24265 ms、+0.21995 ms**；24 组中 22 组较慢。
- 空库：两轮配对差值中位数分别为 **+0.1876 ms、+0.2404 ms**；24 组中 14 组较慢，样本波动明显。
- 主报告各写法中位数及三位小数舍入正确。配对差值按同组相减后求中位数，没有用两个中位数之差代替。数据支持“未显示稳定收益”，不支持整个应用启动或普遍性能结论，也不能据此分离准备与执行成本。

## 首次失败与修正

首次 `build-LZiUDD/run-YZuEZT/` 确为 FAIL，停在 `service-backfill-and-custom-collision` 的原生组。旧观察查询把 `typeof(id)` 别名为 `id` 后又使用 `ORDER BY id`，导致类型结果没有按实际 ID 对齐；这解释了不同元数据类型行的错位。

独立对比两个包的 `inputs/`：唯一不同文件是 `behavior.mjs`，唯一变化是该观察查询改为 `ORDER BY site_configs.id`。候选、服务、数据期望和严格断言未变。旧包哈希及失败记录已核对，失败时 56 个连接全部关闭；不把这轮失败计入通过次数。

复核自己的首轮只读审计也曾因路径比较失败：TypeScript 返回斜杠形式的绝对文件名，审计脚本用 Windows 反斜杠形式做字符串成员比较。规范化两侧路径后完整审计通过，记录为 `review-audit-first.log` 和 `review-evidence-audit.json`。这不涉及实验脚本、断言、库文件或产品修改。

## 检查与发现

独立运行 Node 22.23.2 下的生产和测试完整 TypeScript 检查，以及项目完整 ESLint，均退出 0。临时配置保留原项目全部入口和 reference，再加入 `typed.ts`、`seed-service.ts`、`baseline-sql.ts`：解析后的生产入口由 478 增至 481，测试入口由 315 增至 318，均保留 `strict=true`。这些数字是配置入口数量，不是传递依赖总数。ESLint 默认排除 `tmp/**`，不能宣称它检查了临时脚本。

日志为 `review-production.log`、`review-tests.log`、`review-lint.log`。独立证据审计核对来源、哈希、两轮观察、退出和关闭状态、采样次序及统计，结果保存在 `review-evidence-audit.json`。没有重跑数据库、全套产品测试、UI 或构建；本次只评估临时实验，产品目录相对 HEAD 的 diff 为空。

发现并请主代理修正一处任务记录措辞：原句“每轮 30 条行为观察和 6 条 SQL/default 观察逐项相等”可能误解为三种写法全等，现明确为“两轮之间相应的……分别逐项相等”。主报告已正确区分真实基线、人工参数和诊断 DDL，未发现其余阻断项。

最终保留/迁移策略仍是维护者决策，本报告不把建议自动登记为已采纳，也不授权实现、提交、推送、合并或发版。若采纳保留建议，应在阶段迁移清单明确记录这条原生语句的例外及本证据，避免以后为了清零裸 SQL 再次进行不等价替换。
