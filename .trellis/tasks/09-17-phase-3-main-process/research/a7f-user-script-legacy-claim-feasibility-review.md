# A7f 独立证据复核：保留 standalone UPDATE OR IGNORE

2026-12-06，Asia/Shanghai。**RETENTION GO：支持将 `claimLegacyScriptIdentity` 的一条既有原生 `UPDATE OR IGNORE` 登记为有界保留例外，产品函数保持原文。** 首次实际原生证据、因果控制、完整来源与关闭状态均通过独立复核，无未解决问题。此结论仅覆盖standalone函数；生产installer使用的 `updateScriptWithLegacyClaim` 及其两条普通UPDATE仍是后续切片。

A7e已由父确认PR58／squash `52eccfa988ab8e7dbfe862f41f947926eaff5c08`、精确集成CI47633338384通过，树与受测work a120e3c同为 `3c86222abc887def5c42d098e880025f9ddc76df`。父在切换集成head后逐项复核384输入全部不变，本复核者已读取该JSON并独立检查其中68项tracked输入在合并提交的blob hash。本报告支持进入正式保留登记及其正常hooks／push／CI门，不声称该记录本身已提交集成，更不关闭阶段3或主PR8。

## 复核方式和边界

本reviewer先完成源码／静态 PRE_NATIVE_GO，再只读首次 `native-first.log`、result、完整227806B evidence JSON、completed NDJSON、作者最终 `native-feasibility.md` 与来源manifest。另运行 `audit-native-evidence.mjs` 解析全部结构、独立断言明确期望、重算hash；**没有导入或打开数据库，没有再次执行probe、native、UI或修改384份冻结输入**。所有review证据保留在ignored `tmp/a7f-legacy-claim-review/`。

原生实验只保留独立原函数和三类明确的诊断控制：plain仅移除OR IGNORE；catch-false将plain错误转换false；prefilter增加NOT EXISTS与第四个namespace绑定。没有构造Drizzle迁移候选，没有产品替换、schema／dependency／ABI变更。源码审阅确认Drizzle0.45.4 public SQLite UPDATE config/builder无OR IGNORE选项，dialect发出普通UPDATE；该事实不被“依赖已bundled”偷换为候选运行证明。

## 来源与静态门

Git历史8e7d0b1、A7e前基线c86143d与受测a120e3c的standalone函数原文完全相同；当前合并52eccfa对应blob也匹配。oracle完整函数体经工厂注入后AST body一致，SQL template literal字节精确；plain只有冲突关键字变化。设计函数hash `6e028df742379c77b8fdaf0e89d37cecb26cd109ed4d89d2e69d14cf234d3419` 无尾LF，保存excerpt追加一个LF后为 `2f960a0f0fe7f9100118c05bf5615339f615c92eba0aab157208f8e2871f91d3`。两个hash的提取规则已明确，初始provenance保留。

作者首次完整production/tests strict与explicit typed lint全部exit0；独立解析确认原production486入口→489、tests355→358，只新增oracle/plain/type-contract三入口，strict和references保持。临时TS实际被typed ESLint包含，无tmp排除盲点。第一次结果没保存argv，后补summary明确标为可复现的重建命令，没有冒充另一轮实跑。最终JS lint／probe及runner syntax分别有真实可执行路径／参数和空日志，均exit0。未为相同通过源重复跑全量检查。

`worker-source-freeze.json`包含384个唯一文件、所有271个esbuild输入、runtime baseline读取、真实driver/native addon、external logger、Electronexe／指定资源及构建工具。独立核对所有hash、输入集合与静态包，随后父执行native；执行前后及本证据审再次读取均一致。没有覆盖旧证据或把后续A7g草稿／报告当执行输入。

## 首次实际运行

| 项目    | 独立核对结果                                                                          |
| ------- | ------------------------------------------------------------------------------------- |
| 新样本  | `tmp/a7f-legacy-claim-feasibility/run-cgrRSo/`                                        |
| 进程    | exit0、signal null、无spawn错误；15684ms                                              |
| Runtime | Electron43.4.0／Node24.18.1／ABI148／SQLite3.53.4                                     |
| 依赖    | better-sqlite3 13.0.3、Drizzle0.45.4；准备Node22.23.2                                 |
| 分组    | 11normal、3policy组／8策略操作、12controlled seams、6lifecycle；completed32条逐一对应 |
| 连接    | 25个唯一新文件、25handles全关、0remaining、close errors空；4个使用实际initializer     |
| 来源    | 384项before/after等于freeze、sourceHashErrors空、outer sourceChanged空                |
| 包      | actual961307B与static包SHA完全相同                                                    |

