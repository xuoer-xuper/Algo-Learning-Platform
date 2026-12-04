# 站点适配指南（SITE_ADAPTER_GUIDE）

## 1. 目标

本项目需要长期支持不同刷题网站。已内置 Codeforces、AcWing、牛客、VJudge、PTA、洛谷；后续可由用户手动新增站点。

站点适配必须做到：

- 优先配置化。
- 可测试。
- 不误识别。
- 不污染核心题库数据。
- 能被 AI Agent 独立接手。

## 2. 站点适配层级

优先级从低成本到高能力：

1. SiteConfig：通过域名和 URL 规则识别。
2. Parser Adapter：用代码解析复杂 URL。
3. Metadata Extractor：页面加载后抓取标题、难度、标签。
4. Submission Sync Adapter：同步提交记录。

不要为了一个简单 URL 规则直接写复杂 adapter。

### 2.1 现行 adapter 目录模型

新的站点适配主线位于 `algo-electron/electron/adapters/sites/{site}/`，用于统一题目识别、提交表格解析、实时提交监测和题目关联。旧的 `electron/parsers/sites/` 仍可作为历史 URL parser 参考，但新增提交监测能力必须优先放到 `electron/adapters/sites/`。

每个站点目录按职责拆分：

- `index.ts`：只组装并导出 `SiteAdapter`，不堆站点细节。
- `problem.ts`：题目 URL 解析、提交结果页匹配、题目身份辅助函数。
- `submissions.ts`：提交接口、实时 payload、结果详情 payload 到 `SubmissionData` 的转换。
- `tables.ts`：提交记录表格解析。
- `hook.ts`：站点实时 hook 注入脚本，尤其是较长的浏览器注入代码。
- `urls.ts`：复杂 URL 规范化和构造。

`electron/adapters/registry.ts` 只负责注册和查找 adapter。站点特殊规则不能写进 registry。

实时提交监测的详细数据流和验收规则见 `docs/DESIGN/SUBMISSION_MONITORING_DESIGN.md`。

## 3. SiteConfig 字段

站点详情 `getSiteById` 使用同一主进程连接上的 Drizzle 查询，保留原生单参数绑定、数据库存储 ID 和原十三字段映射。三个未对外返回的时间列也不提前解码。此兼容承诺以冻结 030 表结构为边界，不涵盖任意手动删列后的查询行为。站点列表、导入策略及凭据/自动填充权限不随此查询替换而改变；导入确认仍重新检查数据库中的内置站点标记，且不提供 `sites:update` 通道。

启停与删除也通过同一连接的 Drizzle helper 构造，保留原有时钟、原生参数和通知顺序。删除权限始终由 SQL `is_builtin = 0` 判定，而非界面或 mapper 的布尔显示；凭据仍由既有外键级联删除，不增加凭据事件或暴露密文。IPC 仅在返回 true 后刷新用户脚本运行时，输入及错误策略不变。

创建使用同一连接的提前准备工厂及单行 CTE，保留十四个原生参数、`id || UUID` 和原字段读取／JSON 序列化顺序。成功执行后总是通知 `sites` 并返回捕获的 ID，创建 IPC 随后刷新脚本运行时；不新增覆盖、upsert 或内置站点授权。显式 `deleted_at = NULL` 只承诺冻结 030 无默认值结构下的兼容，构造开销及诊断触发器下的临时存储成本另有验证记录。列表、更新及 seed 不随创建转换而修改。

全部站点与启用站点列表由 `site/lists.ts` 在同一连接上读取，保留原十六列、三个原始时间字段、排序和墓碑行。启用条件仍为 SQL 字面量 `enabled = 1`，两条查询均无绑定参数。列表及导出的 `SiteConfigReadRecord.id` 是 `string | null`，如实保留数据库已有 NULL；详情、创建和导入输入仍使用字符串 ID。导出保留全部记录与原计数，但现有导入校验会跳过 NULL ID，因此该诊断边界不保证往返无损。

站点管理、账户和脚本编辑均保留全部行。站点启停／删除与 Cookie 摘要仅接受原 IPC 的 1–200 Unicode 码点字符串；不接受的行显示操作说明，账户页仍可按 URL 打开登录页。脚本绑定沿用自己的非空字符串规则，长 ID 仍可选，已有空字符串绑定保持选中且禁用，不自动清理。

