# Scripts Feature

## 1. 职责

`src/features/scripts/` 负责用户脚本管理器的 renderer 层，包括脚本导入、远程安装确认、手动检查更新、启停、绑定站点、删除和打开脚本目录。

本目录只管理用户可见配置，不执行脚本注入、不扫描远程页面、不直接访问脚本文件系统。

## 2. 当前实现程度

- `UserScriptManager.tsx`：用户脚本管理弹层入口，负责加载脚本和站点数据；删除确认走 `ConfirmDialog`。
- `UserScriptInstallPage.tsx`：`.user.js` 短时安装确认页，展示身份、原始/最终来源、版本 diff、匹配/排除规则、grant/connect、antifeature、更新地址与资源计数；源码和 BLOB 不进入 renderer。降级/未知覆盖默认突出取消。
- `UserScriptList.tsx`：脚本列表、启停、选择和删除。
- `UserScriptEditor.tsx`：脚本名称和站点绑定编辑。
- `scriptsApi.ts` 集中封装脚本相关 preload 调用。
- `types.ts` 定义脚本和站点展示类型。
- 视觉规范：复用 `src/components/ui/` 基础组件，语义样式在 `src/styles/scripts.css`，token 唯一源为 `src/index.css`。

## 3. API 封装

`scriptsApi.ts` 当前对外封装：

- `loadUserScriptManagerData()`：并发读取脚本列表和站点列表。
- `importUserScriptFile()`：打开导入流程，由主进程处理文件复制和记录创建。
- `saveUserScriptSites(scriptId, name, selectedSiteIds)`：保存脚本名称和站点绑定。
- `toggleUserScript(scriptId, enabled)`：启停脚本。
- `deleteUserScript(scriptId)`：删除脚本记录和对应文件。
- `openUserScriptsFolder()`：打开脚本目录。
- `checkUserScriptUpdates()`：触发主进程手动检查，返回 checked/updated/current/skipped/failed 摘要。

## 4. 边界规则

- 保留全部脚本行和已存启用状态。NULL ID 行解释其不执行／不检查更新的状态，其他不符合脚本 IPC 输入的 ID 单独解释不可操作；配置／启停／移除同时禁用控件和保护回调，说明持续可见并可访问。匿名位置 key 仅供渲染，不是操作身份。
- 脚本操作沿用最多200 Unicode码点且含非空白字符的规则；不把运行时 UTF-16 限制或站点绑定规则合并成同一校验。批量更新摘要显示 skipped 数量。
- 远程预览只有 `action=update` 且 `existingScriptId=null` 才阻止安装，仍可另存副本或取消；create/null 仍是正常新安装。主进程会独立复验，renderer 不以空 ID 推断目标不存在。
- 脚本注入逻辑属于主进程 `electron/scripts/`，renderer 不直接执行用户脚本。
- 站点绑定存储格式由主进程 schema 决定，renderer 只通过 API 提交选择结果。
- 编辑器保留全部站点行，NULL／空字符串 ID 的绑定复选框禁用并显示原因；其他非空字符串沿用脚本自己的规则，不套用站点管理的 200 码点上限。已有选中的空字符串绑定继续显示为选中但禁用，不自动清理存量选择。匿名行使用序号 key，不能将该 key 当作站点 ID 保存。
- 导入、删除、打开目录必须走 preload 白名单，不使用浏览器文件 API 绕过主进程。
- 新增脚本管理动作时优先扩展 `scriptsApi.ts`。
- 安装确认页只允许展示主进程生成的安全预览 DTO；不得请求、缓存或渲染用户脚本源码与资源正文。

## 5. 验证入口

```powershell
cd algo-electron
node node_modules\typescript\bin\tsc --noEmit
pnpm run test:ui
```

涉及脚本文件操作时还需要 `pnpm run dev` 手测导入、启停、绑定站点、删除和打开目录。
