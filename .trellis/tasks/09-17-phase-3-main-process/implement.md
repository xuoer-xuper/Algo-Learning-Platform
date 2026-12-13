# 阶段 3 执行计划

## A7a 用户脚本点查执行计划（2026-12-04）

- [x] 完成领域32处 prepare 清单、可空字段／消费者与 Drizzle 公共接口研究，提出点查组三语句作为首批。
- [x] 独立复核点查边界；前序 A6g 精确合并提交 `bd64aa4` 的集成 CI `47290889425` 通过，激活产品实施。
- [x] 实现 explicit-handle raw27／raw3 查询、内部可空 read 类型、原 mapper overload 及 by-ID 存储身份不变量；列表仅获必要的 map<UserScript> 类型参数，写入不变。
- [x] 永久独立 oracle、新增读取50／调用方9及新旧合计121通过；实际 native12通过。父代理登记新增 DB/native 与既有 identity 两套测试，保持旧断言和原生精确排除。
- [x] 独立完整复核GO、两套类型、全项目lint及UTC121通过；串行 test:all256文件4206项、全部原生/Electron/UI21及build:check通过。1042源文件和14独立复核文件稳定，原D62项及HEAD保持。
- [x] workfdc7149正常hooks/立即push，首次SSH141保留且同提交保活重试成功；PR54CI47300927609通过，squash82d44df树9378f5b一致，PR8精确集成CI47302591057通过；自动推进A7b。

父代理拥有规范、任务、runner、Git及串行原生／全量验证；实施代理拥有 userScript 点查/type/mapper/facade 和新增测试，复核代理独立检查。最多三个代理，无递归派发。规范为 `project/drizzle-user-script-detail.md`，原生 `UPDATE OR IGNORE` 能力与动态写入顺序留到各自写入切片。

## A7b 用户脚本列表计划（2026-12-04 实施 GO）

- [x] 完整消费者研究与独立设计 GO；父代理固化 `project/drizzle-user-script-lists.md` 的 NULL 行为、精确顺序和有限验收矩阵。
- [x] A7a精确合并提交82d44df的CI47302591057通过，从相同树创建codex/drizzle-user-script-lists并激活本切片。
- [x] 后端列表／共享输出／service-runtime／IPC-import-installer／update 及永久 oracle/focused/native/执行测试完成；前端纯 action-ID helper、List/Manager/InstallPage/CSS 和组件/真实 UI 测试完成。新增后端79／前端19、相关旧回归、actual native9／真实执行GM／宽窄UI2通过，首次测试准备诊断均保留。runner、规范和串行原生/UI由父代理负责。
- [x] 独立全范围复核GO，修正唯一新告警名称长度并补回归；完整类型两套/lint、UTC275及修正后56通过。actual native9、宽窄UI2和真实执行GM通过，test:all263文件4305项／UI23及build:check通过；1227非Trellis文件和45复核包文件稳定，A7a／原断言／原D62保持。
- [x] workae4618d正常hooks／立即推送，PR55CI47328367555通过；squash2d04b23与受测树9539db91一致，精确PR8CI47330133203通过，自动激活A7c物理删除。

本切片已通过本地、特性和精确合并提交上的集成门，A7c 已激活。最多三个活跃代理，无递归派发；全部身份匹配和文件引用保留 null 行，所有公共输入与非 null 既有校验不扩展。具体证据和首轮诊断见 [A7b 验收记录](./a7b-verification-2026-12-04.md)。

## A7c 用户脚本物理删除计划（2026-12-04 实施 GO）

- [x] 单条 DELETE 源码研究、独立设计复核和 `drizzle-user-script-delete.md` 规范完成，限定一个 helper 与原 wrapper initializer/import。
- [x] A7b特性CI47328367555／squash2d04b23受测树9539db91／精确集成CI47330133203全通过，从该提交创建codex/drizzle-user-script-delete，已冻结原SQL／wrapper Git来源。
- [x] 实施与新增独立 focused52／actual native12／registered caller35通过，完整类型两套／lint和新旧UTC210通过；保持其他父子写入／查询／公共类型／输入／UI，原SQL／wrapper Git来源及7处既有文件差异边界核验通过，原D62保持。
- [x] 12-05独立完整复核GO无发现，完整类型两套／lint及UTC17文件274项通过；父代理首轮all265文件4392项、全部native/Electron/UI23及build:check通过，1232源文件与12复核文件稳定。
- [x] workd523a0a正常hooks／立即push，PR56CI47502733448通过；squash64a47e3与受测树4dd04bf一致，精确PR8CI47503619461通过。自动创建codex/drizzle-user-script-create，继续A7d可行性证明。

最多三个活跃代理，无递归派发。核心实施代理拥有helper／wrapper／oracle／focused，新原生与调用方测试由第二实施代理负责；父代理拥有runner／规范／文档和串行实际原生／全量／构建及Git。本批本地及远端特性／精确集成验收均完成。

## A7d 用户脚本创建计划（2026-12-05 实施 GO）

- [x] 创建原语义与真实installer研究、独立FEASIBILITY GO；隔离候选／独立oracle、完整严格两套编译、typed lint和Git/AST来源通过。
- [x] 前序A7c精确合并64a47e3与集成CI47503619461通过，在codex/drizzle-user-script-create推进。
- [x] 第二次实际Electron187.5秒完成native96／seam32／control12／DDL4，239连接全关；small／4MiB／8MiB、EXPLAIN与源哈希证据完整。首轮180秒超时和finally日志诊断保留，不计为通过。
- [x] 独立最终候选／证据／成本评审GO；父代理接受有界成本、固化创建与事件窄例外规范并激活永久实施。
- [x] 新helper、原wrapper最小替换与独立oracle冻结；focused108／旧UTC20文件292通过；首次actualnative14组／143连接关闭、真实installer／registeredIPC32项通过。独立完整复核进行中。
- [x] 独立全范围GO，完整类型两套／lint／UTC432通过；唯一新测试PRIMARYKEY隔离修正后的native14通过。首轮all267文件4532项／UI23及build通过，1237源／12复核文件稳定（唯一独立确认的CRLF→LF转换记录保留），1232基线／原D62保持。
- [x] work8e7d0b1正常hooks／立即push，PR57CI47525537148通过；squashc86143d与受测树c0478a6c一致，精确PR8CI47527343796通过，从该合并提交创建codex/drizzle-user-script-update继续A7e。

最多三个活跃代理，无递归。核心代理与native/caller代理文件互斥；父代理拥有runner／规范／文档／Git，保持旧测试和全部其他产品。永久测试必须区分真实COMMIT与callback失败，捕获guarded listener观察后在外断言，证明new/reused/source清理和两种IGNORE结果。无发版或阶段归档。

## A7e 用户脚本普通动态更新（2026-12-06 实施 GO）

- [x] 源码研究及独立FEASIBILITY GO，草案纳入真实SAVE必选字段、冻结schema不可直接触发普通UNIQUE冲突、installer update总写state三条澄清。
- [x] 前序A7d精确合并c86143d与集成CI47527343796通过，隔离候选两套完整严格编译首轮通过；独立旧wrapper Git来源与三类候选替换核验通过。
- [x] 完整strict2／typed及full lint、独立执行前复核与首轮实际Electron85／38／10／3通过，237连接全闭、10proof／1237源未变；12plans／32cost完成，首次lint及bundler诊断保留。
- [x] 独立最终证据与成本复核GO，父代理接受有限非高频成本并固化drizzle-user-script-update.md，激活永久产品。
- [x] 核心helper／最小wrapper／精确oracle冻结，focused100及相关旧19文件399、完整types2／scopedlint通过；首次永久actualnative14组／159连接全关，4执行源稳定。
- [x] 真实SAVE／TOGGLE／普通installer43项通过；独立完整复核GO无发现，types2／full lint／UTC21文件542通过；首轮all269文件4675项／全部native-Electron／UI23和build通过，1242源／12受审文件稳定。
- [x] worka120e3c／PR58CI47632186604／squash52eccfa／testedtree3c86222a／精确PR8CI47633338384全通过，正常hooks／立即push及源保护通过；从精确合并提交继续A7f。

核心代理拥有update helper／mutations最小替换／新oracle与focused；第二实施代理拥有新增native与真实caller测试。父代理拥有runner／README／规范／任务／Git和串行实际验证，最终复核独立，最多三个活跃代理，无递归。其他产品与旧测试保持。

## A7f 独立 legacy 认领原生保留（2026-12-06）

- [x] 独立源码有限实验GO；完整原函数／SQL冻结、plain仅删ORIGNORE，真实2strict／typedlint／JSsyntaxlint及384来源清单通过。
- [x] 独立PRE_NATIVE_GO后父首轮actualnative11normal／3policy8variants／12seams／6lifecycle通过，25连接全闭、384源稳定，首bundle与静态bundle一致。
- [x] 独立最终RETENTION_GO；A7e精确集成52eccfa／CI47633338384通过，384执行输入重新核验无变化，父按持续授权采纳单条原生例外并同步规范／清单。
- [x] 独立RECORD_GO无发现，context181／173与docs首轮通过；103本地链接有效，1242产品源／384执行输入保持。
- [x] work34ed6e2／PR59CI47754378886／squashb845385／testedtreeaa89b130／精确PR8CI47756294340全部通过；正常hooks／立即push首次EPERM证据保留，同提交完整正常重试通过，1242源／384输入／原D62保持。

产品与旧测试不变。纯记录无需重复原生或完整all/build，正常钩子已完整通过。A7g在本批验收后按下节进入隔离可行性，产品仍待其独立实际证据门。最多3活跃代理、无递归。

## A7g 事务式 legacy 认领与更新（2026-12-07 实施 GO）

