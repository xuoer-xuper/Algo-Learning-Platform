# Shared 模块说明

## 1. 职责

`src/shared/` 存放跨进程共享类型、纯工具和 renderer 跨 feature 的展示常量。

本目录不访问 `window.api`，不保存 React state，不依赖 Node/Electron 或主进程服务。

## 2. 当前内容

- `display.ts`
  - `PLATFORM_NAMES`：平台完整展示名。
  - `PLATFORM_LABELS`：侧栏等紧凑位置使用的平台短标签。
  - `PLATFORM_URLS`：首页快捷入口 URL。
  - `PLATFORM_COLORS`：平台主色。
  - `STATUS_LABELS`：题目状态展示文案。
  - `STATUS_COLORS`：题目状态颜色。
  - `VERDICT_COLORS`：提交 verdict 颜色。
  - `CHART_COLORS`：统计图表通用颜色序列。
- `errors.ts`
  - `errorMessage(error: unknown)`：把未知 reject 原因转成可展示文案。各面板原先各写一遍 `e instanceof Error ? e.message : String(e)`，对主进程返回的普通对象会得到 `[object Object]`；这里补上对象与空 message 分支，作为唯一入口。
- `internal-page-id.ts`：`isInternalPageId` 复用原主进程内部路由的 ID 校验，供路由与侧栏操作一致使用；保留 UTF-16 长度、trim、空白/控制字符规则，不修复或规范化输入。
- `user-script-id.ts`：脚本 IPC 行操作的纯判定与渲染 key；保留200 Unicode码点加非空白语义，区别于 runtime UTF-16 规则。NULL 行用位置 key，不生成可操作 ID。
- `time.ts`：纯Unix毫秒、local_day边界和展示函数，主进程与renderer共用；日期键按日历推进，epoch0有效，无Node/Electron依赖。

## 3. 边界规则

- 多个 feature 重复使用的展示映射应放到这里。
- 本目录不得保存模块级可变状态；需要跨组件广播的错误通道放 `src/rendererErrors.ts`。
- 站点解析、提交解析、数据库状态枚举仍属于主进程模块。
- 新增平台时，应同步这里的展示名、颜色和快捷入口。
- 不要把组件 JSX、hooks 或 IPC helper 放进本目录。

## 4. 验证入口

```powershell
cd algo-electron
pnpm run typecheck
pnpm run test:ui
```

涉及平台名称、状态颜色或图表颜色时，还需要手测题目侧栏、题目详情、统计页和设置页，确认展示文案、颜色和窄屏布局没有错位。
