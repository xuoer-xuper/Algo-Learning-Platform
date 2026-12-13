# A7e 脚本普通更新：原生与真实调用方回归实施

2026-12-06（Asia/Shanghai）。基线为 A7d 已验收 PR57／`c86143db4d4ad6ec91834571beaf78de89adbd90`。依据[更新规范](../../../spec/project/drizzle-user-script-update.md)、[实施设计](./a7e-user-script-update-design.md)、[独立可行性复核](./a7e-user-script-update-feasibility-review.md)与父代理已批准的永久 caller 计划实施。

**首次实际 Electron 原生执行 14 组全部通过，159 个数据库句柄全部关闭；首次真实 installer／registered IPC Vitest 执行 43 项全部通过，43 个句柄全部关闭。** 本代理新增的两份测试均冻结，完整 tests typecheck 与 scoped typed lint 首轮通过。独立最终组合回归、两套类型检查／全量 lint，以及父代理的 all／UI／构建／Git／精确 CI 集成尚由对应所有者负责，本报告不提前声明那些门已通过。

## 所有权与源文件

- `algo-electron/tests/db/user-script-update-native.test.ts`：14 组 node:test；822 行、29,659 B。
- `algo-electron/tests/ipc/user-script-update-callers.test.ts`：43 项 Vitest；944 行、35,124 B。
- 本报告：限定行为、首轮证据与后续边界。

产品 helper／wrapper、独立原 SQL／完整 wrapper oracle 与 focused tests 由核心代理负责；runner／Vitest 精确排除／README 由父代理负责。本代理没有修改产品、已有测试、现有 fixtures、runner、公共类型、schema／迁移、依赖、ABI、版本、规范或任务元数据。仅按只读导入复用现有 `user-script-list-fixture` 的 insert／列键／snapshot。

所有写入位于批准的 `C:\Users\drxuo\.codex\worktrees\release-2-0-1\Algo-Learning-Platform`。没有修改原 D 工作区、访问用户数据库、重开既有可行性证据库、启动 UI 或移动鼠标／窗口；实际 Electron 原生进程由父代理串行执行。

## 原生 fixture 与比较方式

`before` 检查实际 Electron、`ELECTRON_RUN_AS_NODE=1` 与包 cwd，在 `tmp/user-script-update-native/case-*` 建立新模板。模板通过真实 `initDbAtPath` 加载 frozen030，种入活动／墓碑／NULL-ID 父行与四种 child，添加独立 UPDATE OF 审计；WAL checkpoint 并关闭后，每一对 original／candidate 复制到新的库文件。路径验证绝对包含关系、symlink 和 realpath。所有库均属于本轮合成数据。

差分调用真实当前连接、真实 update／toggle 与独立原实现。受控时间与 UUID 禁用用于验证调用次序；原生 SQL、绑定、约束和事务实际执行。观察器只捕获 prepare／run／实参／RunResult，保留原对象与 receiver。每对比较完整 schema／表行／native counters／pragmas／事务状态、轨迹、事件、实参和结果属性描述符。核心行为另有明确成功值／错误码／存储断言，不仅判断双方相同。

`attempt` 重新抛出 AssertionError，防止把两边测试自身失败当作相等业务异常。事件监听者只捕获观察，断言放在 guarded subscriber 外。finally 恢复 clock／UUID／prepare／事件订阅并关库；suite after 核对 tracked handles 全部关闭。fixture 保留供证据追溯，不在测试成功后删除。