- [x] 前序A7f正常全门集成PR59／b845385／精确CI47756294340，从受测树创建codex/drizzle-transactional-legacy-update。
- [x] 独立源码GO_WITH_REQUIREMENTS，采纳ignored字段不可读、原namespace负对照、两层真实COMMIT和update-service第三入口四项澄清。
- [x] 隔离公共双helper／原wrapper／独立oracle与完整strict2／typedlint首轮通过；独立CORE_STATIC_GO确认486→490／355→359全部入口、原SQL／wrapper来源及3／4..20参数，有限probe／runner继续准备。
- [x] 独立PRE_NATIVE_GO后父首轮actualnative55／seams32／controls8／plans4／cost3通过；真实old/candidate installer各14场景／6成本，176连接全闭、418输入稳定，首次仅static变量名误报保留。
- [x] 独立IMPLEMENTATION_GO，父接受已测有界安装路径成本并固化drizzle-user-script-transactional-claim.md，激活最小产品迁移与永久回归。
- [x] 最小wrapper／helper、focused76／actualnative9（77closed）／真实caller39（39closed）通过；独立FINAL_GO无发现，完整types2／lint／新旧14文件255通过；首轮all271文件、4789通过/1既有跳过／全部native-Electron／UI23及build通过，1247源／12受审文件稳定，原D62保持。
- [x] work2d10583正常hooks／立即push，PR60CI47987802244通过；squash30fdbaa与受测树ec0ad49f一致，精确PR8CI47988710581通过，自动激活A7h。

核心实施代理拥有legacy-claim helper／mutations最小替换／新oracle与focused；第二实施代理拥有新增native及caller测试。父拥有规范／任务／runner／README／Git与串行实际门，最终完整复核独立。最多3活跃代理、无递归。其他产品与旧测试保持。

## A6g 站点列表执行边界（2026-12-04）

- [x] 研究两条列表的原始查询与全部消费者，包含此前遗漏的脚本编辑界面。
- [x] 独立设计复核支持一致迁移与有界 NULL 行为修正；持续推进授权已记录。
- [x] 后端负责 lists/query/types/shared/preload、凭据/parser/script 适配及独立 oracle/focused/native/IPC 回归；前端负责两类 ID/key helper、三个界面与组件/真实 UI 回归。
- [x] 主代理负责精确 runner 注册、规范/文档/任务清单、旧代码保护及串行全量验证；两个完整类型程序、lint、独立全范围复核、test:all、build:check。全量254文件4147项、原生10及UI21通过，1037源文件稳定；新测试准备错误和修正分别保留。
- [x] 正常提交钩子与推送、特性 PR53 CI `47289373861`、squash `bd64aa4` 后测试树 `6b8865ba` 一致及主 PR8 集成 CI `47290889425` 通过；继续 A7a 用户脚本点查。

规范为 `project/drizzle-site-lists.md`。不改 schema、历史迁移、种子、公共输入、凭据存储或格式版本；保留原 D 工作区和全部诊断证据。最多三个代理，无递归派发。

本地验收及已知范围见 [A6g 验收记录](./a6g-verification-2026-12-04.md)。正常 hooks／推送／特性及集成 CI 均已通过，具体提交与运行见上方完成门。

前序集成已核验：PR51 在特性 CI `47281108495` 通过后 squash 为 `fe63cc4`，与受测树 `de9ed096` 一致；主 PR8 在精确合并提交上的 CI `47282850773` 两项自动门通过（core 7m13s、renderer 2m36s）。原生输入修复 PR52 的合并提交 `5c8b548` 及集成 CI `47277672200` 也已通过。阶段 3 继续进行，PR8 仍为指向 dev 的草稿。

前置：阶段 2 合入 dev。三个 PR：`refactor/drizzle`、`refactor/main-layout`（含 kebab-case）、`refactor/main-split`。

## 已验收切片：2.0.1 加固同步（2026-11-17）

用户要求发行后继续后续工作，先把已发布安全契约同步到Drizzle分支，再做A2d。
同步分支`codex/drizzle-release-sync`基于`20ee62c`，合并`dev 7d8da9c`并保留双父祖先。
在现有C盘干净worktree处理；原D盘规划改动和`.zcode`不动，不用stash/reset覆盖。

- 最小行为缺口：Drizzle A1默认迁移接管与2.0.1持久checkpoint/明确恢复尚未组合，
  不能让Drizzle-only pending、baseline adoption或legacy恢复绕过已发布保护。
- 变更归属：connection生命周期、SQLite备份适配及必要的legacy/Drizzle历史/恢复映射；
  同步守卫/测试清单/打包说明/lockfile保留双方能力。冻结001–030、baseline SQL/meta不改。
- [x] 研究并评审组合迁移/恢复契约，记录`research/release-hardening-sync-design.md`。
- [x] 合并代码与回归，覆盖已发布v2.0.1 checkpoint、Drizzle baseline/pending失败/中断/明确恢复。
- [x] 独立复核、frozen install、全量test:all（206文件1967用例/UI11）、build:win通过；
      合并提交57690f6正常hooks推送，PR15 CI44025304964全绿并以merge317cd9f合入Drizzle；
      PR8集成CI44025992234全绿，dev/master及已发布tag不变。
- [x] PR #8目标已恢复dev（发行合并自动删除dev曾导致改向master），仍draft；同步PR须保留祖先。
- 不在这片修改题目删除/DTO政策、目录布局、版本、已发布tag或Release；不把整个阶段3标完成。

## 已验收切片 A2d：题目删除（2026-11-19）

安全同步已合入Drizzle，独立设计预检通过`research/a2d-problem-delete.md`。
在C工作树`codex/drizzle-problem-delete`基于`317cd9f`实施；原D工作树不动。

- 最小缺口：deleteProblem仍为四分支UNION+四次原生DELETE，仅将构造转换Drizzle。
- 归属：problem/mutations.ts；删除差分测试/原SQL oracle；既有native repositories测试；
  DB suite注册与README/spec。upsert、schema、DTO、IPC、布局、迁移保护、版本均不改。
- 保留raw数值instant投影与原toLocalDay校验、UNION去重和所有tombstone行为；
  缺父行仍删children但false/无通知；notes不删除。保留native transaction及commit外通知scope。
- 顶层统计为删除COMMIT后独立重算；嵌套时是inner savepoint后仍在外层事务中，不能发明aftercommit调度。
- [x] 最小生产改写与原SQL差分回归，覆盖非法时间/NULL/空ID/缺父行/实际commit与savepoint/后续日期统计失败。
- [x] 独立复核、上海/纽约各41删除用例、test:db30文件341用例/native17、
      test:all206文件2005用例/UI11及build:check通过。
- [x] 正常hooks提交dcd8991并立即推送；PR16 CI44049450301全绿，
      2026-11-19 squash85b95dc合回Drizzle；PR8集成CI44505395427全绿。
      PR8仍draft/base dev，dev/master及已发布版本不变。

## 已验收切片 A2e：Omnibox最近访问候选（2026-11-19）

最小缺口：`listRecentVisitCandidates`仍为一条native CTE/INNER JOIN及手写row断言。
只转换这一条完整查询，不提前决定其余DTO的nullable-ID政策。研究见
`research/a2e-problem-reads.md`；实施前先独立预检，按同一边界实施/复核。

- 归属：`problem/omnibox.ts`的第二候选管线；现有omnibox测试的当前schema毫秒fixture、
  独立旧SQL/排序oracle及差分回归；native repositories用例；README/spec/验收记录。
- 用相同INNER JOIN证明非空FK与旧parent ID相等，投影`recent_visits.problem_id`；
  不加过滤、cast、假泛型、不修ID、不改schema/DTO/IPC或第一候选管线和最终排序去重。
- 保留64条最近访问窗口在JOIN/查询匹配之前，只有entered_at DESC，无新tie-break；
  原LIKE转义、父/visit墓碑、raw数字毫秒、query_only及生命周期行为不变。
- [x] 独立设计预检通过（`research/a2e-problem-reads-review.md`），允许第二管线实施。
- [x] 第二管线Drizzle查询与冻结原完整函数oracle完成，第一管线/排序去重不变。
- [x] 差分覆盖64范围、匹配/转义、tombstones、null/empty IDs、0/null毫秒、
      只读/事务可见性/关闭重开/无通知；保留当前函数未转换部分的NULL ID行为。
- [x] 独立代码复核无新增问题，focused60/60、typecheck/lint及test:db374/native19通过。
- [x] test:all206文件2038用例、UI11/native19、架构/打包/docs/安全/性能全门及build:check通过。
- [x] 正常hooks提交82a0163并立即推送，PR17 CI44521575932全绿后squash0927213合回Drizzle；
      PR8集成CI44522362714全绿。PR8保持draft/base dev，不发版、不归档阶段3。

## A5e Execution Boundary (2026-11-28)

- Branch codex/drizzle-notes-create starts at integrated handoff4fe73b3 after
  PR37 and PR8CI46133166016 pass. Original D62dirty/HEAD20ee62c is preserved.
- Smallest gap: createNote's one INSERT remains native. Convert only its query
  construction, preserving original9bindings, eager prepare before second input
  getters, third getters after event, native result identity and file-first effects.
- Parent GO accepts actual-native197 and independent design review. Public CTE
  INSERT SELECT needs an aliased literal NULL for deleted_at; initial candidate
  TS2769 is retained, corrected strict candidate types pass. Implementation
  acceptance is still pending, not established by the research-only probe.
- Expected core scope: notes/create.ts, one service expression/import, tiny old
  INSERT and create-only service oracle, one focused suite. Native worker appends
  cases to the existing native/app suites; old statements/assertions stay intact.
  Parent owns spec/task/context/docs, one DB registration, exact4-to3 ratchet,
  protected accounting, serial gates and Git. No old observer change is approved.
- Explicit non-goals: all three full reads, public types/IPC/UI behavior, physical
  schema/history, storage compensation, directory move, release and phase archive.
- [x] Actual-native matrix197/zero differences, corrected strict candidate types
      and independent review; disclosed trigger spool/cost accepted without cache.
- [x] Parent frozen030/IGNORE0/factory contracts and implementation GO persisted.
- [x] Disjoint implementation: core75+IPC12, six-suite338 pass; native88/realapp44
      first run pass; source freeze836. Only one expression/import changes service.
- [x] Independent review fixes one test getter return annotation after TS2322;
      both full types/lint/format and UTC11files439 pass. No runtime/assertion fix.
      Old197native/50app-top/43app-runTests ASTs and66protected originals retained.
