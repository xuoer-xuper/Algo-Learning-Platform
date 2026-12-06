# A7e 用户脚本普通动态更新验收记录

2026-12-06，Asia/Shanghai。**有界可行性、独立完整复核、本地全部门、正常提交推送与远端精确集成均已完成。**

## 基线和授权

维护者持续授权按序实现、独立复核、测试、正常提交、立即推送和合并，完成精确集成后继续下一项。A7d已通过PR57／work8e7d0b13a884251c53c2fd73b0a7c2e9105642bc、特性CI47525537148；squashc86143db4d4ad6ec91834571beaf78de89adbd90与受测树c0478a6c9ccd079fe0ec7b0001dfdde8f52e18b0一致，精确PR8CI47527343796通过。

当前分支 `codex/drizzle-user-script-update` 从该合并提交创建，使用C盘既有worktree。原D盘HEAD20ee62cbde74592735bc9c14ac5cbccdb2d1494e和62项未提交内容保持。阶段3仍in_progress，PR8仍draft/base dev，无发版。

## 实施决定

[设计](./research/a7e-user-script-update-design.md)、[源码评审](./research/a7e-user-script-update-design-review.md)、[实际证明](./research/a7e-user-script-update-feasibility.md)和[独立最终证据复核](./research/a7e-user-script-update-feasibility-review.md)支持普通updateScript的有界IMPLEMENTATION GO。父代理在证据与报告落地后固化[执行规范](../../spec/project/drizzle-user-script-update.md)，才激活永久实施。

新helper用公共单行CTE保留原始3..23参数顺序，typed SET仅包含选中字段与updated_at。产品边界只有update.ts、一个import、列容器类型／22处push字面量和原info initializer替换。21字段显式检查、第二读取、空更新getDb／clock、两次独立changes读取及通知保持。toggle、legacy claim、创建／删除／读取、调用方、schema与依赖不变。

首轮实际Electron43.4.0／Node24.18.1／ABI148／SQLite3.53.4在新样本run-r5SrSn中通过85原生／38接缝／10负对照／3限定DDL；237连接全部关闭，零错误／遗留，耗时192.758秒。10份证明源及1237非Trellis源未变。evidence SHA256 `f34cb085500685e6b8fa94b481dd0e39170748e71283aee779657d1cd6a6e56f`，bundle SHA256 `d9aa03f87f821daee5e62cea4d87c58041c9460e6886261a00986c55f1b0ab9b`。

完整生产／测试严格程序、candidate typed lint和完整project lint通过。独立报告20527字节，SHA256 `aafef303c850aac72c10e3e0635dfd4eb679f2903e0971d13c8ce16657cc4b71`；实际证明报告12270字节，SHA256 `6315ea00ff6ba62d26750dbd715f12cc7d43fcc2c6e4812b49abe848fdf5fe67`。

父代理接受有限save／toggle／install路径成本：small构造candidate约0.174–0.887ms，old约0.008–0.063ms；8MiB无trigger完整wrapper约30.2312／33.3654ms。12组计划保留索引等值且未生成OpenEphemeral，候选增加coroutine／Once指令。32组成本记录为DELETE-journal、FULL、自提交及no-op事件回调，不能推出生产WAL安装事务、真实订阅者、峰值内存或性能相同。没有新增cache或大小限制。

## 永久门

- [x] helper／wrapper／独立oracle与focused冻结，最终100项、相关旧19文件399项、完整生产／测试type及scoped lint通过；父代理精确来源核验通过。
- [x] 新原生14组首轮实际Electron通过，159连接全部关闭，执行源码稳定。
- [x] 真实registered SAVE／TOGGLE／普通installer首轮43项通过，43连接全部关闭；完整测试类型与两新文件scoped lint通过。
- [x] 独立完整实现复核GO无发现，两套完整类型、项目lint及21文件542项UTC通过；永久来源核验与既有代码保护通过。
- [x] 首轮串行test:all269文件4675项、全部native／Electron／UI23及build通过，1242源与12受审文件保持冻结。
- [x] 正常hooks提交a120e3c并立即push，PR58精确特性CI47632186604通过。
- [x] squash52eccfa树3c86222a与受测树一致，主PR8精确合并提交CI47633338384通过。

## 首次诊断与证据边界

临时format首次在probe尚未建立时遇ENOENT；首次typed lint的6条unbound-method仅来自工厂依赖的类型写法。改为无this函数属性后完整strict2及lint通过，原日志单独保留。预执行复核补齐同值更新、原生array getter首错和明确约束码；首次native前完成，不是失败后放宽断言。

首次bundle对刻意的result-spread负对照报新对象比较恒false警告；它只说明复制失去引用身份。实际helper结果身份由每个controlled的独立相等断言覆盖，不能借此声称描述符／getter次序。独立复核确认不需改源或复跑。

永久来源核验首次发现新oracle完整wrapper的SQL模板每行多两个空格。核心作者此前刚完成首轮100focused、productiontype及scoped lint；父代理尚未执行永久native。原oracle副本、hash、初次结果保留，作者仅恢复到原Git模板内容后复测受影响套件；不放宽来源检查或修改产品。