32是记录组数，不能称为32个独立native DB测试：12个seams使用受控依赖。direct baseline库记录foreign_keys1／DELETE／synchronous2(FULL)；三个真实initializer事务样本分别记录foreign_keys1／WAL／synchronous1(NORMAL)。结果没有把direct条件推广为生产WAL条件。样本全部新建，路径包含／realpath／无symlink检查在源中明确，finally关库和落盘；review不重新打开留存文件。

## 支持保留的实际差异

| 对照                       | 原 `UPDATE OR IGNORE`                                                      | 其他控制实际结果                                                                             |
| -------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| baseline canonical身份冲突 | changes0、false、无scripts事件，完整父／四child不变                        | plain抛 `SQLITE_CONSTRAINT_UNIQUE`                                                           |
| 同冲突加BEFORE audit       | changes0、false，BEFORE marker保留一行，父／child不变                      | plain抛错并撤销audit；catch-false虽返回false但audit空；prefilter返回false／changes0且audit空 |
| AFTER内部NOTNULL后接marker | changes1、true，仅namespace/time改变；marker保留、child不变、有一次scripts | plain抛 `SQLITE_CONSTRAINT_NOTNULL`，父／audit回滚，无scripts                                |

canonical冲突来自实际frozen030部分唯一索引：legacy NULL namespace和同identity的canonical目标行可同时存在，认领动作触及UNIQUE。这是正常产品存储的可达冲突，未禁用约束。错误文字明确指向 `user_scripts.namespace, user_scripts.identity_name`。

BEFORE样本四组父与child完全保持；差异正是原IGNORE保留marker而其他控制不保留。catch改变返回形式不能恢复已被ABORT回滚的副作用。prefilter真正执行且明确有第四个参数，额外WHERE让trigger未运行；即使同样返回false／changes0，效果仍不同。

AFTER样本独立使用required表的NULL插入再写marker。原IGNORE允许父认领及后续marker；plain报 `NOT NULL constraint failed: proof_required.value` 并回滚语句效果。probe在两个分支都断言required表零行，该表未额外复制进evidence state，不能称其完整行已二次快照核验；该零行断言属于经来源冻结的首轮PASS。额外trigger／表明确是诊断DDL，不据此承诺任意外部schema受支持。

原父更新、native结果、事件、trigger副作用分别有明确断言，不只是“双方相等/不等”。policy与actual transaction夹具每类child种一行，复核完整4类子记录保持；normal样本child为空，未把空集合比较称为有数据child覆盖。

这些结果已足够拒绝“普通UPDATE＋catch”或“NOT EXISTS预筛选”作为默认等价迁移。public API不能直接表达原策略，而保留原函数不增加行为变化或无效抽象。没有必要为本决定再构造INSERT／REPLACE、私有dialect方案或性能矩阵。

## 原 wrapper、事务与连接合同

normal11确认非空／空namespace、空存储ID、大小写差别、clock0／1.25的原成功；missing／墓碑0／已认领／NULL equality返回false，local前缀零SQL。NULL-ID样本同时满足namespaceNULL／active，排除了被另一谓词遮蔽的无效负对照。成功完整27列只改变namespace／updated_at，其他行不动。

controlled12确认getDb→prepare→clock→run→changes1→event→changes2、七阶段原sentinel错误及停止点。local与namespace method异常在取库前。changes[1,0]发事件后false，[0,1]无事件但true；lastInsertRowid getter未读。seams不是native对象特性的证明。

真实产品函数和 `runUserScriptTransaction` 下，成功先在callback看到canonical，再在COMMIT之后发一次scripts；deferredFK样本记录callbackFinished=true、claimed=true、inTransaction=true和修改后的namespace，随后COMMIT才报FOREIGNKEY，完整父／child／audit还原且零topic。OR IGNORE并不忽略FK失败。inner rollback先真实认领后throw，外层成功只发sites，原行回滚；无外层scripts写入可掩盖泄漏。

query_only报READONLY、state不变且无事件；closed报原TypeError；current handle确认getDb identity与成功父更新。closed和current没有事件订阅，不能把六组统一说成全事件验证。native raw数组只收集成功run结果，失败run的错误和后状态有证据但不包含完整失败实参追踪。上述限度不影响保留结论。

## Findings (fixed)

