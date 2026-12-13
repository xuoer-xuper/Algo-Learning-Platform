# A7h GM 值读取验收

2026-12-08，基线 `30fdbaa53cb43b826ff67954cab5343cc5455be6`，分支 `codex/drizzle-user-script-value-reads`。A7g PR60及精确CI47988710581已通过。

**A7h 本地、正常钩子、特性 CI、受测合并树和精确集成 CI 全部通过，自动推进 A7i。**

范围仅get/list值读取、schema-derived真实可空ID、raw2时间及原JSON mapper；setter/delete及其他子表产品保持。详见[设计](./research/a7h-user-script-values-read-design.md)、[独立设计复核](./research/a7h-user-script-values-read-design-review.md)、[规范](../../spec/project/drizzle-user-script-values.md)。

- [x] helper/最小query与type替换、独立oracle/focused27、native10/13closed、runtimecaller3/3closed。
- [x] 完整2types/lint、独立whole-slice复核、串行native/all/UI/build。
- [x] 正常hooks/立即push、精确featureCI/受测squash树/精确integrationCI。

父证据在ignored `algo-electron/tmp/a7h-user-script-values-2026-12-08/`；基线1247源文件与原D62保护已保留。

## 核心实施与首次检查

核心4文件已冻结。focused首轮27/27、scoped lint与Prettier通过。core-source-audit核验原blob a2d6165da738c057516b3bd5b1c0999a07266504，30个无关顶层声明及原mapper原文保持，两wrapper仅initializer变化；oracle函数tokens及4份SQL精确相同，无新schema/helper依赖。完整类型、全范围独立复核、actualnative和最终门另记。

## 实际原生与运行时永久测试

运行时UTC首轮3/3，3个合成fixture保留且3句柄关闭。actual native首执行10/10，13句柄全部关闭，耗时1.044秒；Electron43.4.0/Node24.18.1/ABI148。覆盖raw/mapped六列、NULL/空身份、墓碑父、时间标量与诊断存储、绑定/异常对象、解析顺序、readonly/query_only、事务可见/连接替换、外加列边界及因果对照。

首条启动命令使用相对exe路径，Windows CreateProcess返回WinError2，尚未执行测试；记录于actual-native-first-launch-diagnostic.json，使用同一bundle及源码、绝对exe路径后通过，原诊断不覆盖。

## 独立全范围终审与源码冻结

[独立终审](./research/a7h-user-script-values-final-review.md)为FINAL_GO。完整生产/测试两套types和full lint通过；相关UTC12文件160项及显式Service1文件6项通过。首次UTC命令包含一个不存在的Service过滤名，实际数量按12文件记录，真实文件另行补测，未虚报。

唯一修正为新增native测试的get/all联合类型赋值TS2322，拆成保持各自签名的泛型包装，不改产品/断言；首错及前源保留。最终源码重bundle后actualnative10/10、13/13closed通过，完整类型/lint均复测通过。

冻结1252非Trellis源文件和12独立复核文件。仅7授权既有编辑与5新增；原D62项与HEAD保持。全12文件Prettier check通过，父串行all进行中。

## 本地最终门

- 首轮 `pnpm run test:all`：273文件、4820/4820项、全部native/Electron、UI23/23，475.692秒，exit0。
- 串行 `pnpm run build:check`：9.788秒，exit0，打包主进程外置原生依赖检查通过。
- 两门后1252源/12reviewed哈希稳定，原D62项及HEAD保持。正常hooks、立即push、精确feature/squash-tree/integration门待执行。
- A7i删除设计及draft spec已独立GO，直接通知/外层缓冲边界明确，当前无A7i产品激活。

## 最终集成身份

- Work `adba3b266d588716ba787bf3dfc3ee4822818890`；PR #61，feature CI `48019353308`。
- Squash `d76f8a1a57248333c0201f61d02376784f62fee1`，受测树 `850f4c89abd80cf707bed38820df2012e4475506` 完全一致。
- 主 PR8 精确合并提交 CI `48021066473` 两项 required jobs 通过。
- 正常提交及立即完整推送钩子通过；1252source/12reviewed和原D62保持。
- 前文待验收为历史检查点；从此精确合并提交启动A7i，Phase3/PR8继续开放。
