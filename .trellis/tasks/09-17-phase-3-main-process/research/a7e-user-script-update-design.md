# A7e 用户脚本动态更新：源码设计草案

2026-12-05。父代理在 A7d 永久实现期间进行后续源码研究。**本报告只提议下一切片，不是设计复核、可行性或产品 GO。** A7d 正常 hooks、特性／受测合并树／精确集成 CI 完成后，才可以激活后续产品。当前观察来自64a47e3及本轮仅修改createScript后的其他未变函数；未运行 A7e 候选。

## 最小边界

下一项建议只迁移 `updateScript` 的动态普通 UPDATE，`toggleScript` 保持逐字委托。产品最多新增 `userScript/update.ts` 和原函数内选中列容器、push项、末尾prepare/run替换及import；21个字段判断和表达式、getDb／clock、空更新返回、两次独立changes读取与通知保持。A7d创建、A7a/b/c查询删除、mapper/types/facade、公共输入、installer／IPC／UI、children、schema／migration／ABI／版本不改。两个legacy claim路径随后单独决策；普通UPDATE候选不是UPDATE OR IGNORE证明。

行为缺口只是查询构造。原始动态字段语义已经存在，不将其改成合并完整对象、对象展开、通用patch过滤或全字段UPDATE。此切片不把导入内容更新和identity认领合并成一个新通用mutation，避免连带改变既有事务与catch。

## 原函数可执行合同

`electron/db/repositories/userScript/mutations.ts` 的 `updateScript(id,data)` 顺序为：

1. `getDb()`，再 `nowMillis()`，即使data为空／未知字段也要取得连接并捕获时钟；getDb失败时不读时钟，时钟失败时不读任何data字段。
2. 创建空 `sets` 与 `values` 数组，逐一执行 `if (data.<field> !== undefined)`。检查为undefined时仅读一次、跳过；否则再读一次作为绑定值。第二读可改变值、返回undefined或抛出，不能以第一次的值缓存替代。
3. 字段顺序固定如下，共21项：

   `name, description, version, match_urls_json, include_rules_json, exclude_rules_json, exclude_match_rules_json, grant_json, connect_json, noframes, run_at, update_url, download_url, last_install_url, antifeature_json, icon_url, code, file_path, site_ids_json, enabled, auto_update_enabled`。

4. noframes／enabled／auto_update_enabled第二读使用truthiness转1/0。其他值原样入数组；JSON不parse、路径不做nullish或falsey归一，显式null可写入允许NULL的列。unknown键不会触发枚举或getter。
5. 无选中字段时立即返回true；无prepare/run/通知，也不校验id或查询记录。无效data在上述阶段按原JS行为抛错，不能新加边界验证。
6. 有选中字段时，末尾SET `updated_at = ?`，绑定先放最初捕获的now，最后放id。全部输入读取／值转换完成后才prepare。数量为选中字段数+2，最少3、最多23。
7. `UPDATE user_scripts SET <仅选中列>,updated_at=? WHERE id=? AND deleted_at IS NULL`，包括已有NULL／空／异常编码ID的原始绑定语义；绝不IS NULL、active预查、reselect或调整ID。
8. run返回原生结果；`if (info.changes > 0) emitDataChanged(['scripts'])`；然后重新读取`info.changes > 0`返回。两个访问相互独立，中间通知可能重入；不能缓存changes、变成严格等于1、返回rowid或复制result。

`toggleScript(id,enabled)`仅`return updateScript(id,{enabled})`。一次getDb、一次clock、选enabled与updated_at、三原始绑定，不需要单独绕开update的新SQL。

getter/payload先于prepare与A7d创建不同。late getter错误发生时原语句还未准备；data属性检查和第二读取之间还保留sets.push。这里只允许局部纯数组列名称替换，不允许外部读取／DB效果穿插。

## 公共 Drizzle 候选思路（未经编译／原生证明）

安装版本Drizzle0.45.4：`sqlite-core/dialect.js:65-82`按真实schema列顺序构造SET，直接`.set(data)`会改变原绑定顺序；`utils.js:83-94`枚举并过滤undefined、包列编码器，还会改变两次getter与选中后undefined。已接受site/update.ts用单行CTE携带原绑定顺序，SET标量子查询从CTE读取值，支持在新切片提出动态子集版本。

建议保留原wrapper的21个显式if和原values数组，只把SQL片段sets改为受限列键数组。示意内部类型（不是已编译API）：

```ts
type UserScriptUpdateColumn =
  | 'name' | 'description' | 'version' | 'match_urls_json'
  | 'include_rules_json' | 'exclude_rules_json' | 'exclude_match_rules_json'
  | 'grant_json' | 'connect_json' | 'noframes' | 'run_at'
  | 'update_url' | 'download_url' | 'last_install_url' | 'antifeature_json'
  | 'icon_url' | 'code' | 'file_path' | 'site_ids_json'
  | 'enabled' | 'auto_update_enabled' | 'updated_at'

updateUserScriptRow(
  db: Database.Database,
  columns: readonly UserScriptUpdateColumn[],
  values: readonly (string | number | null)[],
): Database.RunResult
```

helper收到columns已包含updated_at；values为原绑定数组，最后一项是id。内部用纯对象创建按columns顺序的SQL.Aliased裸placeholder选择，最后追加id参数的别名。公共`orm.$with(...).as(orm.select(fields).from(sql`(select 1)`))`只携带选中列+where ID，不能绑定21个未选中字段，也不能把undefined丢弃。每个选中字段对应公开`.set(partial)`中的SQL标量子查询；where ID同样从CTE取，并使用`isNull(userScripts.deleted_at)`。之后同步prepare/run，直接返回原生对象。values各项原样转为plain绑定对象；不能flatten container／Date编码／添加NULL参数。

