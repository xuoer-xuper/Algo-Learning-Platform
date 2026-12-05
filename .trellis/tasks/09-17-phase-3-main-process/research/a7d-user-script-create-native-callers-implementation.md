# A7d 脚本创建：原生与真实调用方回归实施

2026-12-05（Asia/Shanghai）。本实施代理只新增两份测试及本报告；产品 helper／wrapper／独立 oracle 由核心代理负责。依据[创建规范](../../../spec/project/drizzle-user-script-create.md)与[独立可行性复核](./a7d-user-script-create-feasibility-review.md)实施。A7c 已验收基线为 `64a47e3860f223efeacf87f77ae5394d71934109`。

**父代理首次实际 Electron 原生执行 14 组全部通过；本代理首次真实 installer／registered IPC Vitest 执行 32 项全部通过。** 原生 143 个连接全部关闭，运行源哈希不变。本报告仅登记这些有界结果；独立最终两套类型／全量 lint／组合回归、all／UI／构建及 Git／CI 集成仍由父代理与独立复核负责。

## 所有权与文件

- `algo-electron/tests/db/user-script-create-native.test.ts`：14 组 `node:test` 原生行为／差分用例，1,000 行；只导入真实产品创建函数、真实公共 helper 与核心代理维护的独立原 SQL／完整 wrapper oracle。
- `algo-electron/tests/ipc/user-script-create-callers.test.ts`：32 项真实安装与注册 IPC 回归，708 行。
- 本报告：记录测试内容、首次诊断与证据边界。

没有修改产品、旧测试、现有断言、runner、Vitest 配置、公共类型、schema／迁移、依赖或 ABI。父代理拥有测试注册与精确 Vitest 排除。原 D 工作区、用户资料和保留的可行性数据库均未访问；没有启动原生进程、UI、安装器或移动鼠标／窗口。

## 原生测试的结构与断言

使用已安装 Electron／better-sqlite3 ABI。`before` 验证 `ELECTRON_RUN_AS_NODE=1` 与包 cwd，在受检 `tmp/user-script-create-native/case-*` 下创建一次 frozen030 模板，经 WAL checkpoint、关闭之后复制到独立新文件。路径经过绝对包含关系、symlink 和 realpath 检查。每个 original／candidate 使用自己的库与真实当前连接，`finally` 恢复 clock／UUID／prepare 观察器和事件订阅，关闭连接。suite `after` 检查所有打开过的 handle 均关闭，并保留本轮合成库作为首轮证据。

测试的 `attempt` 明确重新抛出 `assert.AssertionError`，不会把双方断言失败当成相等的业务错误；guarded subscriber 中只捕获观察，断言置于回调外。受控时钟、UUID、结果替身与 getter 场景均使用真实创建函数，原生 SQL 与事务仍实际执行。它们不等同于真实随机 UUID 或业务监听者性能测量。

