# A7f 独立 legacy 认领原生保留验收

2026-12-06，Asia/Shanghai。**实际有界证据与独立复核通过，父按维护者持续授权采纳单条原生保留；本记录的提交推送与远端门待完成。**

## 前序与范围

A7e已完成PR58／work `a120e3c2514a25d4e72b56b6291ec67a412fe6af`、特性CI47632186604、squash `52eccfa988ab8e7dbfe862f41f947926eaff5c08`、精确PR8CI47633338384。受测与squash树均为 `3c86222abc887def5c42d098e880025f9ddc76df`。full269文件4675项、全部native／Electron／UI23、build、正常hooks及立即push通过。

从该合并提交创建 `codex/drizzle-legacy-claim-retention`。本轮仅记录 `claimLegacyScriptIdentity` 的原生 `UPDATE OR IGNORE` 例外，产品代码、旧测试、runner、schema、依赖与版本不变。实际installer使用的 `updateScriptWithLegacyClaim` 及其两条普通UPDATE仍待单独设计。阶段3保持in_progress，主PR8保持OPEN／draft、base dev。

## 执行与独立复核

- [x] [源码设计](./research/a7f-user-script-legacy-claim-design.md)与[独立设计复核](./research/a7f-user-script-legacy-claim-design-review.md)仅有限实验GO；原函数及SQL保持，plain控制只删除OR IGNORE。
- [x] 完整生产／测试strict实际包含原486／355入口加3临时TS，typed lint明确覆盖；最终JS lint、probe／runner语法和bundle通过。首次静态结果未存argv，summary中的命令明确为可复现重建，未冒充实跑；后续JS检查有实际argv。
- [x] [独立执行前审查](./research/a7f-user-script-legacy-claim-pre-native-review.md)PRE_NATIVE_GO，384文件全部冻结且包括271个esbuild输入。
- [x] 父首次actualnative `native-first` exit0、15684ms，新样本 `run-cgrRSo`：11normal／3policy共8变体／12seams／6lifecycle，25连接全闭、零close error／遗留，384源稳定，实际bundle与静态相同。
- [x] [作者实际证据](./research/a7f-user-script-legacy-claim-feasibility.md)与[独立最终复核](./research/a7f-user-script-legacy-claim-feasibility-review.md)支持RETENTION_GO，无未解决问题；只读JSON／日志复核，未重开库或重跑。
- [x] A7e精确集成后父逐项384输入hash不变，reviewer另核68个tracked blob与合并提交相同，首轮证据可复用。
- [x] 父采纳并登记[单函数执行规范](../../spec/project/drizzle-user-script-legacy-claim.md)，同步迁移清单、PRD、设计与计划，产品保持。
- [x] 独立RECORD_GO无发现，首轮docs／context通过；103本地链接有效，181／173上下文无缺失重复；1242产品源及384执行输入保持。
- [ ] 正常hooks提交、立即push、精确特性CI通过。
- [ ] squash树与受测树一致、主PR8精确集成CI通过。

## 关键因果与限制

frozen030中实际可达的canonical UNIQUE冲突：IGNORE返回false／changes0，无scripts事件；plain抛UNIQUE。加入诊断BEFORE audit后，IGNORE仍false但audit保留，plain／catch-false／NOT EXISTS预过滤均没有该audit。诊断AFTER内部NOTNULL后续marker中，IGNORE保留认领与marker并发scripts，plain抛NOTNULL并回滚当前语句。这些效果说明仅把异常转false不足以等价替换。

真实事务callback成功后deferredFK COMMIT失败，父／child及topic回滚；caught inner rollback仅留下outer sites事件。直接baseline为DELETE／FULL，真实initializer事务为WAL／NORMAL；分别记录，不混称生产条件。正常11例只执行原函数，不构成替代候选成功等价。closed场景没有事件订阅，不称已测零通知。

Drizzle0.45.4公开SQLite UPDATE无冲突策略接口；本实验没有构造完整Drizzle候选，也不扩展到任意binding／DDL、性能、峰值内存或完整installer安全验收。保留原句不引入新的catch、预查、事务、API删除或新caller。A7g事务式认领／内容更新仅ignored源码草案，尚无产品GO。

## 证据身份与首次诊断

实际runtime：Electron43.4.0／Node24.18.1／ABI148／SQLite3.53.4／better-sqlite3 13.0.3。证据在ignored `algo-electron/tmp/a7f-legacy-claim-feasibility/`，独立复核在相邻 `a7f-legacy-claim-review/`。

| 产物 | SHA256 |
| --- | --- |
| 384文件freeze | `73b11cd55f62662ca06d44f633cd6270fdc88fb0235634e8acd9f6541ce7e857` |
| static／actual bundle | `19aa34ca42b8cd8b9d0258a3e91eada0a31e4f8da692def0c48287f933ee72c7` |
| 首轮完整evidence | `c03a9244b4e808c2a60e0c93237903ff22f0c1c926e72c68d6f52e051b86747a` |
| 作者实际报告 | `a79ed4c17f5254a338028d1791a5438f5a47bedfddee0647d640bb7d16bad6f7` |
| 独立执行前报告 | `d27f622e9c36d03212e42780aa2eb1b5c7ea9338b55cd669a9ac139a3cff9962` |
| 独立最终报告 | `86fa51012ae1c79390c7fbba0177d3ba4abe653f665fd5fbe5340dddea17a027` |

首次native前修正NULL-ID样本的namespace、成功全27列／child断言、实际pragma及hash失败时先写evidence；来源哈希差异明确为摘录末尾LF，历史／基线／当前函数原文相同。首轮native没有失败或修复重跑。原D HEAD20ee62c及62项未提交内容始终保留，未接触用户库或窗口位置。