凭据自动填充和捕获仍选择首个域名／登录规则匹配项；若该项 ID 为 NULL，就在调用 Vault 前结束，不转向后续重叠站点，也不把 NULL 换成代表全库查询的 undefined。Parser 同样保留首个匹配项和显式 adapter／URL adapter 兜底，仅阻止配置 pattern 为 NULL ID 生成无效 `platform`。

```ts
type SiteConfig = {
  id: string
  name: string
  domains: string[]
  homeUrl: string
  enabled: boolean
  problemUrlPatterns: string[]
  submitUrlPatterns?: string[]
  loginUrlPatterns?: string[]
  loginUsernameSelectors?: string[]
  loginPasswordSelectors?: string[]
  cookiePolicy?: 'session-only' | 'vault-readable'
  adapter?: string
  isBuiltin: boolean
}
```

字段说明：

- `id`：稳定唯一，不要随便改。
- `name`：UI 展示名。
- `domains`：用于站点匹配。
- `homeUrl`：导航默认入口。
- `enabled`：是否参与识别。
- `problemUrlPatterns`：题目 URL 规则。
- `submitUrlPatterns`：提交相关 URL 规则。
- `loginUrlPatterns`：登录页 URL 规则（migration 028 起，B4.3 落地）。自动填充只在
  当前页 URL 命中本列表时才注入，是"往哪一页填密码"的唯一判据，因此这三个登录字段
  在 `site_configs` 表里是唯一源，内置站点的值不允许由渲染进程改写。
  两种写法：以 `/` 开头按路径匹配（如 `/user/login*`），或写完整 http(s) URL 并额外校验 origin 一致。
  `*` 是通配任意字符的 glob（可出现在任意位置），单条上限 512 字符；判定见
  `electron/credentials/autofill/autofillPolicy.ts`。
- `loginUsernameSelectors` / `loginPasswordSelectors`：账号与密码输入框的候选选择器，
  按顺序取第一个命中的元素。只填充、不自动提交（决策 D26），验证码与提交动作始终交给用户。
- `cookiePolicy`：是否允许 CookieVault 读取。
- `adapter`：复杂站点使用的专用解析器。
- `isBuiltin`：是否内置站点。

## 4. ProblemIdentity

所有站点最终输出统一结构：

```ts
type ProblemIdentity = {
  platform: string
  platformProblemId: string
  canonicalUrl: string
  contestId?: string
  problemIndex?: string
  sourcePlatform?: string
  sourceProblemId?: string
  confidence: 'url' | 'content' | 'manual'
}
```

规则：

- `platform` 使用 site id。
- `platformProblemId` 必须稳定。
- `canonicalUrl` 必须去除无意义 query。
- VJudge 需要尽量补充 `sourcePlatform` 和 `sourceProblemId`。
- 不确定时不要写入核心题库。

## 5. 内置站点 URL 规则

### 5.1 Codeforces

需要支持：

- `https://codeforces.com/problemset/problem/{contestId}/{index}`
- `https://codeforces.com/contest/{contestId}/problem/{index}`
- `https://codeforces.com/gym/{contestId}/problem/{index}`

建议 ID：

```text
{contestId}{index}
```

canonical URL 必须保留路径类型，禁止全部写成 `/contest/`：

- problemset：`https://codeforces.com/problemset/problem/{contestId}/{index}`
- 正式比赛：`https://codeforces.com/contest/{contestId}/problem/{index}`
- gym：`https://codeforces.com/gym/{contestId}/problem/{index}`

gym 或 API 同步题目若误用 `/contest/` 会触发 Codeforces 页面报错 `Illegal contest ID`。API 导入默认使用 problemset 链接。

附件页、提交页等非单题路径（如 `/gym/{id}/attachments`）导航时应解析为 gym/contest 主页：`https://codeforces.com/gym/{id}`。

### 5.2 AcWing

需要支持：

- `https://www.acwing.com/problem/content/{id}/`
- `https://www.acwing.com/problem/content/description/{id}/`

建议 ID：

```text
{id}
```

### 5.3 牛客

需要支持：

- `https://www.nowcoder.com/practice/{uuid}`
- `https://www.nowcoder.com/questionTerminal/{uuid}`
- `https://ac.nowcoder.com/acm/problem/{id}`
- `https://ac.nowcoder.com/acm/contest/{contestId}/{problem}`

建议 ID：