- [x] Parent serial DB46files1372/native88/realapp44, full231files3127/UI16 and
      build:check pass first run. All836source and66protected originals preserved;
      D62dirty/HEAD20ee62c and dev/master/v2.0.1 unchanged. No installer acceptance.
- [x] Work8e02ad3 normal hooks/immediatepush; PR38CI46152514921 passes,
      squashf27cb67 matches testedtree3129dc17 and PR8CI46153057040 passes.
      PR8 stays draft/base dev; no release/archive.

Cap3 total. A5d remains frozen; retain original protected hashes and their two
historical observer exceptions, adding three exact A5d helper/oracle/test hashes.
No success claim or compatibility qualification is inferred from mock execution.

## A5f Execution Boundary (2026-11-29)

### User-Approved Recovery Prerequisite

Approval2026-11-29: implement project/recovery-scratch-cleanup.md before resuming
integration. Existing A5f source846 and70original protected hashes remain the
baseline; retain exact checks and record only the new approved recovery delta.

- [x] Reject sync3/100 after first actual-native controlled EPERM failure;
      preserve immutable candidate source/bundle/evidence and deterministic150pass.
- [x] Core worker: exact private awaited cleanup/call-site delta, original49
      resolver cases plus33new including deferred boundary;7files172 pass.
- [x] Native worker: separate actual Electron controlled-lock suite/helper;
      parent owns DB-runner registration and Vitest exclusion, no old test edits.
- [x] First actual async native control passes with EBUSY negative cases and
      causal error/scheduled retry/release/success/fulfillment; no root-cause claim.
- [x] Parent: actual-native proof, retained incident inventory and independent
      377focused/full review; actual pnpmDB1495/all3365+UI18/build pass on848snapshot.
- [x] Normal hooks/immediate push, accepted feature squash and PR8 integrationCI.

Work9a61baf passes ordinary hooks and full test:ci. First immediate push fails141
after SSH peer disconnect; branch absent is verified, evidence retained. One
unchanged per-command SSH-keepalive retry reruns hooks and succeeds. PR40 required
CI46246688818 passes, squash50e3581 matches testedtree209e684c. PR8 integration
CI46247614712 passes; draft/open/base dev unchanged.

No original incident cleanup or in-place DB read. Finite native retry count is
not a guaranteed wall-clock bound or proof of the original OS interference cause.

### Notes Read Execution

- Branch codex/drizzle-notes-reads starts4c5e346, PR8CI46155052596 green. Original
  D62dirty hashes/HEAD20ee62c and dev/master/v2.0.1 verified unchanged.
- Gap: three native full reads and false read-ID/type declarations remain.
  Query/service owns raw reads/fallback; shared/preload/NoteList owns truthful
  outputs and minimal action/key/label safety. No schema/input/storage repair.
- [x] Candidate strict/native241/230 zero differences and independent review;
      preserve diagnostic wrong TEXT-affinity expectation failure separately.
- [x] Parent persists full scope, frozen030 qualification, batch/path/keyboard/
      schema and exact protected observer/type exceptions; implementation GO.
- [x] Correct the UTF-16 design assumption after actual Zod4.6.7 equivalence
      failure/independent source review. Parent accepts bounded pure code-point
      counting with unchanged IPC and new boundary/component/native UI coverage.
- [x] Disjoint backend and frontend implementation; append native/app cases after
      a worker slot frees. Parent registration3-to0 and docs/protected accounting.
- [x] Independent full review, both types/lint/UTC730 focused callers/protected
      ASTs; amended code-point ID policy and corrected explicit-undefined coverage.
- [x] Parent serial native93/app48/DB1495/full3365/UI18/build with stable848
      source hashes,70protected originals and retained failed evidence.
- [x] Ordinary hooks/immediate push, PR40CI46246688818/squash50e3581 and
      PR8CI46247614712 pass. Original D/evidence/hashes unchanged; no release/archive.

Historical HOLD2026-11-29: native93/realapp48, DB48files1462, notesUI2 and build pass;
846source hashes stable. Full237files3331tests/1conditional skip passes, but first
full stops on a new doc command example (corrected), second full stops in the
unchanged production recovery's verified-scratch cleanup with native ENOTEMPTY.
Original failed fixture25entries retained; one fresh unchanged4case diagnostic
passes without proving a fix. No commit/push/merge. See A5f verification and
research/a5f-recovery-cleanup-incident.md plus independent review addendum.
This earlier hold led to the approved bounded prerequisite recorded above;
integration still requires its complete gates. Do not silently change other
frozen recovery files, suppress errors or rerun until green.

Keep original70 protected hashes; only exact approved changes, not file-wide
rebaselines. No assertion relaxation, extra native queries, hidden NULL rows,
storage compensation, release or archive. Later domains/layout remain incomplete.

### A6a Site Detail: Integrated Acceptance Passed

Parent accepts exact candidate2026-11-29 after native424diff/8controls/3DDL and
supplement14diff/1providercontrol, both full strict programs and independent
design recommendation. See project/drizzle-site-detail.md and feasibility/review.
This supersedes earlier production NOTGO. Final local gates, normal hooks and
hosted feature/integration checks pass; only this bounded slice is integrated.

- [x] Freeze exact candidate, typed/raw/native evidence and independent review.
- [x] Persist exact helper/service/invariant/frozen030/security scope before code.
- [x] Core: detail.ts/crud substitution, independent site-detail-oracle.ts and
      site-detail-reads.test.ts/site-detail-callers.test.ts. Preserve all other code.
- [x] Second worker: new site-detail-native.test.ts and sites-detail-ipc.test.ts;
      no existing native-suite edits. Use production helper/oracle after core freeze.
- [x] Parent: exact2focusedDB/1native registration and exclusion; docs/protected.
- [x] Independent pinned22types/lint/UTC254; exact new-static-test removal only.
      Actualnative10, DB1570 before one static removal, full240files3473/native93+
      new10/app48/UI18/build pass on amended854snapshot. Failed full log retained.
- [x] Workfe94a4d normal hooks/immediate push; PR42CI46260979127 passes,
      squash881d809 matches testedtree469ab9ca and PR8CI46261969655 passes.

No list/nullability/security/credential/create/import policy change, no release,
phase completion or archive. Actual parent native commands are serialized.

### A6b Site Toggle/Delete: Integrated Acceptance Passed

Parent GO2026-12-01 follows exact compiled/actual-native/independent proof.
Branch codex/drizzle-site-toggle-delete starts fc34a52; parent owns native/Git.
Governing contract: project/drizzle-site-toggle-delete.md. Old reports marked
NOTGO remain historical checkpoints, superseded only for the exact two writes.

- [x] Static two-statement inventory and independent precheck: no concrete
      static incompatibility in the proposed public APIs; no execution evidence.
- [x] After A6a integration, freeze the exact candidate and independent original
      SQL/services. Keep toggle3bind/delete1bind+literal0, clock-before-prepare,
      truthiness-after-prepare, untouched RunResult and both changes reads.
- [x] Compile both complete strict programs and run fresh contained actual
      Electron/native differential matrices/negative controls before design GO.
- [x] Independently review exact candidate/evidence, then persist approval and
      disjoint implementation/test ownership. Do not infer GO from this precheck.
- [x] Core: exact helper/crud plus independent oracle and93focused regressions;
      both complete strict programs/scoped lint/format and5files212regressions pass.
- [x] Second worker: dedicated native15groups and strict IPC57 regressions,
      no old edits. One negative-control TS2322 authoring failure retained/fixed.
- [x] Parent: exact DB/native registrations and exclusion, docs/spec/protection;
      original854only3exact deltas, prior70 and retained/D inventories pass.
- [x] Independent implementation review has no blocker; both full strict programs,
      full lint and UTC9files289regressions pass. First parent actual native15 passes.
- [x] Parent first serial native15/DB51files1662/full242files3623/UI18/build
      pass on859stable source hashes. Original854/prior70/retained inventories pass.
- [x] Work602d1bb passes normal hooks/immediatepush; PR44CI46585702241 passes,
      squashb5307b3 retains testedtreea40871b5 exactly.
- [x] PR8integrationCI46587063065 passes; draft/base dev unchanged.

Preserve SQL-only builtin deletion protection, native FK cascade/sites-only
topic, unchanged IPC true-only script refresh and all A6a/old tests. No broader
site/list/security/policy or main-layout work is part of this candidate.

### A6c Site Creation: Integrated Acceptance

- [x] Initial create-only inventory and independent source review; parent applies
      precise catch/UUID/full-lint wording clarifications, without source changes.
- [x] Continuation2026-12-01 authorizes research/a6c-site-create-candidate.md
      for isolated exact proof only;859original files frozen at integrated1d9b093.
- [x] Freeze exact eager14bind candidate and independent original oracle;
      worker and independent reviewer pass both complete strict programs. Parent
      verifies original Git1d9b093 snapshots and both full oracle bodies; nine typed
      hashes remain exact. First authoring/missing-oracle compiler failure retained.
- [x] First actual native219differentals/56controlled/11negative/6qualifiedDDL
      proves original getter/JSON/UUID/clock/preparation/result/sites/id and actual
      COMMIT behavior; copied IPC seam remains controlled. Retain site-specific
      plans/cost and changed-DDL differences; explicitNULL is not universal omission.
- [x] Independent evidence review recommends bounded GO; parent explicitly
      accepts measured construction/trigger/internal-FK work and frozen030 omitted
      column qualification in project/drizzle-site-create.md before production edits.
- [x] Disjoint core111/oracle and native15/IPC112 implementation, parent exact
      registrations/docs/protected accounting. No old tests/observer changes.
- [x] Independent final review, both full types/lint and UTC503 pass; first
      actual native15/DB52files1773/app48 pass with864stable source hashes.
- [x] First actual pnpm test:all244files3846/no skips/native93+10+15+15/app48/
      UI18 and build:check pass on864stable sources. Protected/D/evidence intact.
- [x] Work818ed99 normal hooks/immediatepush, PR46CI46621173352 and squash
      458840c with exact testedtree80e80abe; PR8CI46623007913 passes. PR8 remains
      open/draft/base dev; no PR8-to-dev/master or release authorization.

