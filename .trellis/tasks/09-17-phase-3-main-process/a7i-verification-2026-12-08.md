# A7i GM 值删除验收

基线 `d76f8a1a57248333c0201f61d02376784f62fee1`；原runtime blob `584427372af6b247dbda2e9191aa60461bac5fbe`。前序A7h已精确集成验收。

**A7i 本地、正常钩子、特性 CI、受测合并树和精确集成 CI 全部通过，自动推进 A7j。**

仅单条DELETE、两个原始绑定、native result/两次changes和事件/缓存顺序；详见[设计](./research/a7i-user-script-value-delete-design.md)、[独立设计复核](./research/a7i-user-script-value-delete-design-review.md)、[规范](../../spec/project/drizzle-user-script-value-delete.md)。

- [x] helper/最小wrapper/oracle/focused34/native8/runtime6。
- [x] 独立FINAL_GO、完整2types/full lint/UTC201、native8、all4860/UI23/build。
- [x] 正常hooks/立即push、精确featureCI/squash树/integrationCI。

父证据algo-electron/tmp/a7i-user-script-value-delete-2026-12-08；基线1252source与原D62冻结。

## 永久实现与首轮证据

仅新增公开 Drizzle DELETE helper 并替换原仓库 initializer/import，保留两个原始绑定、原生 RunResult、两次 changes 读取和事件顺序。来源审计确认 33 个无关顶层声明未改，oracle 的两份 SQL 与完整旧函数独立冻结。

- focused 34/34、scoped lint、格式化及来源审计通过。
- 首次 focused 为 33 pass/1 fail：新增测试误认为 safeIntegers 模式下 changes 是 bigint。已依据安装版本原生 statement.cpp 确认 changes 为 number、lastInsertRowid 随模式变化，仅修正新增测试预期后通过。首错 core-focused-01.log 和来源哈希完整保留，产品及旧断言不变。
- 实际 Electron 43.4.0 / Node 24.18.1 / ABI 148：native 8/8，74/74 连接关闭，actual-native-first.json，0.932 秒；样本保留在 tmp/user-script-value-delete-native/run-dyglSx。
- 实际 runtime+repository 的 UTC Vitest 6/6、6/6 连接关闭，包含直接同步通知与外层事务延迟通知，generation 不变。
- runner 的 focused/native 注册和 native 精确排除、四份 README 完成；Documentation checks passed。
- 完整独立检查已启动，父仍需串行 all/UI/build、正常 hooks/立即 push 及精确远端验收。

## 独立终审与本地最终门

[独立终审](./research/a7i-user-script-value-delete-final-review.md)为 FINAL_GO，无需修正；两套完整类型、全 lint、UTC 12 文件/201 项首轮通过，12 个复核源码 SHA256 保持。

- 首轮 `pnpm run test:all`：275 文件、4860/4860 项，全部 native/Electron 与 UI23/23 通过，579.581 秒，exit0。
- 串行 `pnpm run build:check`：17.488 秒，exit0。
- 1257 源/12 reviewed、精确授权文件范围与原 D62/HEAD 检查通过，格式化已核对。
- 正常 hooks/立即 push、精确 feature CI、受测 squash tree 和 PR8 integration CI 仍待完成。

## 最终集成身份

- Work `ff6d9cf50792b37708d6cbeda4cd83550b95c832`；PR #62，feature CI `48034834419`。
- Squash `233f57c1b32abb854af707fd92e73245d942643a`，受测树 `89136edd17e504f24c545a04934a194ee242de7c` 完全一致。
- 主 PR8 精确合并提交 CI `48036493575` 两项 required jobs 通过。
- 正常提交及立即完整推送钩子通过；1257source/12reviewed和原D62保持。
- 前文待验收为历史检查点；从此精确合并提交启动A7j，Phase3/PR8继续开放。

首次推送UI两项失败（daily wide/normal drag），核心4860与Electron通过；首错trace和日志完整保存。独立检查确认drag混入另一条未按键输入并触发正常capture-loss取消，输入来源未定；daily根因未定。被动daily2/2与未修改原件3/3通过后，同SHA完整正常钩子重试通过，未修改源码/断言/超时/重试配置。见[独立诊断](./research/a7i-prepush-ui-review.md)。