```text
practice:{uuid}
question:{uuid}
problem:{id}
contest:{contestId}:{problem}
```

### 5.4 VJudge

需要支持：

- `https://vjudge.net/problem/{OJ}-{problemId}`
- `https://vjudge.net/contest/{contestId}#problem/{index}`

建议 ID：

```text
problem:{OJ}:{problemId}
contest:{contestId}:{index}
```

VJudge 特别规则：

- VJudge 本身是平台。
- 原始 OJ 和原始题号写入 `sourcePlatform`、`sourceProblemId`。
- Contest 页面可能需要页面内容抓取才能补全原始题目。

### 5.5 PTA

Phase 5 已完成基础适配。

PTA 适配策略：

- URL 识别：支持练习题目页和考试题目页。
- 标题抓取：多策略降级（专用选择器 → h3 → document.title），Angular SPA 需要更长等待时间（7s 额外延迟）。
- 提交同步：DOM 表格抓取，支持评测结果、编译器、耗时、内存、分数列。
- 不强制抓取全部元数据。
- 文档记录无法适配的页面类型。

已支持的 URL 模式：

- `https://pintia.cn/problem-sets/{setId}/problems/{problemId}` — 练习题目页
- `https://pintia.cn/problem-sets/{setId}/exam/problems/{problemId}` — 考试题目页
- `https://pintia.cn/problem-sets/{setId}/exam/problems/type/7?problemSetProblemId={id}` — 考试题目页（带类型参数）

ID 格式：`{setId}-{problemId}`

PTA 适配限制：

- PTA 题目 URL 需要登录才能查看内容，标题抓取依赖登录态。
- PTA 题集（problem-sets）列表页和 dashboard 不是单题页面，不应识别为题目。
- PTA 是 Angular SPA，DOM 渲染延迟较大，标题抓取需要 7s 额外延迟。
- PTA 考试页面（exam-problems）结构与练习页面不同，已分别适配。
- PTA 提交记录通过 DOM 表格抓取，需要在提交记录页面操作。

### 5.6 洛谷

已完成适配。

洛谷适配策略：

- URL 识别：题目页 `/problem/{pid}`（如 P1014、B2005、CF1A 等）。
- 标题抓取：从 `document.title` 提取，自动剥离题号前缀（如 `P1055`）和方括号标签（如 `[NOIP 2008 普及组]`），只保留纯题目名。
- 提交同步：优先使用 `_contentOnly=1` API 获取鲜活 JSON 数据，降级到 `window._feInjection`，再降级到 DOM 抓取。
- 评测状态码映射：洛谷使用数字状态码（12=AC, 6/14=WA, 5=TLE, 4=MLE, 3=OLE, 7=RE, 2=CE, 0/1=TESTING）。

已支持的 URL 模式：

- `https://www.luogu.com.cn/problem/{pid}` — 题目页

ID 格式：`{pid}`（如 P1014、B2005）

洛谷适配中的关键教训（**务必参考**）：