Only A6c is accepted. Both lists/update/two seed statements and other phase3
work remain separate. No release or phase archive.

### A6d Site Update: Accepted Integration

- [x] Source-only inventory proposes updateSite's one UPDATE next; public API,
      dual-handle acquisition, full spread/prepare order, raw13binding/result/events,
      import and absent direct-update IPC boundaries are recorded in research.
- [x] Independent static review finds no blocker in the proposed direction;
      complete compiler-gate wording is corrected in research, no product change.
      This is not exact-candidate or implementation GO.
- [x] Continuation2026-12-01 authorizes isolated exact feasibility at476444a;
      research/a6d-site-update-candidate.md records ownership and mandatory gates.
- [x] Freeze exact eager public candidate and independent original UPDATE/
      current-service/import oracles; worker and independent reviewer pass both
      complete strict programs first try. Parent Git476444a provenance and32typed
      artifact hashes pass;864original sources stay unchanged.
- [x] Independent pre-run review approves frozen probe4754dd after probe-only
      control/trigger/savepoint proof fixes; typed16 remain exact. Parent first
      bundle/syntax pass and freeze224bundle/14pre-run artifacts. Timing is bounded
      to none/AFTER, with all4trigger-state plans, not all-trigger latency proof.
- [x] Parent executes actual-native255/controlled36/unsafe17/DDL6 plus4plans and
      12cost configurations. First harness expectation FAIL554fixtures retained;
      independently approved new probe passes with614closed fixtures. Typed16 exact.
- [x] Independent final review recommends bounded GO; parent explicitly accepts
      construction/import regressions and frozen030 limits in seven-section spec.
- [x] Permanent143focused/47IPC/native16 implemented with original oracle and
      unchanged old tests. Independent strict2/fullLint/UTC682 and final review pass.
      First native15/16FAIL from test readback observation is retained448closed;
      exact assertion-order correction independently reviewed, second16/16PASS457closed.
- [x] First actual DB53files1916 plus prior native93/10/15/15, new16 and app48 pass;
      immutable869source snapshot verifies with only approved new-test assertion move.
- [x] First actual full246files4036 without skips, native/app suites, UI18 and
      build:check pass;869source/original/protected/retained evidence is unchanged.
- [x] Work4347ba2 passes ordinary hooks/immediatepush; PR48CI46655560818 passes,
      squashb64134e matches testedtree315c33c2 exactly; PR8CI46657156617 passes.

Only new site/update.ts and one import/prepare-run expression in crud.ts are
approved now, plus new focused/oracle/native/IPC tests and exact registrations.
Core owns helper/crud/site-update-oracle.ts/site-update-writes.test.ts; native
worker owns site-update-native.test.ts/sites-update-ipc.test.ts. Parent owns
registrations, docs/spec/protection and actual serial gates/Git. Full-spread explicit
undefined and ignored-key/symbol effects stay; no patch-whitelist/no-op shortcut,
new builtin predicate or notification policy. Preserve every old test/fixture.
The source-only stale shared comment is not permission to change runtime or
protected source. Concurrency stays at most3total; no recursive delegation.

### A6e：临时库对照完成，已决定保留原生 UPDATE

- [x] Inventory the remaining two lists and two seed constructors; prefer the
      seed COALESCE UPDATE alone for the next binding-representability decision.
- [x] Independent static review confirms the UPDATE-only decision direction;
      complete production/tests strict and full-lint gate wording is corrected.
      No representation, qualification, executable candidate or product GO follows.
- [x] Trace the pinned public UPDATE builder through placeholder filling to
      native execution. No supported way to pass through the original binding
      object was identified. Both ordinary paths ignore unused properties; the
      distinguishing cases are ownership, value binding and which error occurs
      first. The current caller creates the object itself, after the INSERT.
- [x] Continue the reviewed private-payload option **for an isolated experiment
      only** at `5fa1dd7`. Preserve and distinguish the one-object/eight-argument
      outcomes; do not claim arbitrary-object parity or approve a product change.
- [x] Freeze a Git-derived native oracle, ordered candidate and service, run
      both complete strict programs and full lint; compare on fresh native DBs.
      Record differential state/errors/events, DDL, plan and separate prepare,
      reuse and seven-site startup costs. Independently review before any decision
      on the product. Do not commit, merge, release or archive this slice.

- [x] 维护者于 2026-12-02 采纳独立复核建议：正式代码保留原生 SQLite UPDATE，不实施候选，不再把这条语句列为待迁移项。见[中文实验报告](./research/a6e-seed-experiment.md)和[中文独立复核](./research/a6e-seed-experiment-review.md)。

Research is NOTGO for implementation. Preserve both eager prepares, untouched
INSERT OR IGNORE and all seed data/iteration/short-circuit result/event behavior.
ON CONFLICT DO NOTHING does not establish OR IGNORE parity. Lists require a
separate truthful nullable-ID/read-output/parser/script/credential/UI decision;
null-to-undefined must never broaden a scoped credential lookup. No public,
security, schema, recovery or old-test exception is approved. Phase3 stays open.

### A6f：临时库对照完成，已决定保留原生 INSERT OR IGNORE

- [x] 在集成提交 `b4bb730` 上冻结原生 INSERT、仅更换冲突子句的对照和实际 Drizzle builder；服务只替换 INSERT 准备入口，原生 UPDATE 和七站编排保持原文。
- [x] 包含临时候选的完整生产/测试 TypeScript 检查及项目 lint 通过；项目 lint 默认排除临时目录，不宣称覆盖临时脚本。
- [x] 两轮相同冻结包、全新 Electron 原生数据库验证通过。两轮之间相应的 30 条行为观察和 6 条 SQL/default 观察分别逐项相等，单轮关闭全部 288 个连接；完整七站计时单独记录。
- [x] 保留首次观察查询按类型别名排序导致的失败；只限定源表 ID 排序，候选与严格期望未改。分开记录正常七站、人工 NULL 参数、诊断 CHECK/UNIQUE/触发器/默认列及调用方事务。
- [x] [独立复核](./research/a6f-seed-insert-experiment-review.md)通过：源码/执行来源、142 个冻结输入、两轮原始证据与统计均核对一致；独立完整生产/测试 TypeScript 和项目 lint 通过。复核建议保留原生 INSERT，维护者决定单独记录如下。
- [x] 维护者于 2026-12-02 明确回复“采纳”：保留原生 `INSERT OR IGNORE`，从待迁移项中移除，不把 `ON CONFLICT DO NOTHING` 视为全等替换。2026-12-03 同步 PRD、设计、迁移状态、上下文及[初始化规范](../../spec/project/drizzle-site-seeding.md)。
- [x] 2026-12-03 独立复核本次 12 个文档/任务文件，无新增问题；固定 Node 22.23.2 下两套完整 TypeScript、项目 ESLint 和文档检查通过。127/119 条上下文清单、61 个本地链接及 `git diff --check` 通过；保留三条既有历史清单超长警告。产品 diff 为空，原生初始化源码与基线 SQL 等同 HEAD；本次未重跑数据库实验、UI 或构建。

见 [A6f 中文实验报告](./research/a6f-seed-insert-experiment.md)。实验阶段只做临时对照与记录；本次续办落实已采纳的保留决定。产品差异为空，两个列表仍待单独设计；A6e 已采纳的原生 UPDATE 决定继续有效，阶段 3 保持 `in_progress`。

### Earlier A6a Site Detail Candidate: NOT GO (Superseded)

Continuation2026-11-29 accepts **isolated feasibility only**, as specified in
research/a6a-site-detail-candidate.md. Branch codex/drizzle-site-detail starts
cc5bb64 after clean/equal-tree verification. Exact stored-local NULL invariant,
raw16/one-bind helper and both complete strict type programs are the candidate;
production remains NOTGO pending actual-native proof and independent review.
Parent alone runs native gates; prototype/review workers have disjoint ownership
and total concurrency remains3. No existing site or preserved evidence edits.

After A5f accepted integration, research/a6a-site-reads.md and independent
research/a6a-site-reads-precheck.md inventory3SELECTs/6write prepares. Prefer
getSiteById-only feasibility: public full16-column raw projection, one original
native bind and stored-ID local nullability proof. Exact invariant branch and
compiled/native differential evidence still require design acceptance. Do not
silently change mapper/types/lists/create/import/credential/UI policies or use
sql<string>, extra bound projection, JS input-ID substitution or NULL->undefined
credential lookup. No site code is authorized or implemented by this handoff.
Next: persist exact bounded candidate, run fresh contained actual-native proof,
independently review findings, then decide implementation GO. Keep cap3total.

### Earlier A5f Full Reads: NOT GO (Superseded By Reviewed GO)

Research/a5f-notes-full-reads.md evaluates all three remaining SELECTs together:
raw full-row projections, truthful nullable read versus string-ID create types,
exact one-bind detail and unchanged file fallback. Coherent all-three is the
preferred next candidate, not an approved production scope. Independent precheck
must enumerate UI invalid-ID/key/unknown-type policy, batch NULL lookup-before-
guard handling and precise protected observer/type adjustments. Actual public
query/native proof and governing approval precede implementation. The smaller
getAllNotes-only alternative stays available; no NULL filter/cast/extra binding,
storage repair or changed request policy is implied. Phase3 remains in_progress.

## A5d Execution Boundary (2026-11-28)

- Branch codex/drizzle-notes-content starts at integrated handoff48ba2c0.
- Gap: one content UPDATE remains native; preserve original four raw binds and
  file-first service behavior using a public scalar CTE, not plain reordered SET.
- [x] Actual-native feasibility92, candidate strict types and independent design
      precheck accepted; explicit helper/event/catch and two observer exceptions
      persisted. PR8CI46110868010 passes; parent GO2026-11-28, cap3 total.
- [x] Worker1 helper/one substitution/tiny oracle/focused tests+approved observer;
      worker2 append-only native/app cases+approved observer, unchanged runner.
- [x] Parent one focused registration, exact5-to4 ratchet, README/context sync;
      scoped lint/format, docs/architecture22 and initial native81/realapp36 pass.
- [x] Independent complete review finds no issues/fixes; prior187native/40app AST
      statements retained except approved classifiers; both types/lint/format and
      UTC9files352 pass. Protected62exact+1authorized file retains original hashes.
