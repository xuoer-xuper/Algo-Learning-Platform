# A7i GM 值删除候选设计

2026-12-08，Asia/Shanghai。A7h 实施期间准备；尚未独立复核或激活产品。
前置门为 A7h 的精确合并提交集成 CI 通过。仍属现有 Phase 3 任务。

## 范围与来源

仅迁移 `userScriptRuntimeRepository.ts` 中 `deleteUserScriptValue` 的一条
DELETE。A7h 基线为 `30fdbaa53cb43b826ff67954cab5343cc5455be6`，原文件
blob `a2d6165da738c057516b3bd5b1c0999a07266504`；A7h 不改变此函数体。
沿用已验收的 userScript/delete.ts 公开 Drizzle DELETE 模式。

新增 `userScript/value-delete.ts`，导出
`deleteUserScriptValueRow(db: Database.Database, scriptId: string, key: string): Database.RunResult`。
使用 createDrizzleClient(db).delete(userScriptValues).where(and(...)).prepare().run(...)；
script_id、value_key 各用 bare placeholder，绑定仍按 scriptId、key 原顺序。
安装版本 better-sqlite3/session.js 的 run 直接返回 stmt.run(...params)，
不得解构、复制、布尔化或用 returning 替换 native RunResult。

仓库只替换 result initializer 和新增 import。保留随后两次独立的
`result.changes > 0` 读取：第一次判断是否 emitDataChanged(['scripts'])，
第二次产生返回值。不合并读取、不添加转换或以 !=0 替代 >0。
getDb 调用、prepare/run/通知/返回顺序以及抛出对象保持。

## 数据与调用合同

- 条件只按 script_id 和 value_key；无 parent join/active 检查、child id
  查找、输入归一化、预查、时钟、显式事务、缓存或第二连接。
- 删除墓碑父记录下的匹配值；NULL/空 child id 同样可删除。唯一约束使
  正常 schema 同一父/key 至多一行，但不要把 changes 硬编码成 1。
- 其他 script/key 及其他子表保持。SQLite 错误、触发器和外层事务语义
  由原连接保留；通知仍由已有 dataEvents 的事务缓冲负责。
- UserScriptRuntime.deleteValue 先检查 enabled cache，再调用仓库，随后
  删除 Map 中的 key，不取决于仓库 boolean。仓库抛错则不删除缓存。
  同步通知发生在 runtime Map 删除之前。runtime/bridge 产品不修改。
- bridge 原有 generation、allowed script、GM_deleteValue/GM.deleteValue
  授权检查保持；不新增公共 action 或 payload。

## 有限永久验证

采用成熟 DELETE 构造，设计复核通过后直接实现永久测试；不创建新的
大型可行性或成本工程。独立 oracle 固定完整旧 SQL/函数，不导入新 helper。

1. focused：成功/缺失、双原始绑定、同一 RunResult、两次 changes 读取
   与通知顺序、prepare/run/通知错误传播，未授权外的产品源码保持。
2. actual native：真实六列约束、NULL/空 ID、墓碑父、相似键/其他 script
   不误删；有限 trigger abort/query_only/readonly/closed-reopened 连接；
   现有外层事务提交/回滚与 dataEvents 通知。保留 fixture 并关闭所有句柄。
3. 真实 runtime 通过实际仓库接线验证成功删除、DB 行先消失但缓存仍存在
   的同步通知时点、DB 行预先缺失时仍删缓存、失败时保留缓存及 disabled
   script 的先行拒绝。订阅断言在受保护回调之外。既有 bridge 回归不改。
4. 少量因果对照拒绝错误 parent/id 过滤、错误 >0 判断/重复结果归一化、
   忽略 key 条件或仓库 false 时不删缓存。诊断 seam 不扩大公共输入类型。
5. 精确 runner/README、独立全范围复核、两套完整类型/full lint、相关旧
   回归、父串行 actual native/all/UI/build、正常 hooks/立即 push、feature
   CI、受测 squash 树及精确 PR8 integration CI。

预计产品仅新增 helper 与最小 wrapper 替换；测试为独立 oracle、focused、
native 和 runtime caller。setter、read helpers、资源/权限/更新状态、schema、
旧断言、依赖/版本及原 D 工作区保持。最终文件分工由 A7h 验收后激活记录确定。