- 洛谷是 Vue SPA，`window._feInjection` 只包含首次服务端渲染时的数据。用户在页面内切换筛选条件或翻页后，该变量中的数据**已过期**，不能直接使用。必须通过 `_contentOnly=1` 参数重新 fetch 当前 URL 对应的最新数据。
- `extractTitleScript()` 返回的脚本运行在浏览器上下文中（`executeScript`），其中的模板字符串反引号 `` ` `` 和 `${}` 是 **JavaScript 原生语法**，不要加反斜杠转义。
- 洛谷题目标题格式为 `P1055 [NOIP 2008 普及组] ISBN 号码`，需要用正则剥离前缀和标签，只保留末尾的纯题目名。

## 6. 新增站点完整流程（Checklist）

> [!IMPORTANT]
> 新增一个 OJ 平台不仅仅是写后端解析器。必须完成以下**全部步骤**，否则用户会发现"侧边栏没有、首页没有、全部平台没有"。

### 6.1 后端层（electron/）

1. **站点配置**：在 `electron/db/repositories/site/builtins.ts` 增加 `{id}` 的 DB seed（域名、URL pattern、cookie policy、adapter；需要登录自动填充时同时补 login URL pattern 和表单选择器）。`site_configs` 是运行时唯一配置源。
2. **URL 解析器**：在 `electron/parsers/sites/` 创建 `{id}.ts`，实现 `SiteAdapter` 接口（`match`, `parse`, `extractTitleScript`），并在 `electron/parsers/registry.ts` 注册。
3. **提交抓取器**：在 `electron/submissions/scrapers/domScraper.ts` 的 `scrapeCurrentPage()` 添加域名判断分发，并实现 `scrape{Name}()` 函数。
4. **同步服务关联**：在 `electron/submissions/syncService.ts` 中：
   - `syncCurrentPage()` 里添加该平台的特殊 URL 解析逻辑（如从 URL 参数提取 `pageProblemId`）。
   - `syncCurrentPage()` 里添加从 `rawJson` 提取 `_xxxProblemId` 的逻辑（将题号从抓取数据透传到写入层）。
   - `writeSubmissions()` 里添加**逐行关联**逻辑（从每条提交的 `rawJson` 读取题号，自动创建题目并关联）。
5. **测试**：在 `tests/parsers/siteRules.test.ts` 中添加 URL 解析测试（至少 3 个有效 + 3 个无效 URL）。

### 6.2 前端层（src/）— **不可遗漏！**

以下文件中都有**硬编码的平台注册表常量**，必须逐一添加新平台：

| 文件 | 需要添加的常量 |
|------|--------------|
| `src/features/home/HomePage.tsx` | `PLATFORM_NAMES`、`PLATFORM_URLS`、`PLATFORM_COLORS` |
| `src/features/analytics/Dashboard.tsx` | `PLATFORM_NAMES`，以及 `COLORS` 数组确保颜色足够 |
| `src/features/problems/ProblemDetail.tsx` | `PLATFORM_NAMES` |
| `src/features/problems/ProblemSidebar.tsx` | `PLATFORM_LABELS`（简写如 CF/LG），以及 `<option>` 下拉选项 |
| `src/features/settings/SettingsPage.tsx` | `PLATFORM_NAMES`，以及抓取提示文本中补充平台名 |

各平台的参考配置值：

```ts
// PLATFORM_NAMES 示例
{ codeforces: 'Codeforces', acwing: 'AcWing', nowcoder: '牛客', vjudge: 'VJudge', pta: 'PTA', luogu: '洛谷' }

// PLATFORM_LABELS 示例（侧边栏简写）
{ codeforces: 'CF', acwing: 'AcW', nowcoder: 'NC', vjudge: 'VJ', pta: 'PTA', luogu: 'LG' }

// PLATFORM_URLS 示例
{ codeforces: 'https://codeforces.com', acwing: 'https://www.acwing.com', ... }

// PLATFORM_COLORS 示例
{ codeforces: '#1da1f2', acwing: '#00a0e9', nowcoder: '#ff6a00', vjudge: '#4caf50', pta: '#8e24aa', luogu: '#3498db' }
```

### 6.3 文档更新

- 更新本文档（`docs/DESIGN/SITE_ADAPTER_GUIDE.md`）：添加新站点的 URL 规则、ID 格式、适配策略和注意事项。
- 同步相关模块 README、`docs/README.md` 和变更日志（如适用）。

## 7. SiteAdapter 接口与实现规范

### 7.1 接口定义

当前提交监测主线使用 `electron/adapters/types.ts` 中的 `SiteAdapter`：

```ts
export interface SiteAdapter {
  id: string
  name: string
  domains: string[]
  homeUrl: string
  isSpa?: boolean
  injectOnProblemPage?: boolean

  matchProblem(url: string): boolean
  parseProblem(url: string, ctx: ParseContext): Promise<ProblemIdentity | null> | ProblemIdentity | null

  matchSubmissionResult?(url: string): boolean
  injectHookScript?(): string
  parseSubmissionResult?(raw: SubmissionDetectionPayload): SubmissionData | null
  resolveProblemIdentity?(submission: SubmissionData, raw: SubmissionDetectionPayload): ProblemIdentity | null
  parseSubmissionTables?(tables: GenericTableData[], ctx: TableParseContext): SubmissionData[]
  scrapeSubmissions?(ctx: SubmissionScrapeContext): Promise<SubmissionData[]>
  syncSubmissions?(ctx: SyncContext): Promise<SubmissionData[]>
}
```

### 7.2 编写 Adapter 逻辑

创建站点目录并让 `index.ts` 只负责组装：

```ts
// electron/adapters/sites/mysite/index.ts
import type { SiteAdapter } from '../../types'
import { matchMysiteProblem, parseMysiteProblem } from './problem'
import { parseMysiteRealtimeSubmission } from './submissions'