- [x] Parent serial DB45files1297/native81/realapp36, full229files3040/UI16 and
      build:check pass first run;832source hashes/protected/D62dirty preserved.
- [x] Work640c557 normal commit/immediate push; PR36CI46131000311 passes,
      squashf169848 matches tested tree and PR8CI46131596412 passes. PR8 stays
      draft/base dev, no release/archive.

Create and three full-row reads remain; no public type/IPC/UI/schema/history or
dual-store repair. Earlier A5c NOTGO is superseded only for this reviewed content
slice, not broader notes work. Phase3 and its parent remain in_progress.

### Earlier A5e Candidate: Construction-Only NOT GO

Research/a5e-notes-create-feasibility.md and independent preliminary precheck
recommend actual-native proof of a public nine-parameter CTE/ten-column INSERT
SELECT with an eager prepareCreateNoteInsert(db).run facade. Construction-only
capture is not native acceptance. Preserve preparation before second parent/title
getters, third getters after event and all file effects. Explicit frozen030
omitted-deleted_at qualification and a separate create IGNORE0 exception require
parent acceptance after actual proof. Do not begin production work, weaken traces
or broaden full-row/nullability/UI/storage policy. All four native boundaries
remain until a separately approved implementation is validated and integrated.
The later A5e execution section supersedes this research-only NOTGO after actual
native proof, independent review and governing approval; acceptance is pending.

## A5c Execution Boundary (2026-11-28)

- Branch codex/drizzle-notes-delete starts at A5b squash26be448.
- Gap: final notes DELETE remains native; convert only this statement, preserving
  lookup/missing short-circuit, files-first effects and native results/events.
- [x] Research/independent precheck accepted; explicit-handle DELETE and original
      service/batch/native semantics persisted. Content remains separately deferred.
- [x] PR8CI46106465603 passes; parent GO2026-11-28, cap3 total.
- [x] Worker1 helper/substitution/tiny independent oracle/focused suite; worker2
      native/app additions only, reusing previous deletion cases and unchanged runner.
- [x] Parent focused registration, exact6-to5 ratchet and README/spec/context sync;
      scoped runner lint/format, docs and architecture22/22 pass.
- [x] Independent review fixes only authorized A5a DELETE observer qualifier;
      UTC8files309/both types/lint/format pass; prior native/app ASTs preserved.
- [x] Final DB44files1254/native75/realapp34, full228files2997/UI16/build pass;
      829source hashes stable,59protected exact+1approved observer/D62dirty preserved.
- [x] Workdbc50d7 normal hooks/immediatepush; PR34CI46108945322 passes,
      squashf1a5d5d same tested tree; PR8CI46109392717 passes.

DELETE is integrated; no content/create/full reads, IPC/UI,
schema/history/storage repair, release or phase archive. Phase3 remains active.
Next scope is NOT GO: content raw-binding/CTE feasibility needs actual-native
and independent design review, or separately review full-row nullable/type/UI
contracts. Do not weaken existing trace tests or infer broad notes approval.

## A5b Execution Boundary (2026-11-28)

- Branch codex/drizzle-notes-title-type starts at handoff squash41ef2e6.
- Gap: title/type metadata UPDATEs still use native SQL. Convert only query
  construction, preserving native bindings/results and all service orchestration.
- [x] Independent research/precheck accepted; parent persists explicit-DB write
      exception, raw BOTH SET placeholders, RunResult/two-changes-read contracts,
      disjoint test ownership and actual-driver acceptance before implementation.
- [x] Handoff PR8CI46101370107 passes; parent GO2026-11-28, cap3 total.
- [x] Worker1: explicit helpers/two substitutions, independent old oracle and
      focused differential suite. Worker2: native/app additions only, preserving
      previous groups and existing isolated runner lifecycle.
- [x] Parent: focused DB registration, exact8-to6 SQL ratchet and README/spec sync.
- [x] Independent full-diff review fixes two test typings; both types/lint/format
      and UTC7files261 pass. No production finding; prior native/app ASTs preserved.
- [x] Parent final DB43files1206/native71/realapp32, full227files2949/UI16 and
      build pass. All826source/57protected hashes and original D62dirty preserved.
- [x] Work8a32133 normal hooks/immediatepush; PR33CI46105693154 green,
      squash26be448 same tested tree; PR8CI46106465603 green.

No other notes/full-read/IPC/UI/storage repair, release or phase archive. A5a
handoff work6189c5a/PR32CI46100897809/squash41ef2e6 has identical tested tree.
Phase3 and parent remain in_progress; PR8 stays draft/base dev.

## A5a Execution Boundary (2026-11-27)

- Branch codex/drizzle-notes-file-path starts at integrated299b0e3, after PR30
  featureCI45993272623 and PR8CI45994240435 pass. Parent GO2026-11-27.
- Gap: four identical native file-path lookups still require handwritten row
  assertions; convert only those reads to a shared public-builder query.
- [x] Inventory and independent precheck accepted; governing docs/spec persist
      explicit-handle row return, damaged-DDL diagnostic qualification, real-app
      native harness and parent-owned runner/config/ratchet decisions before GO.
- [x] Worker1: helper/four call sites, frozen old lookup/method/batch oracle,
      focused differential regression and append-only native query groups.
- [x] Worker2: isolated actual Electron/SQLite/storage/protocol test; only the new
      notes-file-path-storage.test.ts file, coordinated oracle imports if needed.
- [x] Parent: dedicated notes runner with split ESM to defer transitive externals
      and checked workspace cleanup after child exit; unchanged coach, DB registrations, exact
      Vitest exclusion/ratchet12-to8 and repository/notes/test READMEs.
- [x] Independent full review; both typechecks/lint and UTC6files164 focused/
      callers pass, original AST/native preservation and runner ownership verified.
- [x] Parent serial native65/realapp21, DB42files1109, full226files2852/UI16 and
      build pass;823source hashes and53protected paths stable, original D62dirty intact.
- [x] Work0e4054a passes normal hooks/immediate push; PR31CI46099297905 passes,
      squasheafbed7 has the same tested tree, PR8CI46099803141 passes. Keep PR8draft/
      base dev, no release or phase archive.

No full-row/type/IPC/UI/other notes writes or dual-store fixes in A5a. Later
notes slices still require bounded design review; phase3 remains in_progress.
Next A5b research/a5b-notes-title-type.md and independent precheck
research/a5b-notes-title-type-review.md recommend exactly title/type UPDATEs;
parent must persist explicit-handle write/raw-placeholder/native-result/error
and test ownership contracts before GO. Alternate-driver probes are not native
acceptance. No A5b production code is included in this handoff.

## A4d Execution Boundary (2026-11-27)

- Branch codex/drizzle-stats-recompute starts at A4c squashaacbff0 after
  PR28CI45978229533 and PR8CI45979282462 pass. Parent GO2026-11-27.
- [x] Independent design/reconciliation review and explicit parent acceptance of
      runtime frozen030 compatibility, late NULL failure, notification exceptions
      and A4d/R1 exact-path freeze with a separate future R2 relocation gate.
- [x] Runtime worker: new recompute-runtime.ts, import-only recompute.ts change,
      frozen independent old cores/wrappers oracle, focused differential/native tests
      and verify.mjs registrations for both focused and historical guard files.
- [x] Historical-guard worker: stats-recompute-history.test.ts pins accepted-base
      bytes/direct execution graph and migration-only explicit-DB independence.
- [x] Independent complete review, both typechecks/lint and caller regressions.
- [x] Parent serial DB41files1046/native60, full225files2789/UI16 and build pass;
      unchanged warmed benchmark0.97ms<50ms, history/recovery and819source/D hashes.
- [x] Work78f33b9 passes normal hooks/immediate push; PR29CI45989652010 passes,
      squashfb0dd45 has the same tested tree; PR8CI45991420238 passes.

R2 entry requires a separately approved historical-island relocation plan; exit
requires exact change accounting, graph/history/recovery equivalence and final
layout acceptance. Neither permission nor waiver is inferred from A4d.

A5a now follows its separately approved boundary above. The prior inventory and
precheck retain their historical future/not-approved status; governing approval
is this plan/design/PRD and project/drizzle-notes-file-path.md, not research alone.

## A4c Execution Boundary (2026-11-27)

- Branch codex/drizzle-insight-lists starts at squash93c0df2 after A4b2
  featureCI45955883109 and PR8CI45958456569 pass. Parent GO2026-11-27.
- [x] Independent precheck and explicit parent acceptance of nullable outputs,
      joined revisit ID witness and bounded Dashboard key/URL-action policy.
- [x] DB: four reads/internal types, frozen SQL oracle/differential suite,
      native repository groups and DB runner registration.
- [x] Consumer: three output ID schemas, indexed dashboard types/required tuple,
      tagged keys and focused schema/component/AI regressions.
- [x] Independent full-slice review, both typechecks/lint and focused callers;
      two native-test assertion defects fixed without changing production behavior.
- [x] Parent serial DB985/native52, full223files2728/UI16 and build pass;
      all815 source hashes plus original D62dirty/schema/030 unchanged.
- [x] Work54f0c25 normal hooks/immediate push; PR28CI45978229533 passes,
      squashaacbff0 has the same tested tree; PR8CI45979282462 passes.

Recompute A4d follows its separately accepted boundary above. Phase3 stays active.

## A4b2 Execution Boundary (2026-11-20)

- Begin after A4b1 integrated acceptance, separate branch from refactor/drizzle.
- Active branch codex/drizzle-streak starts at squash4d60368; A4b1 feature and
  PR8 integration CI passed before implementation GO on2026-11-25.
- [x] Independent precheck approved; parent accepts unchanged streak output and
      exact per-argument day validation/clock order with stats-local nullable guards.
- [x] Implement only streak SELECT and dayDiff; independent old loop/helper
      oracle,78 differential cases/four native groups and DB runner registration.
- [x] Independent full-slice review has no findings/fixes; both types/lint/format,
      UTC8files280 and other three zones80 each pass; original AST/SQL confirmed.