原生执行前的局部问题已协调作者修复，过程在 `pre-native-review.md` 保留：NULL-ID夹具namespace修正、完整27列／child成功断言、actualpragma记录、probe／runner先落失败证据再报hash错误、provenance换行与来源标签。全部在freeze前完成，产品未动，首次native未失败或重跑。

本次读结果后直接修正非冻结 `retention-spec-draft.md` 两处措辞：closed未订阅事件，不能声称已测零通知；normal11只执行原函数，不能说原／替代成功场景已匹配。拆开query_only／closed行，将Base句改为“原函数行为已记录，不推导替代等价”。其余签名、顺序、冲突、真实COMMIT、单函数范围与有限条件准确。父已认可这两项更正，草稿仍待正式登记。

## Findings (not fixed)

无未解决的来源、因果、静态或原生证据问题。保留决定有以下明确限制：未跑完整Drizzle候选、任意binding／DDL组合、性能／峰值内存、完整app／sender／installer或所有连接场景；没有删除现有API或新增生产caller。transactional legacy函数另立切片，不被standalone结论提前完成。

## 合并后输入与正式登记

父 `after-a7e-integration-input-review.json` 为PASS，integrationHead52eccfa、CI47633338384、frozenFiles384、changed空、workerFreeze hash一致。本reviewer独立通过Git blob检查freeze中68份tracked文件与合并提交相同，并确认work／squash tree一致；执行依赖、临时输入等其余文件此前全384核对通过，父切换head后再次全数核对。提交号变化没有改变执行输入，首轮证据可以复用，无需重复native。

现在可以将作者最终报告、本复核报告与准确的保留规范搬入正式task/spec，更新迁移状态为standalone认领“已审定保留原生”。父继续该文档切片正常hooks、立即push、featureCI、受测树和精确integrationCI；不得把另一个事务函数两条UPDATE标为已保留或已迁移。

## 证据身份

路径均在 `algo-electron/tmp/` 下；first样本保持不变。复核输出 `a7f-legacy-claim-review/native-evidence-review.json` SHA `53698fae70201667842efb1284a126868a027d98c5193998218db7b8d2b1f55f`；它由只读解析完整证据生成，记录明确断言和hash，不替代原始材料。

| 产物                                    | SHA256                                                             |
| --------------------------------------- | ------------------------------------------------------------------ |
| feasibility/worker-source-freeze.json   | `73b11cd55f62662ca06d44f633cd6270fdc88fb0235634e8acd9f6541ce7e857` |
| feasibility/native-first.bundle.mjs     | `19aa34ca42b8cd8b9d0258a3e91eada0a31e4f8da692def0c48287f933ee72c7` |
| feasibility/native-first.log            | `ee44e86a200deb220865ea9ca3fdff1fb56ca0454d24e8ce0cf60462965f6b79` |
| feasibility/native-first-result.json    | `ac87048c42c9208ae90ebd6075a0260c1a055616985ea54b69d1e3ff150389a2` |
| feasibility/run-cgrRSo/evidence.json    | `c03a9244b4e808c2a60e0c93237903ff22f0c1c926e72c68d6f52e051b86747a` |
| feasibility/run-cgrRSo/completed.ndjson | `364c4fe10ea262849a7273b702025a98f9486f5c818f2285130f3735a9d0dcbb` |
| review/review-source-freeze.json        | `1e32ca1036760afb3f66204bc3e27ea2fa317e89e189a9f08420e67f75f7dff2` |
| review/integration-input-precheck.json  | `c4a553f4d5e9facfeb71880467a760027eceeadcec355f42eb8856fff05dfe02` |

上表 `feasibility/` 代表 `a7f-legacy-claim-feasibility/`，`review/` 代表 `a7f-legacy-claim-review/`。作者 `native-feasibility.md`已读，结果与原JSON一致，SHA `a79ed4c17f5254a338028d1791a5438f5a47bedfddee0647d640bb7d16bad6f7`。

## Verification

- Lint：PASS，作者explicit typed lint和最终JS lint；独立确认临时scope。
- TypeCheck：PASS，作者完整两套strict含3临时TS；旧入口和strict保持。
- Tests／native：PASS，父首次运行，独立只读审32记录组／8policy变体、25closed／零错误和完整首日志。
- 来源／合并输入：PASS，384不变、static/actual bundle一致、68tracked blob与已验收合并一致。
- 决策：**RETENTION GO，仅现有standalone一条原生语句；正式记录集成门由父继续。**