export const myAdapter: SiteAdapter = {
  id: 'mysite',
  name: 'MySite',
  domains: ['mysite.com', 'www.mysite.com'],
  homeUrl: 'https://mysite.com',
  injectOnProblemPage: true,

  matchProblem(url) {
    return matchMysiteProblem(url)
  },

  parseProblem(url) {
    return parseMysiteProblem(url)
  },

  parseSubmissionResult(raw) {
    return parseMysiteRealtimeSubmission(raw)
  }
}
```

`problem.ts`、`submissions.ts`、`tables.ts` 中的函数应保持纯解析，方便单元测试覆盖。

### 7.3 注册 Adapter

在 `electron/adapters/sites/index.ts` 导出并加入 `builtinSiteAdapters`：

```ts
import { myAdapter } from './mysite'

export const builtinSiteAdapters: SiteAdapter[] = [
  // ...
  myAdapter,
]
```

`electron/adapters/registry.ts` 不直接引入站点细节，只消费 `builtinSiteAdapters`。

### 7.4 配置站点关联

如果该站点也需要出现在设置页或用户站点配置中，在 `electron/db/repositories/site/builtins.ts` 补充 seed，并同步 Renderer 的平台显示常量。不要重新创建 `siteRegistry.ts` 或第二份内存 builtins 配置。

## 8. 提交抓取器编写规范

实时提交监测必须默认 fail closed：

- `TESTING`、`UNKNOWN`、排队、判题中、运行中不入库。
- 没有最近正式提交 intent 的结果不入库。
- 自测、调试、样例测试、run code、custom test 不入库。
- 查看提交记录、打开提交详情、刷新历史页不应生成新提交。
- 站点网络接口能提供结果时，优先用网络 payload；DOM 文本只能作为有明确身份关联的兜底。
- 任何提交监测行为变化必须补 adapter、submission core 或 scraper 测试。

七个内置站点的实时策略以 `docs/DESIGN/SUBMISSION_MONITORING_DESIGN.md` 为准。

### 8.1 SPA 站点的数据获取陷阱

> [!CAUTION]
> 现代 OJ 普遍使用 SPA 框架（Vue/React/Angular）。在 SPA 中，页面内切换路由/筛选条件后，**服务端注入的初始数据已经过期**。直接读取注入变量（如 `window._feInjection`、`window.__NEXT_DATA__`）会抓到**错误的数据**。

正确的抓取优先级：

1. **优先发起 API 请求**：在 `executeScript` 中通过 `fetch()` 调用当前 URL 对应的 JSON 接口（如洛谷的 `?_contentOnly=1`），获取最新鲜的数据。
2. **降级到注入变量**：只有在 API 请求失败时，才尝试读取 `window._feInjection` 等全局变量。
3. **最终降级到 DOM**：如果连注入变量也不可用，再走传统的 DOM 选择器抓取。

示例（洛谷抓取策略）：

```ts
const data = await browserHost.executeScript(`
  (async () => {
    // 1. 优先 fetch 当前 URL 的 JSON 数据
    try {
      const u = new URL(location.href);
      u.searchParams.set('_contentOnly', '1');
      const res = await fetch(u.toString());
      if (res.ok) {
        const json = await res.json();
        const result = json?.currentData?.records?.result;
        if (result && Array.isArray(result)) {
          return { fromApi: true, records: result };
        }
      }
    } catch(e) {}

    // 2. 降级到注入变量
    try {
      const result = window._feInjection?.currentData?.records?.result;
      if (result && Array.isArray(result)) {
        return { fromApi: true, records: result };
      }
    } catch(e) {}

    // 3. 最终降级到 DOM 抓取
    const rows = [];
    // ... DOM 选择器逻辑
    return { fromApi: false, rows };
  })()
`)
```

### 8.2 executeScript 中的字符串陷阱

> [!WARNING]
> `executeScript(code)` 的参数是一个**字符串**，它会在浏览器的 WebContents 中执行。当你在 TypeScript 源码里用模板字符串构造这段代码时，要注意：
> - 脚本内部的反引号 `` ` `` 和 `${}` 是 JavaScript 语法本身，**不需要反斜杠转义**。
> - 如果你的 TypeScript 代码使用模板字符串包裹整段脚本，脚本内部应使用普通字符串引号 `'` 或 `"`，或者直接用原生模板字符串。
> - **常见错误**：写成 `` \`https://...\${id}\` `` 会产生语法错误 `Invalid character`。

### 8.3 题目关联机制（rawJson 透传）

在抓取提交记录时，每条记录关联的题目 ID 应通过 `rawJson` 字段透传：

1. **抓取器**（`domScraper.ts`）：将题号写入 `rawJson`，使用约定前缀 `_{platform}ProblemId`：
   ```ts
   rawJson: r.problem?.pid ? JSON.stringify({ _luoguProblemId: r.problem.pid }) : undefined
   ```

2. **同步服务**（`syncService.ts`）：
   - 在 `syncCurrentPage()` 中，从 `rawJson` 提取题号并挂载到提交对象上。
   - 在 `writeSubmissions()` 中，实现逐行关联：从每条提交读取 `_xxxProblemId`，自动 upsert 题目，并关联 `sub.problemId`。

### 8.4 标题清洗

不同 OJ 的页面标题格式差异很大，`extractTitleScript()` 应当清洗掉：

- 题号前缀（如洛谷的 `P1055`、`CF1A`）
- 标签/分类（如 `[NOIP 2008 普及组]`、`[USACO19DEC]`）
- 网站后缀（如 ` - 洛谷`、` - Codeforces`）

最终只保留纯题目名（如 `ISBN 号码`、`Two Sum`）。

### 8.5 评测状态映射

各 OJ 的评测状态表达方式不同：

- 文本型（AcWing/牛客/VJudge）：使用 `mapVerdict()` 做中文/英文关键词匹配。
- 数字型（洛谷）：查阅 OJ 文档或反向工程确认数字含义，写 `if/else` 映射。
- 公共 `mapVerdict()` 已覆盖常见中英文词汇，新平台如果使用文本型状态，优先复用。

## 9. 测试要求

每个站点至少测试：

- 有效题目 URL。
- 带 query 的题目 URL。
- 带 hash 的题目 URL。
- 首页。
- 题目列表页。
- 提交页。
- 不相关域名。

测试不应依赖网络。

## 10. Cookie 策略

站点配置中必须明确 Cookie 策略：

- `session-only`：只依赖 Electron session，不提供 CookieVault 查询。
- `vault-readable`：允许 CookieVault 读取，用于提交同步或 VJudge 等需求。

默认策略应保守。VJudge 可以使用 `vault-readable`。

## 11. 页面抓取规则

页面元数据抓取只在以下条件满足时执行：

- 站点已启用。
- URL 已识别为题目页。
- 页面加载完成。
- 抓取器属于白名单 adapter。

抓取失败原则：

- 不影响题目记录。
- 写入诊断事件。
- 不覆盖已有可靠字段为空值。

## 12. 不允许的适配方式

禁止：

- 通过模糊字符串把大量页面误识别为题目。
- 在 Renderer 中写核心 URL parser。
- 为了一个站点在 `main.ts` 里写专用逻辑。
- 把 Cookie 明文写入调试日志。
- 抓取失败就删除题目。
- **只写后端不写前端注册**（用户会发现"前端没有这个平台"）。
- **在 executeScript 脚本字符串中使用反斜杠转义模板字符串**（会产生语法错误）。
- **直接读取 SPA 框架的注入变量而不验证数据是否过期**（会抓到错误数据）。

## 13. VJudge Contest 映射说明

VJudge 的比赛（contest）与原始 OJ 题目存在映射关系：

- VJudge 题目 ID 格式：`{OJ}-{problemId}`（如 `Codeforces-123A`）
- VJudge contest 题目 URL：`vjudge.net/contest/{contestId}#problem/{letter}`
- VJudge contest 提交页：`vjudge.net/contest/{contestId}#status/{username}/{letter}/{result}`

当前实现：

- VJudge 题目 URL 识别为 `contest-{contestId}-{letter}` 格式。
- VJudge 提交页从 URL hash 提取题号字母。
- VJudge 全局状态页从 hash 提取 OJ 和题号。

未来扩展：

- contest_results 表可用于记录 VJudge 比赛结果。
- rating_history 表可用于记录 VJudge Rating 变化（如果 VJudge 有 Rating 系统）。
- VJudge contest 与原始 OJ 比赛的映射可通过 contest_id + source_platform 建立。