- [x] DB854/native48, full219files2568/UI16 and build:check pass; four-zone
      streak78 each,810 source hashes and original D62dirty unchanged.
- [x] Workc45e86f passed normal hooks; bounded UI incident investigation then one
      unchanged push retry green. PR27CI45955883109/squash93c0df2 and PR8CI45958456569
      pass; tested tree identical. See A4b2 verification and prepush incident review.

## A4b1 Native UI Blocker (2026-11-23)

- [x] Actual CDP stacks and independent review identify router burst-effect misuse;
      parent approves bounded direct-update/native-snapshot split, not warning filters.
- [x] Implement only ShellRouter lifecycle fix and transition tests; original-source
      regression proof, both typechecks and scopedlint, independent review.
- [x] Re-run exact native daily spec with final line-animation screenshots, then
      full/native/build gates with fresh source snapshot before ordinary commit/push.

## A4b1 Execution Boundary (2026-11-20)

- Branch codex/drizzle-daily-trends, baseA4a squashac7478d after both CI gates.
- [x] Independent precheck and explicit parent acceptance of nullable read types
      and limited chart safety exception, not full old-UI equivalence.
- [x] DB worker: trends.ts four reads, frozen oracle/differential suite, native
      repository groups and verify.mjs DB registration; exact clock/prepare retained.
- [x] Contract/UI worker: three local_day output schemas, DailyActiveStat alias/
      AI shared type, ordinal TrendPanel axes/labels and schema/AI/loader/component/
      real UI regressions. No loader/runtime exporter/privacy rewrite.
- [x] Independent full cross-layer review, both typechecks/lint/focused regressions.
- [x] Parent serial native/full/build, chart point/Tooltip UI assertions and visual
      screenshot inspection, stable source/D hashes. Preserve data/inputs/versions.
- [x] Work66760b6 normal hooks/immediate push; PR26CI45606492783 passed,
      squash4d60368 has the same tested tree; PR8CI45608688612 passed.

Streak A4b2, list A4c and historical-aware recompute A4d remain separate. This
boundary does not approve their implementation or complete the parent phase.

## A4a Execution Boundary (2026-11-20)

- Branch codex/drizzle-stats-basic, based on A3b2 squashfa13260 after both CI gates.
- Gap: three basic stats reads still use native queries/manual assertions. Keep
  existing behavior, public signatures and caller ownership; no query consolidation.
- Implementer owns only three functions/imports in stats/insights.ts, independent
  stats-basic-reads-oracle.ts, stats-basic-reads.test.ts, native repository cases
  and DB runner registration. Parent owns spec/docs/task/Git and serial gates.
- [x] Full A4 inventory and independent A4a precheck approved; parent records
      raw aggregate/time, native overflow and unchanged public contract before coding.
- [x] Three reads implemented with43 independent differential and4 native groups;
      INTEGER overflow seeds exact literals/typeof. Per-read full state/ledger checked.
- [x] Independent review fixes native fixture-only migration-clock comparison;
      no product findings. Both typechecks/lint and5files103 focused tests pass.
- [x] Corrected test:db677/native40, test:all2364/UI14 and build:check pass;
      802product/config/test hashes and original D62dirty unchanged.
- [x] Worke98da9b normal hooks; initial prepush Windows EPERM investigated without
      source change,3x49focused and fullhook retry green. PR25CI44725568294/squash
      ac7478d/PR8CI44728103063 green; tested trees identical.

A4b nullable daily keys, A4c nullable insight IDs and A4d historical migration-aware
recompute remain separately designed work; no silent scope expansion.

## A3b2 Execution Boundary (2026-11-20)

- Branch: `codex/drizzle-first-ac`, created from merged A3b1 integration.
- Gap: two firstAc.ts mutations still use native SQL/manual row assertions.
  Convert using real Drizzle SELECT/UPDATE without changing the accepted state,
  prepare/iteration, native-error, day or notification contracts.
- Implementer owns firstAc.ts, frozen original first-AC oracle, new differential
  suite, native repository cases and DB runner registration. Parent owns metadata,
  spec/docs, serial global/native/UI/build gates and Git; reviewer owns evidence.
- [x] Independent A3b2 design approved; parent records explicit accepted boundary
      before implementation. A3b1 must finish feature/integration CI first.
- [x] Two mutations implemented;77 frozen-oracle differential cases and6 native
      groups cover status/day/raw-value/iterator/prepare/trigger/transaction branches.
- [x] Independent complete-diff review no findings/fixes; both typechecks/scoped
      lint and6files175 focused/caller tests pass; oracle AST/SQL verified.
- [x] Serial test:db634/native36, test:all2321/UI14 and build:check pass;800
      source hashes/D62dirty stable. Real deferred-FK COMMIT and UTC/NewYork77 each pass.
- [x] Workeb5103f normal hooks/immediate push, PR24CI44691480140 green;
      squashfa13260 same tested tree; PR8CI44692300627 green.

A4 statistics and later domains/layout remain unfinished. Do not archive phase3.

## A3b1 Execution Boundary (2026-11-20)

- Branch: `codex/drizzle-submission-upsert`, based on A3a squash001e23a.
- Gap: submission duplicate lookup/INSERT still native/manual assertion. Convert
  this one mutation with explicit frozen030 compatibility scope; do not touch
  firstAc.ts, read queries, orchestration, schema or runtime validation.
- Implementer owns submission/mutations.ts, independent original function oracle,
  submission-upsert differential tests, native repository cases and DB suite list.
- Parent owns accepted boundary/task/spec/README, serial gates, Git/handoff.
- [x] Research and independent precheck approved supported030 scope; parent
      explicitly accepts it and records excluded DDL/view differences, startup/count
      guard limits and damaged-column diagnostic spelling differences before coding.
- [x] Prepared lookup/INSERT and original ordering/raw-time/duplicate/IGNORE
      semantics implemented with independent40 differential and4 native cases.
- [x] Independent full-diff check: no actionable issues or product fixes; both
      typechecks/scoped lint and oracle/trace/caller-focused regressions pass.
- [x] Parent test:db557/native30, test:all2244/UI14, build:check pass; all798
      product/test hashes and original D62dirty preserved.
- [x] Work6674920 normal hooks/immediate push; PR23CI44684516349 green,
      squash1a39af0 into Drizzle; tested tree identical and PR8CI44685222637 green.

A3b2 updateFirstAc/recompute and later domains/layout remain unfinished.

## A3a Execution Boundary (2026-11-20)

- Branch: `codex/drizzle-submission-reads`, based on A2g squash `6c42a38`.
- Gap: four submission reads still use native SQL/manual rows; SELECT* returns16
  fields and NULL IDs while the14-field type and timeline schema deny them.
- DB implementer owns submission queries/types, problem row type alias, frozen
  SQL oracle/new differential suite, native repository cases and DB registration.
- Cross-layer implementer owns Coach internal Map type, timeline output schema,
  known ContextGatherer fixture additions, timeline/metrics/schema tests. No
  renderer or ContextGatherer production change; no query/mutation changes.
- Parent owns specs/task/README/architecture docs, serial full/native/UI/build
  gates, Git and handoff. Workers preserve other owned edits; no recursive agents.
- [x] Research and independent precheck approve all4 reads; fixed AC literal must
      preserve the exact original aggregate parameter count and native failure limit.
- [x] Implement four reads, schema-derived full rows/alias, nullable timeline and
      internal Map policy; independent43-case SQL oracle and native3 new cases.
- [x] Independent full-diff check found no issues;5 files192 focused tests and
      both typechecks/scoped lint pass. No product/test changes during final gates.
- [x] Parent test:db517/native26, test:all2204/UI14, build:check serially pass;
      all796 product/test hashes and original D62dirty baseline unchanged.
- [x] Work1e46732 normal hooks/immediate push; PR22CI44680385928 green and
      squash001e23a into Drizzle. PR8CI44681049295 green, draft/base dev unchanged.

No A3b writes, later domain queries, main-layout/splits or release work in A3a.

## A2g Execution Boundary (2026-11-20)

- Branch: `codex/drizzle-recent-problems`, based on `32cd84d` in the C worktree.
- Gap: recent SQL/type declarations hide nullable IDs and the sidebar offers
  internal actions the existing main route predicate rejects. Preserve query
  results and site navigation; explicitly disable only unaddressable actions.
- DB implementer owns problem queries/types and shared problem output schema,
  independent recent SQL oracle/differential tests, native repository cases and
  DB suite registration. No other domain or schema/migration changes.
- UI implementer owns pure shared ID helper, unchanged main reuse, sidebar/home
  keys and invalid actions, minimal local CSS, focused component/browser tests
  and affected local READMEs. No generic widget or input-route changes.
- Parent owns task/spec/architecture docs, serial global/native/UI/build gates,
  Git integration and handoff. Workers must not revert each other's edits.
- [x] Research and independent design precheck establish typed LIMIT placeholders,
      exact route-predicate sharing, persistent accessible explanation and tuple keys.
- [x] Implement bounded DB/output-type and UI/helper changes with independent tests.
- [x] Independent full-diff check: no findings; both typechecks/lint and9 files161 tests pass.
- [x] Parent test:db474/native23, test:all2157/UI14, build:check pass; responsive
      invalid-ID screenshots inspected. Original D62 dirty hashes unchanged.
- [x] Work377cf4f normal hooks/immediate push; PR21CI44675893865 green, squash
      6c42a38 into Drizzle. PR8CI44676609924 green; draft/base dev, no release/archive.

Then continue submission and stats queries using separately reviewed boundaries.
The remaining main-layout/splits and later phases are not completed by A2g.

## A2f Execution Boundary (2026-11-20)

- Branch: `codex/drizzle-problem-read-contract`, based on `6b66ad5` in the C worktree.
- Gap: remaining native detail/visits/omnibox queries hide reachable nullable IDs.
  Replace those complete query boundaries and make their output types truthful.
- Production ownership: `problem/queries.ts`, `problem/omnibox.ts`,
  `problem/types.ts`; shared problem/submission/coach output schemas only for the
  nullable IDs actually emitted. Preserve recent-list implementation, other
  queries, renderer behavior, input validation and connection ownership.