| 组                       | 原生断言                                                                                                                                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 单字段／全量／稀疏 patch | 21 个字段逐个、完整 21 字段、两种稀疏组合；完整 27 列／键顺序、三种 flags、所有未选列与 children 保留。UPDATE OF 恰为选中字段加 updated_at；3..23 原生参数按原顺序。                                       |
| 空 patch／同值／toggle   | 空对象、未知键、全 undefined 仍读取 clock，但不 prepare、不验证 ID、不通知；同值写仍按 native changes 返回 true。toggle 只选 enabled／updated_at。                                                         |
| target equality          | missing、墓碑、null、显式 undefined 均 false／无事件；存储的空串、引号／通配字符／Unicode、NUL、lone surrogate ID 按原生字面值更新。                                                                       |
| raw 值与容器             | raw clock 的 0／小数／int64 BigInt／Buffer／nullish，选中 undefined，array 容器的存储和错误次序；每个捕获实参与传入值 Object.is 相等，成功 helper 返回同一 RunResult。两个抛错 array getter 只先读第一个。 |
| getter 与 prepare 边界   | 选中 description 读取两次，第二次 undefined 仍绑定并存 NULL；从不枚举 input。晚字段 getter 抛错先于早字段非法值绑定，且不会 prepare。                                                                      |
| 约束                     | 独立 NOTNULL、JSON CHECK、auto-update CHECK 与组合约束；明确 trigger-induced UNIQUE 诊断。普通 patch 不直接选择 id／namespace／identity_name，未声称它们可直接碰撞。                                       |
| trigger                  | IGNORE 返回 false／无事件；FAIL／ABORT 保留不同 audit 回滚行为；AFTER 修改／删除父行仍遵从 native result，删除的四种 child 级联保留原行为。                                                                |
| readonly                 | query_only 与实际 readonly handle 对命中／缺失 target 均抛 SQLITE_READONLY；空 repository patch 在 query_only 下仍 true。                                                                                  |
| 真正 COMMIT 失败         | deferred FK trigger 下 callback 已观察 true、更新后的名称与 inTransaction=true，随后提交才抛 FOREIGNKEY；原行／child／scripts topic 全部回滚。                                                             |
| 嵌套事务                 | 嵌套成功仅外提交后一次 scripts；caught inner rollback 后 outer 只发 sites，避免已有 scripts 去重掩盖泄漏；外层 rollback 无残留。                                                                           |
| autocommit／listener     | 前一成功不会被后一失败抹掉；抛错 listener 被原 guard 隔离；同步重入看到已写行并完成另一行 toggle。                                                                                                         |
| lifecycle                | 已关闭 supplied helper 与无当前连接错误；切换新当前库，重开仅本轮旧文件，各更新正确目标，生命周期仍由调用方拥有。                                                                                          |
| 大源码正确性             | 精确 4／8 MiB UTF8 emoji 的完整存储、字节数与 SHA256 一致，未选列及 children 不变；不额外运行性能基准。                                                                                                    |
| 明确负对照               | direct schema-order SET 与原 oracle 均成功，但 array flatten 令 icon／code／clock 存错列；断言具体三列差异，约束始终开启。                                                                                 |

限定 DDL、受控 seam 全矩阵与成本的已批准证据仍由可行性／核心 focused suite 提供，本 suite 不重复计时或把新诊断扩大成外部任意损坏 schema 支持。

## 实际 caller 与 43 项覆盖

测试直接导入 `persistUserScriptInstall`、`decideUserScriptImport`、父／child repositories、`registerScriptsIpc`、`UserScriptRemoteInstaller` 与 `PendingUserScriptInstallRegistry`。没有 mock repository 成功／create／update，没有复制 importer。替身限于既有 trustedSenderDouble、Electron app path／dialog、网络响应、时间和一项 unlink 故障。真实事务与本地合成文件照常执行。

每项在 `tmp/user-script-update-callers/run-*/case-*` 新建 store 和 userscripts 目录，固定 app userData 至该目录；afterEach 退订、关库、恢复 spies。afterAll 验证全部 43 个 handle 已关闭。本 suite 的 IPC harness 不等同于 BrowserWindow／sender 安全或真实网络／最终安装器验收。

