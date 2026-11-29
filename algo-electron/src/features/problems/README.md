# Problems Feature

## 1. 职责

`src/features/problems/` 负责题目列表、题目详情、提交记录展示和本地 Markdown 笔记的 renderer 层。

本目录不解析 OJ 页面、不写数据库、不读写附件文件；持久化、图片保存和题目删除必须通过 preload 白名单能力进入主进程。

## 2. 当前实现程度

- `ProblemSidebar.tsx`：题目侧栏、筛选、导航和侧栏宽度通知。
- `ProblemDetail.tsx`：题目详情、访问统计、提交记录和删除确认。
- `NotePanelModal.tsx`：题目笔记内部页入口；`ShellRouter` 按标签 ID 和题目 ID 隔离组件状态。
- `NoteList.tsx`：笔记列表和新建/选择/删除操作。
- `NoteEditorPane.tsx`：笔记标题、类型和正文编辑面板。
- `MilkdownEditor.tsx`：Markdown 编辑器和图片上传接线。
- `useDebouncedNoteTitleSave.ts`：笔记标题防抖保存、切换前 flush、卸载 flush 和删除 pending 清理。
- `problemsApi.ts` 集中封装本 feature 的 preload 调用。
- `problemTypes.ts`、`notesTypes.ts` 收敛题目和笔记展示类型。

## 3. API 封装

`problemsApi.ts` 当前对外封装：

- 题目列表与详情：`loadRecentProblems()`、`loadProblemDetail()`、`subscribeProblemsUpdated()`、`setProblemSidebarWidth()`。
- 题目删除：`loadNotesForDelete()`、`deleteNotesByProblem()`、`deleteProblemRecord()`。
- 导航：`navigateToProblemUrl(url)`。
- 笔记 CRUD：`listNotesByProblem()`、`createProblemNote()`、`loadNote()`、`updateNoteContent()`、`updateNoteType()`、`updateNoteTitle()`、`deleteNote()`。
- 附件：`saveNoteImage()` 返回可写入 Markdown 的图片 URL；`openNotesDirectory()` 打开笔记目录。

## 4. 边界规则

- 最近题目保留空 ID 和其他无法进入内部路由的记录，原网站入口仍可用；`isInternalPageId` 与主进程共用原校验，失败时仅禁用笔记/详情按钮，并显示普通说明文本及可访问名称。不得靠丢行、补 ID 或放宽路由解决。列表 React key 使用平台与站点题号元组，不把它当作数据库 ID。
- 提交记录只展示主进程返回数据，不在 renderer 中解析提交页。
- 删除题目需要先处理关联笔记，不能绕开 `problemsApi.ts` 直接调用多个 preload 方法。
- 笔记标题保存逻辑必须通过 `useDebouncedNoteTitleSave()` 统一处理。
- 笔记读取类型允许旧库中的空 ID，创建类型仍是字符串 ID。列表保留全部行；仅 Unicode 码点数 1–200 的字符串 ID 可打开和删除，与当前 Zod 的 notes IPC 一致，不按 UTF-16 单元数误拒绝合法 ID，也不复用更严格的题目路由规则。无效行显示持续可见的原因并禁用操作，不补 ID 或过滤记录。
- 笔记列表字符串 ID（含无效字符串）和匿名行使用不同标签的 React key；匿名行只具有位置身份，不保证重排后稳定。未知类型原样展示并使用基类，不能把原型属性当作标签。整行键盘操作仅处理行自身的 Enter/Space，删除按钮不触发打开；本轮保留原卡片结构，不扩展到通用 ListRow 重构。
- 切换笔记标签或替换标签的题目时，卸载旧笔记页并 flush 该笔记待保存的标题和正文，再显示新题目的笔记列表；不能沿用旧页的选中笔记、编辑器内容或迟到读取结果。相同标签和题目的元数据更新保留编辑器。
- 图片上传不得暴露本地绝对路径给 Markdown 正文，使用主进程返回的 markdown URL。
- 新增题目/笔记 IPC 时同步 `problemsApi.ts`、`src/shared/types/` 的类型与输入 schema，以及 `src/preload/index.ts` 的域方法。

## 5. 验证入口

```powershell
cd algo-electron
node node_modules\typescript\bin\tsc --noEmit
pnpm run test:ui
```

涉及笔记时手测新建、切换、标题防抖保存、图片上传、删除和打开目录；涉及题目删除时确认提交记录和统计不异常。
