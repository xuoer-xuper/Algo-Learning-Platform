# A7k 脚本资源读取验收

基线 `e74aa625451345813c64fda34088daf48279ab29`；runtime blob `e6e66fac2dfe1ba9ad5dc641e11d273f52bb251d`。

**永久实现、独立终审和本地全量验收通过；正常钩子与精确远端验收待完成。**

合同为[规范](../../spec/project/drizzle-user-script-resource-reads.md)，依据[设计](./research/a7k-resource-reads-design.md)及[独立复核](./research/a7k-resource-reads-design-review.md)。

- [x] helper/wrapper/types/oracle/focused/native/runtime。
- [x] 独立FINAL_GO、完整2types/full lint/related/native/all/UI/build。
- [ ] 正常hooks/立即push/特性CI/受测squash树/精确集成CI。

## 永久实现与本地验收

仅迁移资源列表的两条SELECT；保留kind先分支、1/2原始绑定、13列顺序、两种排序以及原始BLOB/三时间。nullable ID由schema推导，既有kind/encoding类型由helper单一定义并从原仓库模块重新导出。运行时产品保持。

- [独立终审](./research/a7k-user-script-resource-reads-final-review.md)：FINAL_GO。
- focused37/runtime15/native9，native连接12全关，related329项，all279文件4964项/UI23/build全部通过；首轮all 707.806秒，串行build 21.996秒。
- 1267source/12reviewed保持；原D62文件及HEAD保持；runner/四README与格式、最终文档检查通过。
- 首次诊断及处理：父代理首次文档检查先于两个新测试文件创建，因路径暂不存在失败；保留首轮日志和诊断，永久文件完成后parent-docs-final通过。独立源码审核脚本首轮构造wrapper期望时漏掉参数尾逗号，正确触发token不匹配；保留诊断并仅修正审核期望后review-source-audit通过。以上均未修改产品或既有测试；产品测试、完整types/lint、实际native及首轮all/UI/build均通过。
- 正常hooks/立即push、精确featureCI/受测squash树/精确PR8CI尚待完成。