- Test ownership: independent original-SQL oracle; focused detail/visit and
  omnibox differential cases; real Electron repository coverage; DB suite list,
  affected README and contract tests. Parent owns task/spec/docs and full gates.
- [x] Independent design precheck approved; SQL-bound identity projection is
      required (not JS input replacement), and existing embedded submission ID schema
      becomes nullable. See `research/a2f-nullable-contract-review.md`.
- [x] Implement and compare raw rows/errors/events, null/empty/literal IDs,
      tombstones, ordering/limits, raw instants and lifecycle against frozen SQL.
- [x] Independent code check found no actionable issues; both typechecks/lint,
      independent focused156 and native22 passed. `test:db`31 files433 tests passed.
- [x] Parent `test:db`433/native22, `test:all`2104/UI11, `build:check` passed.
- [x] Work4cef9ea正常hooks立即推送；PR19CI44657463867通过，squash2112734
      合回Drizzle。PR8集成CI44658098990全绿。
- [x] PR19 merged into Drizzle; PR8 remains draft/base dev. Session19 and this
      handoff record bounded completion without archiving phase3 or changing v2.0.1.

A2f deferred recent-list nullable-ID actions; the A2g boundary above now governs them.
No active phase is complete merely because this slice is accepted.

## 启动切片 A0（2026-11-07）

用户已授权合并阶段2并继续后续任务；阶段2的dev CI通过。先在`refactor/drizzle`执行A0，
不把后续查询替换/目录迁移一起混入首批。具体决策以design §0为准。

- [x] 固定Drizzle0.45.4/kit0.31.11，配置schema生成命令。
- [x] `src/main/db/schema.ts`精确描述030后25表与82个timestamp_ms列。
- [x] `src/main/db/client.ts`提供无副作用的既有连接包装，不开第二库。
- [x] 生成SQL临时库和现有0→30库做结构/约束等价；Date/epoch0/null/BLOB/事务回滚验证。
- [x] 两次typecheck、lint、test:all、build:check与独立检查通过（194文件/1574用例、UI11/11）。
- [x] A0提交`e1e3ae0`已推送，PR #8 CI `42337708058`通过。
- [x] A0收口后执行A1安全迁移账本/打包资源；业务查询留到后续独立切片。

验收记录：[A0 Drizzle基础](./a0-verification-2026-11-07.md)。A0不接管生产迁移，不宣称整个阶段3完成。

## 当前切片 A1：安全迁移基线接入

- [x] 编译可信migration标识与resourceloader，禁止路径逃逸/未知hash/journal顺序错误。
- [x] legacy连续台账、baseline物理schema和Drizzle记录prefix校验，安全baseline adoption。
- [x] 默认异步安全入口装配legacy/Drizzle，pending合并备份与兼容failurekeys；explicitoverride保持。
- [x] 打包SQL/journal到resources并测试，架构守卫覆盖新DB路径且不放开其他main模块SQL。
- [x] 增加fresh/历史升级/结构漂移/坏台账/资源/后续失败恢复/重试阻断/原生打包验收。
- [x] 独立复核无遗留问题；test:all197文件/1665用例、UI11/11、build:win通过。
- [x] A1提交`1ba968b`已推送，CI `42373778745`两项全绿；继续A2a。

验收记录：[A1安全迁移接管](./a1-verification-2026-11-07.md)。基线SQL/冻结legacy未改，用户原库未操作。

## 已验收切片 A2a：题目总览只读查询

详见 `research/a2-problem-queries.md`；A1与A2a均已推送且CI通过。

- [x] 只转换 `problem/overview.ts` 四条查询，保留同步输出、日期边界、现有tombstone语义及零值。
- [x] `problemOverview.test.ts`覆盖空库、nullable ID计数、distinct/day边界、tombstone、epoch0、
      毫秒、旧SQL结果对照、关闭重开与无写入/无通知；接入test:db并补原生ABI用例。
- [x] 独立复核、typecheck/lint、test:db、test:all；更新领域README及规范。
- [x] 提交`3869fe2`已推送，CI `42375070997`两项全绿；最新build:win也通过。

验收记录：[A2a题目总览](./a2a-verification-2026-11-07.md)。阶段3仍in_progress，PR #8保持draft。

## 已验收切片 A2b：按平台题号查找ID

- [x] 只转换 `findProblemIdByPlatformKey` 的单条SELECT；原string/null接口已经覆盖nullable ID，
      保留empty-string ID、大小写敏感、精确绑定和deleted_at=0过滤，不改其他queries/mutations。
- [x] 对照原SQL测试命中/缺失/平台key不匹配、引号/通配符字面量、NULL/空ID、tombstone、
      只读/无通知/关闭重开；独立复核通过，DB25文件/172用例及原生14/14通过。
- [x] 提交`5b13d85`已推送，CI `42379159788`全绿；上轮日志提交已随UI诊断推送。
- [x] upsert已研究/独立复核bound-null策略可保留现有行为；DTO读查询政策仍未决定。
      null-ID UPDATE不更新但仍通知，不能悄悄改成isNull/按平台key更新或conflict-upsert。

## 已验收切片 A2c：题目 upsert

设计见 `research/a2c-problem-upsert.md`，独立复核和完整门通过，已提交推送且CI全绿。

- [x] 仅替换upsert的三条语句并移除旧row断言，保留真实bound-null UPDATE、六列SET、时间/标题/字段/通知契约。
- [x] 35个新oracle/事务/异常/nullableID回归接入test:db，并补原生Electron场景。
- [x] 独立复核、typecheck/lint、test:db26文件207用例、test:all201文件1737用例/UI11通过。
- [x] build:win通过，包含NSIS和真实打包双实例/资源台账。
- [x] 提交`2bba47e`已推送，CI `42381032242`两项全绿；最新build:win/打包资源和UI门通过。

验收记录：[A2c题目Upsert](./a2c-verification-2026-11-07.md)。A2d删除已完成，
见本页顶部和[A2d验收](./a2d-verification-2026-11-17.md)；DTO读查询/omnibox仍待独立切片。

原生tab-drag诊断已单独交付；`research/a1-pre-push-drag-incident.md`保留未定位的瞬时
失败证据，不能以复测通过宣称根因已修。若再次失败先读取新增附件，再决定后续修正。

## 独立验收：原生 UI 失败诊断

- [x] 有界事件/finishDrag观测、失败窗口状态附件；不改产品行为、断言、超时或重试策略。
- [x] 15个行为测试验证记录容量、调用方返回/错误传播、只读快照和失败附件保留原错误。
- [x] 独立复核与真实UI门通过（完整门200文件/1702用例、UI11/11）；若再次失败使用新证据分类，不无限重复推送碰绿。
- [x] 诊断独立提交`a8f093e`正常推送，CI `42378532852`全绿，同时带上未推送日志提交`7d35ed0`。

## PR A：Drizzle（`refactor/drizzle`，约 4 天）

- [x] Drizzle依赖、`drizzle.config.ts`、`src/main/db/client.ts`、`schema.ts`（25表，A0先验证）。
- [x] schema代码经`drizzle-kit generate`生成基线，与030结构验证后固定；A1安全`migrate.ts`三路径引导及Drizzle-only pending备份 + 测试。
- [ ] 逐域改写查询（顺序：problem → submission → stats → notes → site → user-script → credential → cookie → coach → rating → ai → backup），保留 A6e/A6f 两条初始化语句及其他已明确的原生例外；每域改完跑 `pnpm vitest run tests/db tests/<域>`。
- [ ] `BARE_SQL_BUDGET` 守卫改规则；`learningDataExport.ts` 35 处裸 SQL 改 Drizzle 批量。
- [x] `electron-builder.json5` `extraResources: drizzle/`；`tests/packaging` 白名单；`test:packaged-app` 验证打包后迁移可运行。
- [x] `DATABASE_SCHEMA.md` 标明schema映射及Drizzle台账；`DATABASE_MIGRATION_ROLLBACK.md` 加Drizzle流程，域查询变化时继续同步。
- 验证：`pnpm test:all`；三份 fixture 库启动。commit 拆分按域。

## PR B：目录迁移 + kebab-case（`refactor/main-layout`，约 3 天，零逻辑变更）

- [ ] 写迁移脚本 `scripts/migrate-main-layout.mjs`：按 design §1 域映射表 `git mv` + 重命名 kebab-case + 批量改 import 路径（用 `ts-morph` 或 `tsc` 报错驱动修正）。
- [ ] `vite.config.ts`、`electron-builder.json5`、`tsconfig*.json`、`vitest.config.ts`、`tests/architecture` 路径常量、`tests/packaging` 白名单同步。
- [ ] 测试文件同步 `git mv` 到 `tests/unit/services/{domain}/`（临时，阶段 5 再分 lib/procedures）。
- [ ] 每域 README 随目录移动并改路径。
- [ ] 文件名守卫（自写 `check-architecture.mjs` 规则：非 `.tsx`、非 `use*.ts` 的文件必须 kebab-case）。
- 验证：`git diff -M90% --stat` 全是 rename；`pnpm test:all`。单 commit `refactor(main): 主进程迁到 src/main 模板布局并统一 kebab-case`。

## PR C：拆分与收敛（`refactor/main-split`，约 3 天）

- [ ] `index.ts` / `bootstrap-services.ts` / `app-context.ts` / `create-shell-window.ts` / `shell-shortcuts.ts`；守卫禁模块级 `let`。
- [ ] procedures 化：为每个 handler 建 procedure 文件（先脚本生成骨架，再把 handler 体移入）；3 个胖 handler 主体下沉；handler 体 ≤ 5 行守卫。
- [ ] TabManager 五分（design §5），每步跑 `tests/browser`。
- [ ] CoachOrchestrator 四分（design §6），每步跑 `tests/coach`。
- [ ] 收敛：`atomic-json-snapshot-store.ts`、`timing.ts`、`typed-emitter.ts`、`createGuardedIpc`、`site-registry.ts`、`randomUUID`、去重函数。
- [ ] `AppError` 基类 + 5 子类；procedure 全部 `logger.scope`。
- [ ] `SYSTEM_ARCHITECTURE.md` 重写目录树与数据流。
- 验证：行数守卫；jscpd < 2%；`pnpm test:all` + `pnpm build:win`。commit 按拆分对象。

