# A7d 用户脚本创建迁移验收记录

2026-12-05，Asia/Shanghai；2026-12-06补记。**本地、正常提交／推送、特性与精确集成 CI 全部通过，A7d 已验收。**

## 基线与授权

维护者持续授权按序完成实现、独立复核、测试、正常提交、立即推送和合并，验证无误后推进下一项。A7c 已经通过 PR56 的特性 CI47502733448，squash 为 `64a47e3860f223efeacf87f77ae5394d71934109`，与受测树 `4dd04bfbee0cb30061cb9e8bdbf28e894cd88075` 一致；主 PR8 在该精确提交的 CI47503619461 通过。

A7d 分支为 `codex/drizzle-user-script-create`，从该已验收提交创建。工作区为 C 盘既有 release-2-0-1 worktree；原 D 盘 HEAD `20ee62cbde74592735bc9c14ac5cbccdb2d1494e` 及62项未提交内容保持。PR8 仍是 base dev 的草稿，阶段3保持 in_progress。

## 实施决定与证据

[设计](./research/a7d-user-script-create-design.md)、[独立设计复核](./research/a7d-user-script-create-design-review.md)、[实际可行性证明](./research/a7d-user-script-create-feasibility.md)和[独立最终证据复核](./research/a7d-user-script-create-feasibility-review.md)共同支持有界 IMPLEMENTATION GO。最终复核报告21,866字节，SHA256 `8c721e910691127295ecdee983d9510c068ff4e36d9750789757c7416dcc651f`。

实际 Electron43.4.0／Node24.18.1／ABI148／SQLite3.53.4：96组原生、32组受控接缝、12组负对照、4组限定 DDL 通过；239连接全部关闭，10份冻结源哈希稳定。完整临时生产／测试严格程序与 typed lint 通过。第二次实际运行约187.5秒，使用新样本 `run-g9zpvo`，没有重开首轮数据库。

父代理与独立复核接受非高频创建路径的已披露成本：构造约0.288–0.504ms，原约0.023–0.053ms；trigger执行计划增加27列临时记录，无trigger有额外coroutine及guarded FK路径。EXPLAIN只证明指令生成，不证明每条路径均执行。small／4MiB／8MiB实验使用文件库 DELETE-journal、自提交和no-op emit callback，不包括真实事件总线、生产 WAL 安装事务或峰值内存，不能据此声称性能相同或无限大小等价。

## 永久产品边界

仅新增 `electron/db/repositories/userScript/create.ts`，并在 `mutations.ts` 新增import和替换createScript的一处prepare/run表达式。公共单行CTE按原顺序承载26个原始绑定，typed INSERT SELECT写27列，deleted_at使用literal NULL。原getDb／UUID／clock、namespace第二读取、identity和自动更新推导、准备语句及随后字段求值均保持。

helper原样返回native RunResult；service完全忽略结果，每次run未抛错时通知scripts并返回捕获的UUID，包含诊断IGNORE0。真实installer仍先准备或复用文件，再在既有事务中创建parent、写resources和state；原新文件／复用文件／源文件清理、实际COMMIT和stage／refresh顺序保持。其他写入、schema、输入、UI和依赖未变。

执行合同已写入 [创建规范](../../spec/project/drizzle-user-script-create.md)，data-refresh仅增加该既有IGNORE窄例外。父代理的永久Git／AST核验通过：独立oracle完整旧wrapper和原SQL精确，产品helper与已接受候选相同（比较时只忽略新说明注释），产品wrapper相同，其他top-level statement和既有import保持。1232基线文件只有7个授权既有文件变化，原D62项及状态／哈希保持。

## 最终门

- [x] 永久focused首轮108项／1文件通过；相关旧UTC20文件292项通过，生产完整类型检查通过。
- [x] 实际installer／registeredIPC首轮32项通过，包含新／复用文件的parent、resource、state及真正COMMIT失败，源文件保留、cleanup错误优先级、两种IGNORE、local／remote导入和stage／refresh；首次样本run-RMNvbU保留。
- [x] 独立完整生产／测试类型与full lint首轮通过，组合UTC22文件432项通过；native测试修正后的完整测试类型与scoped lint也通过。
- [x] 父代理首次永久actualnative14组全部通过（3.76秒，无skip），实际Electron43.4.0／Node24.18.1／ABI148／SQLite3.53.4；新样本case-9P758L保留，143连接全部关闭，4份执行源码哈希稳定。
- [x] 独立完整实现复核GO，唯一修正为新native冲突样本的隔离与具体错误码；完整两套类型、full lint、组合432及修正后检查均通过。12份复核包文件SHA与1237非Trellis源冻结一致。
- [x] 首轮test:all267文件4532项、全部native／Electron和UI23通过（617秒）；build:check通过（14.06秒）。覆盖率statement78.78%、branch72.86%、function76.26%、line81.96%；构建仅保留既有chunk／drizzle URL／plugin timing提示。1237非Trellis和12复核文件稳定，原D62保持。
- [x] work `8e7d0b13a884251c53c2fd73b0a7c2e9105642bc` 正常hooks提交并立即push，完整test:ci通过；PR57特性CI47525537148通过。
- [x] squash `c86143db4d4ad6ec91834571beaf78de89adbd90` 与受测树 `c0478a6c9ccd079fe0ec7b0001dfdde8f52e18b0` 一致，主PR8精确合并提交CI47527343796通过。

