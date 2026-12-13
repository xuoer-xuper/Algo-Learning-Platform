# A7k 脚本资源读取验收

基线 `e74aa625451345813c64fda34088daf48279ab29`；runtime blob `e6e66fac2dfe1ba9ad5dc641e11d273f52bb251d`。

**永久实现、独立终审和本地全量验收通过；正常钩子与精确远端验收待完成。**

合同为[规范](../../spec/project/drizzle-user-script-resource-reads.md)，依据[设计](./research/a7k-resource-reads-design.md)及[独立复核](./research/a7k-resource-reads-design-review.md)。

- [x] helper/wrapper/types/oracle/focused/native/runtime。
- [x] 独立FINAL_GO、完整2types/full lint/related/native/all/UI/build。
- [x] 正常hooks/立即push/特性CI/受测squash树/精确集成CI。

## 永久实现与本地验收

仅迁移资源列表的两条SELECT；保留kind先分支、1/2原始绑定、13列顺序、两种排序以及原始BLOB/三时间。nullable ID由schema推导，既有kind/encoding类型由helper单一定义并从原仓库模块重新导出。运行时产品保持。

- [独立终审](./research/a7k-user-script-resource-reads-final-review.md)：FINAL_GO。
- focused37/runtime15/native9，native连接12全关，related329项，all279文件4964项/UI23/build全部通过；首轮all 707.806秒，串行build 21.996秒。
- 1267source/12reviewed保持；原D62文件及HEAD保持；runner/四README与格式、最终文档检查通过。
- 首次诊断及处理：父代理首次文档检查先于两个新测试文件创建，因路径暂不存在失败；保留首轮日志和诊断，永久文件完成后parent-docs-final通过。独立源码审核脚本首轮构造wrapper期望时漏掉参数尾逗号，正确触发token不匹配；保留诊断并仅修正审核期望后review-source-audit通过。以上均未修改产品或既有测试；产品测试、完整types/lint、实际native及首轮all/UI/build均通过。
- 正常hooks/立即push、精确featureCI/受测squash树/精确PR8CI尚待完成。

## 最终集成验收

**A7k 全门验收通过。** Work `3fd7510b41fdbee67c4341f5eef5fa7f84dc1ee0`，PR #64 / feature CI `48242160910`；squash `acdbdbef38bdf9ed4b6c28d3faa99f45fc622b09` 与受测树 `f02eaa13c3c15119b0dc191c75c36c79cafa4e3c` 完全一致，精确 PR8 CI `48248189558` 通过。正常hooks/立即push与1267source/12reviewed/原D62和HEAD保持。前文待验收为历史检查点。自动继续A7l；Phase3/PR8保持开放。

## 首次推送 UI 诊断与重试（2026-12-09 补记）

首次正常推送在 pre-push 的 UI 门失败：22/23 通过，原有标签拖拽测试在中途丢失指针捕获，未进入后续滚动及落点断言。首次 push exit1、trace/context/last-run 和 SHA256 清单均保留在 A7k 证据目录。[独立诊断](./research/a7k-prepush-ui-diagnosis-review.md)确认148事件、0drop、0观察错误以及测试未请求的额外输入；输入来源未知，未宣称已修复根因。

原样测试首次隔离复现1/1通过（2.956秒）。独立建议后，同一提交仅重试一次完整正常推送钩子，全部4964单元测试、Electron烟测及UI23通过，push exit0。首次失败不被后续成功覆盖，无源码、测试断言、超时、重试配置或hook改动。随后精确特性CI、受测squash树及PR8集成CI通过。本段补充前文“正常hooks/push通过”的尝试级边界。
