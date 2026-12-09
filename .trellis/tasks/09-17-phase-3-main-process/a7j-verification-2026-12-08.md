# A7j GM 值写入验收

基线 `233f57c1b32abb854af707fd92e73245d942643a`；原runtime blob `183a1c58df6dd2a6d059d7da25eeb657dae4c7a5`。前序A7i已精确集成验收。

**永久实现、独立终审和本地全量验收通过；正常钩子与精确远端验收待完成。**

仅identity SELECT/UPDATE/INSERT、2/3/6原始绑定、null身份空更新及原通知/cache/JSON/UUID顺序。详见[设计](./research/a7j-user-script-value-set-design.md)、[独立复核](./research/a7j-user-script-value-set-design-review.md)、[规范](../../spec/project/drizzle-user-script-value-set.md)。

- [x] helper/最小wrapper/oracle/focused/native/runtimecaller。
- [x] 独立FINAL_GO、完整2types/full lint、related/native/all/UI/build。
- [x] 正常hooks/立即push、精确featureCI/squash树/integrationCI。

父证据algo-electron/tmp/a7j-user-script-value-set-2026-12-08；基线1257source与原D62冻结。

## 永久实现与本地验收

仅迁移identity SELECT与普通UPDATE/INSERT，保留2/3/6原始绑定、原生结果、准备/两次ID读取/事件顺序，以及JSON/时钟/UUID位置。返回类型如实声明string|null；runtime产品不改。

独立旧wrapper/两个校验helper/6份SQL冻结；原有34个无关顶层语句保持，旧测试断言不改。

- [独立终审](./research/a7j-user-script-value-set-final-review.md)：FINAL_GO，完整两套类型、全lint和UTC相关回归通过。
- focused41/runtime11/native9，native连接74全关，related271项，all277文件4912项/UI23/build 全部通过；首轮all 519.865秒，串行build 22.439秒。
- 1262source/12reviewed稳定；原D62文件及HEAD保持；runner/4README与文档/格式检查通过。
- 首次诊断：独立检查首次命令编排在 shell 执行前出现 JavaScript 语法错误，未执行命令或修改文件；修正调用后继续。UTC 相关测试子进程 exit 0、17 文件 271 项通过，完整日志与 JSON 保存后，Python 控制台按 GBK 打印勾号失败，外层命令 exit 1；原始证据及单独诊断保留，后续命令显式使用 UTF-8，未重跑已通过的测试。产品测试、首轮全量及 UI 没有失败。
- 正常hooks/立即push、精确featureCI/受测squash树/精确PR8CI尚待完成。

## 最终集成验收

**A7j 全门验收通过。** Work `f4405a6a4093a27019836c8da9c01c6c889b72df`，PR #63 / feature CI `48046501965`；squash `e74aa625451345813c64fda34088daf48279ab29` 与受测树 `27dd4572bf3baaa73d7b05701b8901b1732f9153` 完全一致，精确 PR8 CI `48048458121` 通过。正常 hooks / 立即 push 和原 D62/HEAD 保持已核验；前文待验收为历史检查点。自动继续 A7k；Phase3/PR8 保持开放。