## 保留诊断

隔离可行性首次180秒超时，没有最终结果，不能计为通过。首轮bundle／冻结源／空日志和 `run-b7kKsU` 均保留，只读目录元数据不证明8MiB写入完成。后续仅增加计时区外的有界进度／检查点；独立评审发现新增finally前日志可能阻断关库，删除该marker后finally恢复原文。SQL、矩阵和计时样本不变，以600秒总上限在新样本完成。

永久来源检查首次因新增helper说明注释与候选printer输出不同而报错，检查器仅为helper比较增加removeComments；wrapper及SQL仍精确比较。第二次调用从错误cwd启动导致Git路径错误，随后检查器从自身路径解析包目录，核验通过。父代理提前运行docs检查时两个新测试文件尚未写入，记为准备阶段诊断，文件就绪后的docs检查通过；这些诊断均没有修改产品行为或弱化测试。

忽略证据目录：`algo-electron/tmp/a7d-user-script-create-2026-12-05/`；可行性源与原始样本另保留在 `algo-electron/tmp/a7d-user-script-create-feasibility/`。首轮错误与后续结果分开保存，不以复测覆盖。

原生测试作者第一次完整测试类型检查指出lifecycle诊断用例的RawValues含unknown不能直接传typed run，修正为明确的Reflect.apply诊断调用，随后完整测试类型与scoped lint通过；自查将不存在的enabled CHECK预期改为实际auto_update_enabled CHECK，并去掉负对照中不需要的ignore_check_constraints。上述均在首次实际native运行之前，未改产品或旧测试。

独立复核发现永久native的primary冲突样本同时重复canonical身份，且只断言失败，可能由UNIQUE先触发而漏掉PRIMARYKEY独立路径。复核仅修改新测试的该样本为不同namespace／identity并分别断言PRIMARYKEY与UNIQUE错误码；产品不变。首轮14通过保留为修正前证据，修正后的新样本case-EgWlMs原生14/14通过（3.184秒、143连接全关），源码哈希3cb63880835bcd3d023da5d95400fd8129ed294c0449db1b0ba4e6bfd7eaefc9稳定；四个执行源不变，随后重新冻结。

提交格式预检发现mutations.ts的314处CRLF会由正常pre-commit转为LF。独立复核验证9603→9289字节完全等于CRLF替换，规范化后Git内容／完整AST和SQL不变。首轮all通过后执行这唯一换行归一，原manifest分别另存-before-newlines.json，newline-transition.json记录旧SHA3177dcd→新SHAc19826a；随后来源保护检查及build通过。没有产品语义修改或绕过正常钩子。

独立最终实现复核（含换行批准附录）SHA256 `bfba3dd200f895ff70531240c71ecff0fa7aa4fca2879c5c2402fe93ec0f69d0`。A7e独立源码设计复核仅为有界FEASIBILITY GO，SHA256 `b4e1707301c39eaa11224110d04fea0affcfbb26d8ff33cf7e1781c92b8fc22a`；草案已纳入三条调用／约束澄清，尚无候选或产品激活。提交前docs、任务context、diff检查及来源保护全部通过。

## 集成完成与后续

PR57两项必需检查均通过（core8m1s、renderer3m9s），随后以受测head匹配条件正常squash。PR8在精确合并提交上两项必需检查通过（core10m29s、renderer2m50s）；手动发布／打包验收任务未申请。合并父提交仍是64a47e3，树与本地全量及特性CI受测树相同。1237非Trellis源、12复核文件及原D62项再次核验稳定。

从c86143d创建 `codex/drizzle-user-script-update`，继续A7e普通动态UPDATE的隔离可行性。其独立源码复核仅允许有界证明；临时候选两套严格编译首轮通过，临时依赖注入类型的lint诊断与修正保留，尚待完整probe和实际原生／成本证据，不是产品GO。阶段3仍in_progress，PR8保持draft/base dev，无发版。