| 组 | 明确验证的行为 |
| --- | --- |
| 完整 helper | 27 列逐值与键序、SQLite storage class、26 个原始实参引用、两次 raw now、准确原生结果对象／属性描述符与 safe-integer rowid。 |
| service 默认 | 六种 namespace × 三种 auto-update override；显式空 canonical、local 默认、identity fallback、两个时间、JSON／URL／路径／flags 默认、原顺序与一次 scripts 通知。 |
| 原生绑定 | NULL／空／引号／Unicode／NUL／lone surrogate ID、Buffer／数值／fraction／int64／Infinity／NaN、array／object、多非法值优先级与两个 container witness。 |
| 约束与身份 | NOT NULL／JSON CHECK／auto-update CHECK／组合约束；PK／canonical／legacy duplicate 保留父行与四类 children；墓碑身份可共存。 |
| IGNORE／FAIL／ABORT | 原 trigger audit 的部分效果与回滚差别；只有非抛出的 IGNORE 仍返回捕获 ID 并发 scripts，即便零父行。 |
| 原生 trigger | BEFORE／AFTER audit 顺序；AFTER 修改／删除父行不改变创建返回和事件；trigger 自己执行 REPLACE 的诊断保留原级联效果，不给产品添加 REPLACE。 |
| getter／结果接缝 | namespace 第二读 undefined，identity 早读 name／display 晚读 name；准备边界；晚 code getter 先于早非法绑定失败；undefined／poisoned result 未被 service 读取，事件之后不再读取 input。 |
| 真正 COMMIT | deferred FK 使 callback 已返回 ID、处于事务内且可见一父行后 COMMIT 才失败；父行与主题回滚。 |
| scope | 嵌套成功只在外 COMMIT 后一个事件；outer callback rollback；caught inner rollback 的 outer 无成功 scripts 写入，避免去重掩盖主题泄漏。 |
| autocommit／listener | 前一成功后第二失败保留首行／首事件；抛错监听者被隔离，同步重入可见已写行并成功创建第二行。 |
| readonly／lifecycle | query_only 与真实 readonly handle 原生写失败；closed prepare／prepared run 与无当前连接失败；新当前连接和本轮旧文件重开分别写到正确库。 |
| 大源码正确性 | 16 B、精确 4 MiB 与 8 MiB UTF8 emoji 输入，实际 stored bytes 与 SHA256 一致；没有重复成本基准或新应用上限。 |
| 两个负对照 | 普通 schema-order `.values()` 与多一个 interleaved bound NULL 都实际成功写入，但指定存储单元不同。约束保持开启，未用绑定数错误替代目标证明。 |

差分比较包括完整 schema／表行／native counters／pragmas／transaction state、捕获绑定、原生结果属性和事件；核心成功／失败场景另有明确结果断言。已经冻结的四类限定 DDL 与成本证明保留在可行性证据中，本 suite 不重新做损坏表的证明或计时。任意外部损坏 schema、无限大小与性能等价均不是测试结论。

## 真实 installer／registered IPC 测试

导入真实 `persistUserScriptInstall`、`decideUserScriptImport`、repository、runtime child repository、`registerScriptsIpc`、`UserScriptRemoteInstaller` 和 `PendingUserScriptInstallRegistry`。只对 Electron sender／dialog、网络响应、时钟／指定 UUID 以及一个失败 unlink 做所需替身。没有复制 importer、mock create、发明直接 create IPC 或修改产品事务。

在 `tmp/user-script-create-callers/run-*/case-*` 中使用新建真实文件与临时 SQLite，固定 app.getPath 到该目录；每次关库、退订、恢复 spies。所有用例目录保留，因此首次失败／成功状态均可调查。本代理不重开完成的证据库。文件与接缝测试不代替真实 BrowserWindow、sender 安全、网络或最终安装器验收。

32 项构成：

1. 完整 canonical 安装验证空 namespace、全部解析 metadata／JSON／flags、源码／路径、一个二进制资源、远程 URL／validator／update-state；在真实事务 callback 完成时观察三类行均存在，scripts 只在提交后发布。
2. 本地副本对照三个连续 UUID：copy namespace、临时文件和父行 ID 分离；auto-update 关闭，重写后的文件内容与记录相符。
3. 同名目标 hash collision 在事务开始前拒绝，已有目标和原始选中文件不变，临时文件清理。
4. parent／resource／state／actual COMMIT 四类失败 × new／reused 两类目标，共八项：目标文件在原生 parent 写入前已就绪，之后父子／主题都回滚；只删除本次新建目标，复用目标和选中原文件保留。COMMIT 用例经真实 `db.transaction` callback 代理记录 callback 已正常返回、事务内父／资源／状态均一行，然后 native deferred FK 才使提交失败。
5. 清理目标 unlink 的 EACCES 保留原有错误替换顺序：对外抛 cleanup error，数据库／事件回滚；未删除的目标与原源仍存在。
6. IGNORE + 空资源 + undefined／null／空 source URL 三项，保留 phantom ID／事件且无父行，托管文件保留。
7. IGNORE 后资源或状态 FK 两项，事务失败、无事件、新目标删除、原源保留。
8. 既有 update 三种 replaced-file 条件：无引用、NULL-ID 活动 survivor、选中文件本身。真实更新不会走 create；显示名称／enabled／auto-update／site settings 保留，只清理原规则允许的旧托管文件。
9. 已注册本地 IMPORT_FILE 的成功／parent failure／refresh failure 三项，明确 commit/event → refresh 顺序；refresh 抛错之后已提交文件／记录保留。另有本地副本确认路径一项，canonical 保留、copy 身份独立。
10. 已注册远程 install／copy 两项，真实 preview／prepare、父行／资源／state 提交后先 consume stage，再 consume registry，最后 refresh；重放返回 null。
11. 已注册远程 parent／resource／state／actual COMMIT／IGNORE 五类失败保留 stage 与 registry，不 refresh、无剩余新目标；移除诊断 trigger 后相同 installId 再次确认成功，证明 finally 释放确认锁。
12. 远程 refresh failure 一项：已提交数据和托管文件保留，stage／registry 已消费，重放不再安装。