## Review Gates

- 每PR验证后squash合入dev；发版遵守项目master/release-it规则，需要单独授权，不在dev自动打alpha tag。
- 阶段结束安装包在 rc.1 userData 升级启动 + 七站手测提交监测（红线 §6）。

## Rollback

- PR A：revert 代码，数据不受影响（同 schema）。
- PR B：revert 单 commit 即整体回退。
- PR C：按拆分对象 commit，可单独 revert。

## CI/native input recovery (2026-12-03)

- [x] User authorizes fixing the three recorded failures; isolate from PR51 on
      codex/ci-native-input-recovery. [Plan](./research/ci-native-input-recovery.md).
- [x] Confirm installation error handling and reproduce bounded transient recovery.
- [x] Reproduce pointer capture loss and verify cleanup without duplicate commits.
- [x] Maintainer identifies manual input/window movement; controlled input reproduces
      Tooltip clearing. Center normal fixtures and retain all daily contracts; original
      daily/drag3/3 and new native capture-loss1/1 pass. No chart-product repair.
- [x] Independent cross-review, focused/full/native/UI19/build gates and spec
      synchronization pass. Final full247files/4058tests; startup-cleanup test delta
      rechecked with test types, scoped lint and actual native1/1.
- [x] Work637c17b passed normal hooks/push and PR52CI47129128148. On2026-12-04,
      user-approved squash5c8b548 preserved testedtree852fb9c8; PR8CI47277672200
      passed247files/4058tests and UI19/19. Stage3 remains in_progress.

## A7h GM 值读取（2026-12-08 实施 GO）

- [x] 完整源码/消费者研究及独立DESIGN_GO，前序A7g精确集成通过，父固化规范并从受测提交切出codex/drizzle-user-script-value-reads。
- [x] 核心helper/两query/type最小替换与独立oracle/focused27完成；首格式化/lint/来源审计通过，30无关顶层声明和原mapper保持，四份SQL精确相同。
- [x] native10/13closed和真实runtime3/3closed首执行通过，runner/4README及docs已同步；首次命令相对exe路径未启动诊断保留，仅改绝对路径执行同bundle。
- [x] 独立FINAL_GO、完整2types/full lint/UTC166通过；父串行native10/13closed、all273文件4820项/全部native-Electron/UI23及build通过；1252source/12reviewed和原D62保持。
- [x] workadba3b2正常hooks/立即push，PR61CI48019353308通过，squashd76f8a1同受测树850f4c89，精确PR8CI48021066473通过，自动继续A7i。

最多3活跃代理、无递归；实施文件互斥，父拥有runner/文档/Git与实际原生/全量门。

## A7i GM 值删除（后续设计，未激活）

单条DELETE设计及draft spec获独立DESIGN_GO/DRAFT_SPEC_GO；直接通知与外层事务缓冲范围已明确。仅在A7h精确集成CI通过后固化规范并实施，当前无A7i产品改动。见[设计](./research/a7i-user-script-value-delete-design.md)和[独立复核](./research/a7i-user-script-value-delete-design-review.md)。

## A7i GM 值删除（2026-12-08 实施 GO）

- [x] 独立DESIGN_GO/DRAFT_SPEC_GO、A7h精确集成通过、固化规范并从受测提交建codex/drizzle-user-script-value-delete。
- [x] 核心helper/最小wrapper及独立oracle/focused34通过，保留两bindings/native result/双changes，33无关声明保持；新增safeIntegers断言首错及修正来源已保留。
- [x] actualnative8/74closed与真实runtime6/6closed首轮通过，精确runner/4README及docs通过，旧断言不变。
- [x] 独立FINAL_GO无修正；完整2types/full lint/UTC201首轮通过；父native8/74closed、首all275文件4860项/全部native-Electron/UI23和build通过；1257source/12reviewed及原D62保持。
- [x] workff6d9cf正常hooks/立即push，PR62CI48034834419通过，squash233f57c同受测树89136edd，精确PR8CI48036493575通过，自动继续A7j。

核心实施拥有helper/runtime repository/oracle/focused；第二实施拥有native/runtime测试。父拥有runner/规范/记录/Git及实际验证。最多3活跃代理，无递归。

## A7j GM 值写入（后续设计，未激活）

三查询设计及draft spec获独立DESIGN_GO/DRAFT_SPEC_GO；保留nullable返回、prepare/ID/JSON/UUID顺序，并明确optional-chain/reentrant refresh及clone失败在direct autocommit和外层事务的区别。仅在A7i精确集成CI通过后固化并实施。见[设计](./research/a7j-user-script-value-set-design.md)与[独立复核](./research/a7j-user-script-value-set-design-review.md)。

## A7j GM 值写入（2026-12-08 实施 GO）

- [x] 独立DESIGN_GO/DRAFT_SPEC_GO、A7i精确集成通过，固化规范并从受测提交创建codex/drizzle-user-script-value-set。
- [x] helper/最小wrapper/准确nullable返回与独立oracle/focused41通过，2/3/6绑定和全部原顺序保持。
- [x] native9/74closed与runtime11通过；精确runner/4README及旧断言保持。
- [x] 独立FINAL_GO、完整2types/full lint/UTC271、父串行all277files4912tests/UI23/build通过；1262source/12reviewed与原D62保持。
- [x] workf4405a6正常hooks/立即push，PR63CI48046501965、squashe74aa62同受测树27dd4572、精确PR8CI48048458121通过，自动继续A7k。

核心拥有helper/wrapper/oracle/focused；第二实施拥有native/runtime测试；父拥有runner/规范/记录/Git与实际验证。最多3活跃代理，无递归。

## A7k 资源读取（后续设计，未激活）

独立 DESIGN_GO / DRAFT_SPEC_GO 覆盖两个 SELECT、完整 13 列、原始 BLOB/时间与单一类型导出。仅在 A7j 精确集成通过并重核资源函数/schema/消费者来源后激活。见[设计](./research/a7k-resource-reads-design.md)和[独立复核](./research/a7k-resource-reads-design-review.md)。

## A7k 脚本资源读取（2026-12-08 实施 GO）

- [x] 独立设计/规范GO、A7j精确集成与来源重核通过；从受测合并提交激活分支。
- [x] helper/最小wrapper/type导出与独立oracle/focused37通过，保留raw13/2或1绑定/两排序。
- [x] native9/12closed与runtime15通过；精确runner/4README与旧断言保持。
- [x] 独立FINAL_GO、完整2types/full lint/UTC329、父串行all279files4964tests/UI23/build通过；1267source/12reviewed/原D62保持。
- [x] work3fd7510正常hooks/立即push，PR64CI48242160910、squashacdbdbe同受测树f02eaa13、精确PR8CI48248189558通过；自动继续A7l。

core拥有helper/wrapper/oracle/focused；第二实施拥有native/runtime；父拥有runner/README/spec/记录/Git及串行实际门，最多3活跃代理，无递归。

## A7l 脚本资源删除（2026-12-09 实施 GO）

- [x] 独立设计/规范GO、A7k精确集成与来源重核通过；从受测合并提交激活分支。
- [x] helper/最小wrapper与独立oracle/focused36通过，保留单绑定、原生结果与两次changes读取；一条用例钉住交给原生驱动的SQL原文，8个有限反例同时运行产品实现。
- [x] native8（62连接全关）/caller16通过；精确runner/Vitest排除/4README与全部旧断言保持。
- [x] 独立只读复核GO（M1路由断言、L1反例接入产品已修）、完整2types/full lint/架构22/安全/文档、父串行all/UI23/build通过。
- [x] workbc612a7/6a8b662正常hooks/立即push首轮通过，PR65CI49079259778、squasha91bf58同受测树2de2f581、精确PR8CI49080217088通过；继续A7m。

2026-12-13接续中断的实施：上一会话只留下helper、oracle、最小wrapper与父代理的登记，被登记的三个测试文件缺失，本次按合同补齐；实测数字、变异表与首次失败见[验收台账](./a7l-verification-2026-12-09.md)。

core拥有helper/wrapper/oracle/focused；第二实施拥有native/caller；父拥有runner/README/spec/记录/Git及串行实际门，最多3活跃代理，无递归。

## A7m 脚本资源 upsert（2026-12-13 实施）

- [x] 以A7l squash a91bf58为基线；合同为 project/drizzle-user-script-resource-upsert.md，冻结旧wrapper与三条SQL。
- [x] 共享差分夹具 tests/db/user-script-runtime-fixture.ts；helper为三个急切准备的显式handle工厂；wrapper只换查找调用与两处语句；公共返回类型如实可空。
- [x] focused/native/caller通过；runner/Vitest排除/4README登记。
- [x] 独立只读复核GO（MEDIUM2/LOW3/NIT4已在交付前落地）；原生套件改用共享夹具 tests/db/user-script-runtime-native-fixture.ts；九个变异三层实测；完整2types/full lint/架构/安全/文档通过。
- [x] 父串行all/UI/build：最终树上 all 283文件5057项、30次Electron原生执行、UI23，build:check通过；受测代码树指纹门前后一致。
- [ ] 正常hooks/立即push、精确featureCI/受测squash树/精确integration后继续主机权限。

交接（2026-12-13，按开发者指示本会话做完A7m即停）：下一切片为主机权限（grant/revoke/markUsed/has/list 共五条语句），从A7m的squash提交开分支；合同按 project/drizzle-user-script-resource-upsert.md 的七段格式新写，设计与设计复核不再单列；差分用 tests/db/user-script-runtime-fixture.ts，原生用 tests/db/user-script-runtime-native-fixture.ts，Drizzle语句原文在oracle模块里只留一份。A7m的远端验收结果由下一切片的提交回填到台账。

本切片起不再为每个切片复制差分夹具：runtime repository 的后续切片复用 tests/db/user-script-runtime-fixture.ts（Vitest 差分）与 tests/db/user-script-runtime-native-fixture.ts（真实 Electron），installer 调用方复用 tests/scripts/user-script-install-fixture.ts。复核与实测数字见[验收台账](./a7m-verification-2026-12-13.md)。