| 项数 | 已验证合同                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|    2 | 已注册 SAVE 的成功与无效输入集合：name／site_ids_json 必须同时存在，严格 extra 拒绝；ID／名称／JSON 长度和形状仍受原 schema 校验。JSON 的 malformed／非数组／空元素／非字符串／重复被拒。合法未知 site ID 与空白字符串 ID 沿用现有允许行为；JSON 文本规范化，名称空白保留。只更新 name／site_ids_json／updated_at。无效输入零写入／通知／refresh。                                                                                                       |
|    6 | SAVE／TOGGLE × missing／墓碑／IGNORE。SAVE false 抛既有 `User script was not found or could not be updated`，TOGGLE false 原样返回；均无 refresh／事件，完整旧行不变。                                                                                                                                                                                                                                                                                   |
|    2 | TOGGLE 同值仍 true／有事件，真正切换只改 enabled／updated_at；无效 ID／形状、非 boolean enabled 与多余字段在写入前拒绝。                                                                                                                                                                                                                                                                                                                                 |
|    2 | SAVE／TOGGLE 成功后 refresh 抛错：事件先于 refresh，已提交完整行保留且已退出事务。                                                                                                                                                                                                                                                                                                                                                                       |
|    4 | 普通 installer update 的 sourceUrl undefined／null／空串／truthy。undefined 不选 last_install_url，null／空串显式写入；只有 truthy 保存传入 validators。完整 27 列比对，显示名／身份／enabled／auto-update／site bindings 保留；全部内容字段、两个 BLOB 资源及顺序、完整 update-state 被替换。UPDATE OF 精确 selected-only，diagnostic triggers 拒绝任何新 parent INSERT 或 namespace／identity_name claim。callback 内完成，提交后仅一次 scripts 事件。 |
|    1 | 空资源＋无 sourceUrl 的普通更新仍写 current 状态、清除旧资源／validators／availableVersion／error，last_install_url 保留。                                                                                                                                                                                                                                                                                                                               |
|   10 | parent ABORT／parent IGNORE false／resource／state／实际 COMMIT 五种失败 × 新建／同内容复用 destination。写 parent 前文件已就绪且事务内；数据库完整父／四类 child 回滚、零通知。新 destination 删除，复用 destination 保留，旧文件与选中源均保留。COMMIT 用真实 db.transaction callback 代理记录正常返回 ID、版本 2.0、父／资源／状态已各一行与事务内状态，区别于 callback 抛错。                                                                        |
|    1 | destination cleanup 的 EACCES 保持原错误优先级：cleanup error 替换原 parent error；数据库／事件回滚，拒删的新文件与原源／旧文件保留。                                                                                                                                                                                                                                                                                                                    |
|    5 | 成功替换旧文件：无引用的旧托管文件删除；选中源、NULL-ID 活动 survivor 引用、非托管文件名、位于 userscripts 外但仍在本用例目录内的文件均保留。等待真实文件清理后断言。                                                                                                                                                                                                                                                                                    |
|    3 | 已注册本地 IMPORT_FILE 的普通更新 success／parent failure／refresh failure；真实确认选择更新同一非 NULL canonical 身份，保留用户设置。event → refresh；写入失败回滚／清理，refresh 错误不撤销已提交行与文件。                                                                                                                                                                                                                                            |
|    7 | 已注册远程普通 update：成功，五种持久化失败与 refresh failure。真实 preview／prepare 判断 action=update、existing ID／version；成功 commit/event → consume stage → consume registry → refresh。持久化失败保留旧行／旧文件及 staged code/resources／registry，并清理新目标；同 installId 移除诊断 trigger 后直接重试成功，证明确认锁 finally 释放。refresh 失败时提交已完成、stage／registry 已消费，重复 confirm 返回 null。                             |

合计 43 项。原生套件负责 repository 可达但 SAVE schema 不允许的空 patch；没有为实际 SAVE 发明空提交途径。事件回调只采集 tables／inTransaction／父与 child 数量，之后在外部断言。资源写入使用真实 runtime repository，正常成功还逐个检查资源所有列与 BLOB 字节；values／host permissions 的未修改状态由完整行快照验证。

## 首轮检查、诊断与来源

本代理所有 Node 工具通过 pinned Node `22.23.2` 执行。日志目录为 `algo-electron/tmp/a7e-user-script-update-2026-12-05/`；沿用本任务既有目录名，不据此修改实际执行日期。没有 runtime 失败后重跑碰绿。