事件回调只采集 topic、inTransaction 和父／资源／状态数量，期望在外部断言。回归保持现有 NULL 身份、文件引用与输入策略；未因 IGNORE 边界增加存在性检查或补偿。

## 检查、首次诊断及来源

本代理采用 pinned Node `22.23.2`。日志均位于 `algo-electron/tmp/a7d-user-script-create-2026-12-05/`：

| 命令／证据 | 结果 |
| --- | --- |
| 原生源首轮完整 `tsc -p tsconfig.tests.json --noEmit` | 一个新测试类型错误：生命周期 malformed payload 以直接 typed run 调用，RawValues 的 unknown 与严格 payload 不兼容。保留 `native-author-type-first.log`。改成既有诊断 seam 用的 Reflect.apply，无产品更改或类型强转。 |
| 原生源修正后完整 tests tsc | exit0，`native-author-type-final.log`；这是 caller 写入前的完整测试程序检查。 |
| 原生源 scoped typed lint | exit0，`native-author-lint-first.log`。 |
| 父代理实际 Electron 首轮运行 | `permanent-native-first.log/result/source.json`，14/14，0 skipped／cancelled，node:test 约 3.765 秒，父 wrapper 约 4.046 秒，源未变。 |
| `vitest run tests/ipc/user-script-create-callers.test.ts` | 首轮32/32，约6.38秒；`caller-first.log`，没有 runtime 失败或重复碰绿。 |
| caller scoped typed lint | 首轮 exit0，`caller-lint-first.log`。 |
| 最终集体两套完整类型／全 lint／新旧组合 | 独立复核代理负责，本代理未重复执行；此处不提前声明通过。 |

实际 native 冻结前的作者自查把误选的 `enabled=2` 换为 schema 真正约束的 `autoUpdateEnabled=2`，并去掉负对照中多余的 ignore-check pragma。两者都在第一次原生执行之前，首轮原生使用约束开启的最终文件。没有原生或 caller 运行失败需要修复。一次读文件命令使用重复包前缀产生找不到路径，不影响检查命令或源；本报告不将该 shell 诊断作为产品失败。

原生 runtime 信息和143个关闭句柄由父代理实际日志提供；本代理只读取日志／result JSON，没有自行运行 native。原生样本为 `tmp/user-script-create-native/case-9P758L/`；caller 首轮样本为 `tmp/user-script-create-callers/run-RMNvbU/`。

冻结身份：

| 文件／产物 | SHA256 |
| --- | --- |
| `tests/db/user-script-create-native.test.ts` | `f396861582c802ff84581da7d85c9b3038f1b44e513052c6b39f7f1aa811e11d` |
| `tests/ipc/user-script-create-callers.test.ts` | `805a42266f9afde23c34c5b4310945e82c3deb4f85b099e351e2e14bb0533e28` |
| 父代理首轮 native bundle | `f4a7b882268af4ca4cac965f9ad9108455ec1df09d5c4ac1f9fcd3bb3e5329a0` |

两个源冻结后已交接父代理及独立复核。未执行 Git 提交／推送、版本操作或阶段归档；独立最终验收、全局门和精确 CI／受测合并树仍是后续工作。