首次完整测试类型发现新增Dateencoder负对照将Placeholder直接传给typed Date列不合法。改为公共 `sql.param(17, userScripts.updated_at)` 显式调用编码器，并将getter缓存负对照补成真实数据库写入差异；产品不变。最终完整测试类型、focused100及scoped lint通过，首次诊断保留。核心[实施报告](./research/a7e-user-script-update-implementation.md)8025字节，SHA256 `aedda40d202e6bac3c427712a1058f80d4c8193b7bd95ef59f9464289a857087`；四源冻结记录为 `core-source-freeze.json`。

永久原生首次执行 `permanent-native-first` 在新样本 `tmp/user-script-update-native/case-14IMAu` 通过14组，159连接全关。Electron43.4.0／Node24.18.1／ABI148／SQLite3.53.4，测试耗时3231.503ms，父进程3461ms／exit0；四执行源hash稳定。原生测试源SHA256 `bf4b775e8f1c3c627ec9cc4531e516b044676335e1fcd02ddc0ea3315ba0bb2d`，bundle SHA256 `e1cd8def75bad203e1d37a98c16ec937cf9fe504a6d0adf0f9d806cdc7d80252`。覆盖27列／原绑定／selected UPDATE OF、容器顺序负对照、独立约束、trigger、readonly、真实COMMIT／嵌套通知、生命周期与4／8MiB源码；未操作用户窗口或数据库。

真实调用方首轮 `caller-author-first.log` 43项通过，耗时7.13秒，新样本 `tmp/user-script-update-callers/run-eIzxf1` 43连接全关。测试源SHA256 `64d8212534c8ae0ec7f77b31a6185553fe04b1ac2f5de4f236eded5d5e5de33a`，35124字节。完整测试类型、两新增native／caller scoped lint首轮通过。覆盖实际SAVE／TOGGLE、四种sourceURL、普通installer字段／资源／状态、parent／child／COMMIT失败的新建和复用文件清理、源／共享路径保护、local／remote stage及刷新失败；受控sender、dialog和network不作为真实窗口或网络安全验收。

独立终审无修改／未修发现，完整生产类型6825ms、测试类型12522ms、全项目lint24417ms首轮通过；UTC组合21文件542项（旧399＋新100＋43）首轮10.40秒通过。新caller样本 `run-YSNq3r` 43连接全关。四轮检查前后12受审包文件hash一致；`review-source-snapshot.json` SHA256 `f20026e608e7c350a9c7c6fda3233374b0edf283058c9de0bc86af158e0cef09`。父代理冻结1242非Trellis文件，核验1237基线、7处授权既有编辑／5处新增及原D62保持后开始首轮全量门。

独立[完整审查](./research/a7e-user-script-update-implementation-review.md)16800字节，SHA256 `8d26dcfaf4080e05b895e852fa408c2ef1c1fb933583f489adefedbc3f78e648`。首轮 `test:all` exit0、589.94秒：269文件4675项，覆盖率statement78.83%／branch72.92%／function76.27%／line81.99%；全部native／Electron与UI23通过。动态更新native使用新样本 `case-G3QmFS`，14组和159连接全关。原有升级恢复82项361.616秒完成；预期IPC拒绝日志属于负向安全断言，整门通过。

随后的 `build:check` 首轮exit0、13.48秒，打包主进程保持better-sqlite3 external检查通过。既有大chunk和运行时Drizzle资源URL提示保留，不改配置隐藏。全量后／构建后source gates均确认1242非Trellis和12受审文件稳定、原D62保持；最终精确Git／AST来源门再次通过。A7f设计独立有限实验GO仅允许ignored临时准备与之后受审原生证据，正式保留登记及产品变更等待A7e精确集成。

隔离证明与新样本位于 `algo-electron/tmp/a7e-user-script-update-feasibility/`，独立复核证据位于相邻 `a7e-user-script-update-review/`。父代理执行／来源／保护证据目录沿用创建时名称 `algo-electron/tmp/a7e-user-script-update-2026-12-05/`，实际运行及永久实施日期为2026-12-06。首轮结果不覆盖，不重开已完成样本。

## 远端最终验收

正常提交 `a120e3c2514a25d4e72b56b6291ec67a412fe6af` 和立即push通过，pre-push完整test:ci（269文件4675项、Electron及UI23）通过。PR58的特性CI47632186604两个必需job成功，随后squash `52eccfa988ab8e7dbfe862f41f947926eaff5c08`；其父为c86143db4d4ad6ec91834571beaf78de89adbd90，tree `3c86222abc887def5c42d098e880025f9ddc76df` 与本地受测提交精确一致。主PR8的精确合并提交CI47633338384通过，仍OPEN／draft、base dev。1242非Trellis、12受审文件及原D62保持。

从该合并提交创建 `codex/drizzle-legacy-claim-retention` 继续A7f有界实际证据及独立原生保留决策；A7e正式验收完成，阶段3整体仍in_progress。以上历史待验检查点已由本节收口。无版本、tag或发布动作。