| 检查                                                                                                                                              | 首轮结果与证据                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node node_modules/prettier/bin/prettier.cjs --write tests/db/user-script-update-native.test.ts`                                                  | 成功，原生源在首轮执行之前格式化并冻结。                                                                                                                 |
| `node node_modules/eslint/bin/eslint.js tests/db/user-script-update-native.test.ts --max-warnings 0`                                              | exit0；`native-author-lint-first.log` 为 0 B。                                                                                                           |
| 原生冻结前完整 tests 类型                                                                                                                         | 核心代理 `core-test-types-fixed.log` exit0，覆盖已存在的冻结 native 源；核心自身负对照类型修复由其报告记录。                                             |
| 父 `node tmp/a7e-user-script-update-2026-12-05/run-permanent-native.mjs permanent-native-first`                                                   | 首轮 14／14，0 fail／skipped／cancelled；node:test 3231.503 ms、wrapper 3461 ms。`permanent-native-first.log`／result／source JSON；4 个执行源哈希不变。 |
| `node node_modules/prettier/bin/prettier.cjs --write tests/ipc/user-script-update-callers.test.ts`                                                | 成功，caller 源在首轮执行前格式化。                                                                                                                      |
| `node node_modules/vitest/vitest.mjs run tests/ipc/user-script-update-callers.test.ts`                                                            | 首轮 43／43，suite 5373 ms、总 7.13 s；`caller-author-first.log`，exit0。                                                                                |
| `node node_modules/typescript/bin/tsc -p tsconfig.tests.json --noEmit`                                                                            | caller 完成后的完整 tests 类型首轮 exit0；`caller-author-types-first.log` 为 0 B。                                                                       |
| `node node_modules/eslint/bin/eslint.js tests/db/user-script-update-native.test.ts tests/ipc/user-script-update-callers.test.ts --max-warnings 0` | 两新源 scoped typed lint 首轮 exit0；`caller-author-lint-first.log` 为 0 B。                                                                             |

作者预执行自查修正了 native `call` helper 的默认参数：显式传 undefined ID 必须保持 undefined，而非被默认值替换成 script。采用 rest tuple 区分未传与显式 undefined，未改产品。首次 native 和 caller 实际执行均使用修正后的冻结源，无测试运行失败待修。

一次创建 caller 文件的工具参数封装格式错误被 apply_patch 拒绝，没有写入；随后正确补丁成功。两次探索性路径读取找不到不存在的拆分 runtime 模块／setup glob；实际 runtime repository 和 Vitest 配置均已读取。这些工具诊断不是测试失败，未隐藏或替换首轮日志。

父代理提供实际原生 runtime：Electron `43.4.0`／Node `24.18.1`／ABI `148`／SQLite `3.53.4`。新样本 `tmp/user-script-update-native/case-14IMAu`，159 handles closed。caller 新样本 `tmp/user-script-update-callers/run-eIzxf1`，43 handles closed。本代理只读取日志／结果 JSON，不自行运行 native 或重开样本库。

## 冻结身份与剩余边界

| 文件／产物                                     | SHA256                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| `tests/db/user-script-update-native.test.ts`   | `bf4b775e8f1c3c627ec9cc4531e516b044676335e1fcd02ddc0ea3315ba0bb2d` |
| `tests/ipc/user-script-update-callers.test.ts` | `64d8212534c8ae0ec7f77b31a6185553fe04b1ac2f5de4f236eded5d5e5de33a` |
| 核心最终 independent oracle                    | `3917c97ff1eb51fd857636cb7f10f2b9c9b39af5325688fe6dd51b4db4f8beea` |
| 父首轮 native bundle                           | `e1cd8def75bad203e1d37a98c16ec937cf9fe504a6d0adf0f9d806cdc7d80252` |

父代理已核验 oracle 对原 Git SQL／wrapper provenance 后执行 native。以上结果仅代表冻结 physical schema、有限原生／实际 caller 合同与已有成本范围；不构成无限输入大小、任意外部损坏数据库或性能相等的声明。

两源已交独立复核，后续两套完整类型、全量 lint、UTC 组合回归及父 all／UI／构建／提交推送／精确 CI／合并树验收由对应所有者完成。本代理没有执行 Git、版本或阶段归档操作。