具体类型必须在两套完整严格程序中通过，不允许`as`强转绕过、private config、改schema顺序、伪造表、raw UPDATE字符串逃逸。公有SQL.Aliased与indexed access在当前TS配置下是否可用必须由精确候选证明。若values参数要求包含runtime undefined，可用诚实内部类型，但不得改变公开UserScriptUpdateInput或在生产加诊断类型分支。

不应为此写跨domain通用CTE构造器；动态列和参数容器只服务这条普通UPDATE。若public API候选无法保留原结果，停止实施并评审原生保留例外，不能靠fallback双路径悄悄放宽。

## 调用方与相邻边界

- `registerScriptsIpc.ts` SAVE先执行原payload／site-list验证，再update；false变成原错误，true之后refresh再返回validated ID。TOGGLE按原Boolean输入，返回false不refresh、true才refresh。refresh失败可能发生在写入与事件之后。
- `UserScriptInstaller.ts`常规update分支使用该函数。content含固定metadata＋source条件，原 `name`／namespace／identity／auto-update不被更新；parent false则throw，既有file准备和事务／cleanup生效。resources/state写入随后进行，真正COMMIT仍在事件scope内。
- legacy `updateScriptWithLegacyClaim`仍自己执行普通claim与17字段内容UPDATE，带单独try/catch和两次clock，未调用updateScript，故不应顺手迁移或复用。
- `claimLegacyScriptIdentity`仍含UPDATE OR IGNORE；Drizzle0.45.4 publicUPDATE没有conflict action，INSERT onConflict不等价，已有site例外也不能自动覆盖这句。
- 直接repository的empty patch返回true与nonempty missing返回false必须分别验证。实际SAVE严格要求name和site_ids_json且验证后总会传两字段；TOGGLE总传enabled，因此不能把empty patch当成真实IPC可达输入或放宽schema来测试。实际SAVE应验证这两字段的原归一，TOGGLE验证单字段更新。diagnostic IGNORE0返回false且不通知，与A7d创建不同。
- 常规installer update即便sourceUrl为undefined／null／空字符串，也会走既有update-state分支写current并把validators设null；truthy sourceURL使用传入etag／lastModified。创建与更新的state行为不可混为一谈。

## 建议有限证明矩阵

- 来源：独立原SQL动态构造及完整update/toggle wrapper，Git blob与AST阶段证据；候选精确源码、完整strict2/lint、保护原测试。
- 字段：每21列单独一次、全字段、几个改变schema顺序的稀疏组合（code+include、enabled+icon等）、空／unknown-only／全部undefined；断言全部27字段，未选列及created/deleted/identity不变。selected-null与selected第二读undefined分开；flags精确truthiness。
- getter：21项检查顺序与selected第二读；prefix错误、getterthrow、preparethrow、runthrow、两次changes访问、eventthrow／重入；输入不被枚举，非selected字段不被再读。no-op仍getDb/clock但零prepare。
- raw：最少3／最多23、时间0／fraction／bigint／Buffer、ID NULL／空／Unicode／NUL／lone surrogate以及少量container／multi-invalid。选取双方成功但顺序错误存储不同的控制，不能只证明bindcount错误。
- SQL：active／tombstone／missing／nullID相等，UPDATE OF audit只观察选中列+updated_at；constraints与triggerIGNORE/FAIL/ABORT、AFTERmodify/delete、明确trigger诱发的UNIQUE失败且无REPLACE／child丢失；readonly/query_only命中和未命中仍执行语句。
- frozen030唯一索引只涉及id／namespace／identity_name，均不在普通updateScript可选列中；不能把普通patch直接UNIQUE冲突列作可达行为。相关样本必须标为trigger诱发或changed-DDL诊断。
- 事务：actual native callback成功后COMMIT失败、caught inner rollback且无成功outer scripts写掩盖、部分autocommit保留、listener guard观察外断言；现有runUserScriptTransaction不改。
- lifecycle：supplied handle、closed／reopened，helper零connection/clock/event/transaction/pragma。结果原样返回，service两次changes仍可观测。
- 计划／成本：no/BEFORE/AFTER/combined触发器，单字段／稀疏／全字段的有限选择，small与4MiB／一个8MiB源码。看EXPLAIN实际spool/coroutine/索引路径，声明是emitted路径；productionWAL+installer事务与实验pragmas／no-op事件的区别。不能穷举2^21子集或所有错误跨乘所有trigger。
- 永久调用：真实SAVE/TOGGLE注册，实际installer常规update和新/复用file在parent/child/COMMIT失败后的清理，资源／state与refresh顺序；保留A7a/b/c/d与oldidentity/runtime/import全断言。

负对照至少抓住普通schema-order set、cache getter、undefined丢弃、全列SET、提早prepare、Date encoder、no-opfalse／提前no-op跳过clock、changes缓存与result替换。有限changedDDL只诊断，不承诺任意损坏schema。成本评审后才决定永久GO。

## 执行顺序与尚未结论

1. 等待独立源码设计复核，修正候选及范围；不激活产品。
2. 如精确类型和raw顺序可行，按本报告有限矩阵编制隔离候选／独立oracle，父代理串行actualElectron，保留初次错误。
3. 独立复核实际证据与成本；A7d精确集成通过后才固化spec并实施。
4. 新永久focused/native/realcallers、旧回归、独立全范围检查、完整types2/lint、all/UI/build、普通hooks与立即push、featureCI、受测树和exactintegrationCI。

本报告未运行候选、类型、native、计划／成本或测试；没有创建最终规范，没有改变任务状态。仅持久化源码研究，实际动态CTE类型、container顺序与成本仍待证明。
