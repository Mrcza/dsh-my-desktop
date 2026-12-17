# DeepSeek Harness 应用桌面插件（`dsh-launchpad`）实施方案

> **文档用途**：自包含的工程实施与交接规格书，供执行 AI 零歧义直接开发、联调与验收。
> **目标目录**：`/Users/brucechen/dsh-plugins/plugins/launchpad/`
> **包名**：`@local/dsh-launchpad`（通用开源插件，中英双语，不硬编码任何个人路径或特定插件名）
> **适配版本**：DeepSeek Harness `^0.3.0-rc.1`（`dsh.manifestVersion: 1`）

---

## 1. 项目概述与核心目标

将 DeepSeek Harness（DSH）的插件导航体验升级为 **iPadOS 风格的应用桌面（Launchpad）**，以纯第三方插件形态分发安装，**不修改 DSH 宿主源码**，停用或卸载后 100% 恢复原状：

1. **左侧栏极简改造**：保留官方完整的品牌/折叠、新建会话、工作区/会话列表与底部设置；插件区仅保留排在最顶部的唯一入口**「桌面 / Launchpad」**，隐藏其余所有插件行与「更多」按钮。
2. **iPadOS 风格多页桌面**：所有已启用插件以统一的 Squircle 圆角方形 App 图标呈现在中间主区域，支持响应式多页网格、直接拖拽重排、悬停合并文件夹、跨页移动与单图标自定义外观。
3. **开放式小组件（Widget）协议**：对外暴露零耦合的 `launchpad.widget` 子插槽与可选 `ctx.launchpadWidgets` 服务，支持 **6 种网格尺寸**（`1×2`、`2×1`、`2×2`、`3×2`、`4×2`、`4×3`），允许任何第三方插件按需提供桌面小组件并与 App 图标混排，同时内置 2 个示范小组件。
4. **底部 iOS 胶囊对话入口**：桌面底部中央常驻类似 iOS 搜索框的圆角胶囊条，单击后丝滑展开为完整的 DSH 原生对话输入卡片（含工作区选择、模型、权限、Agent 预设、Plan、附件、`@`/`/` 命令）；发送后平滑切入该会话的对话视图，收起时保留未发送草稿。
5. **快捷键个性化与双向恢复**：接入 DSH 原生 `ctx.shortcuts` 体系，支持自定义「返回桌面」快捷键；冲突时区分系统固定键（禁止覆盖）与可编辑键（弹窗确认后记录原绑定并覆写），一键「恢复默认」可同时还原桌面快捷键与被其顶替的原功能快捷键。
6. **本机壁纸与 Windows 风格显示模式**：支持通过 Host 端持久化保存本机图片（PNG / JPG / WebP / GIF / AVIF），提供 **填充、适应、拉伸、平铺、居中** 5 种显示模式、边缘底色、可选遮罩压暗与模糊滑块，以及 3 种内置极简背景风格。

---

## 2. 技术架构与 DSH 宿主接口规范

### 2.1 目录结构

```text
/Users/brucechen/dsh-plugins/plugins/launchpad/
├── IMPLEMENTATION_PLAN.md      # 本实施方案
├── README.md                   # 中英双语使用说明与第三方小组件接入示例
├── package.json                # DSH 插件清单（manifestVersion: 1）
├── cordis.patch.yml            # 挂载声明（id: dsh-launchpad）
├── icon.svg                    # 插件自身矢量图标（用于插件管理页）
├── index.js                    # Host 侧入口：Config Schema + 壁纸 HTTP 接口
├── client.js                   # Browser 侧入口（window.__ModuleLoader__.load）
├── locale/
│   ├── zh.json                 # 插件管理页元信息（中文）
│   └── en.json                 # 插件管理页元信息（英文）
├── runtime/                    # 运行时壁纸文件存储目录（不提交 Git，需加入 .gitignore）
└── tests/                      # 纯逻辑单元测试（node --test tests/*.mjs）
    ├── grid-layout.test.mjs    # 2D 网格占位、碰撞、重排、跨页、响应式缩放测试
    ├── folder-ops.test.mjs     # 文件夹合并、重命名、拖出、单图标自动解散测试
    ├── plugin-merge.test.mjs   # 双源插件合并、分类与增删保序测试
    └── shortcut-restore.test.mjs # 快捷键冲突检测与双向恢复状态机测试
```

> **构建约定**：沿用 `dsh-plugins/plugins/seasonal-touches` 与 `disk-monitor` 的零构建直接加载模式（ES Module `index.js` + `window.__ModuleLoader__.load` 格式 `client.js`），无需额外打包工具即可通过 `pnpm dsh plugin --profile web add /Users/brucechen/dsh-plugins/plugins/launchpad` 安装。若代码量较大需模块化，可在 `src/` 下拆分并通过 `esbuild`/`tsdown` 输出单文件 `client.js`，同时保留纯逻辑模块供 `node --test` 直接导入测试。

### 2.2 `package.json` 规范

```json
{
  "name": "@local/dsh-launchpad",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "description": "iPadOS-style desktop launcher with folders, open widgets, local wallpaper, and Spotlight-style chat pill for DeepSeek Harness",
  "exports": {
    ".": "./index.js",
    "./client": "./client.js",
    "./locale/*.json": "./locale/*.json",
    "./icon": "./icon.svg"
  },
  "files": [
    "index.js",
    "client.js",
    "cordis.patch.yml",
    "locale/*.json",
    "icon.svg",
    "README.md"
  ],
  "engines": {
    "dsh": "^0.3.0-rc.1"
  },
  "dsh": {
    "manifestVersion": 1,
    "bundle": {
      "patch": "./cordis.patch.yml"
    },
    "client": {
      "platform": "web",
      "immediately": true,
      "inject": [
        "@deepseek-ai/dsh-client-locale",
        "@deepseek-ai/dsh-client-ui-layout",
        "@deepseek-ai/dsh-client-ui-sidebar",
        "@deepseek-ai/dsh-client-ui-settings",
        "@deepseek-ai/dsh-client-ui-theme",
        "@deepseek-ai/dsh-client-shortcuts",
        "@deepseek-ai/dsh-client-ui-workspace",
        "@deepseek-ai/dsh-client-ui-conversation"
      ]
    }
  }
}
```

### 2.3 `cordis.patch.yml`

```yaml
- insert:
    - id: dsh-launchpad
      name: '@local/dsh-launchpad'
```

### 2.4 DSH 宿主与客户端关键 API 清单（已核验）

| 能力 | 真实 API / 插槽 | 用途 |
|---|---|---|
| Host 配置持久化 | `@deepseek-ai/schemastery` (`Config` + `.volatile()`) | 桌面布局、偏好、壁纸参数实时热同步，不触发插件重载 |
| Host HTTP 路由 | `ctx.inject(['connection'], c => c.connection.fetch.register({ path, methods, requestBody: 'buffered', fetch }))` | 本机壁纸的上传、读取、删除 |
| 浏览器配置读写 | `ctx.configForms.get('dsh-launchpad')` | 订阅和写入 Host Config |
| 侧栏入口注册 | `ctx.slots.inject('sidebar.panellist', ...)` (`id: 'launchpad', order: -100`) | 左侧栏顶部唯一「桌面」入口 |
| 主面板注册 | `ctx.slots.inject('main', ...)` (`key: 'launchpad'`) | 中间桌面主区域，并声明子插槽 `launchpad.widget` |
| 切换主面板 | `ctx.layout.selectPanel('launchpad' \| id \| null)` | 切到桌面 / 某插件功能页 / 对话工作区 |
| 读取已有侧栏插件 | `ctx.slots.entriesOfSlot('sidebar.panellist')` + `ctx.slots.subscribe('sidebar.panellist', cb)` | 动态发现所有有独立页面的插件 |
| 渲染原插件图标 | `renderFactorySlot('sidebar.panel.icon', { id, size, active: false })` | 复用插件在左侧栏注册的图标 |
| 读取已装组合包 | `ctx.remote.pluginManager.listBundles()` + `ctx.remote.$on('plugin-manager/changed', cb)` | 发现无独立页面但有配置/视觉面板的插件与后台插件（需可选读取并做权限判断） |
| 跳转插件详情/设置页 | `ctx.get('pluginNavigation')?.openBundle(packageName)` | 无独立功能页插件的左键跳转，以及所有插件右键「打开设置」 |
| 嵌入完整 DSH 对话框 | `renderFactorySlot('conversation.content', { variant: 'embedded', phase: 'hero', hero: true, onWorkspaceSelected })` | 底部胶囊展开后的完整 DSH 输入卡片 |
| 打开/新建会话 | `ctx.uiWorkspace.openSession(sessionId)` / `ctx.uiWorkspace.openWorkspace(workspaceId, ...)` | 底部对话发送后切入会话；「最近会话」小组件点击直达 |
| 快捷键注册与编辑 | `ctx.shortcuts.register(...)`, `catalog`, `fixedCatalog`, `describeBinding()`, `recording(bool)`, `edit(edit, rev)` | 快捷键录制、冲突检测、确认覆写与双向恢复 |
| 主题与响应式 | `useTheme(s => s.active.colorScheme)`, `useSessions`, `useWorkspaces`, `usePanelInfo` | 深浅主题适配、示范小组件数据源、选中态同步 |

---

## 3. 数据模型与持久化方案

### 3.1 Host `Config` Schema（`index.js`）

所有字段均标记 `.volatile()`，保证每次拖拽、改名、换背景实时生效而不重启插件：

```js
import z from '@deepseek-ai/schemastery'

export const Config = z.object({
  /** 启动时是否自动进入桌面（默认 false，保持进入对话工作区） */
  openOnStartup: z.boolean().default(false).volatile(),
  /** 桌面布局 JSON（版本化 Schema，见 3.2） */
  layoutJson: z.string().default('').volatile(),
  /** 背景配置 JSON（预设风格或本机图片 + 显示模式 + 遮罩/模糊） */
  backgroundJson: z.string().default('').volatile(),
  /** 单图标外观覆盖表 JSON（自定义名称、底座色板 ID） */
  iconOverridesJson: z.string().default('{}').volatile(),
  /** 桌面显隐名单 JSON（用户手动隐藏的图标 ID、手动放出的后台插件 ID） */
  visibilityJson: z.string().default('{}').volatile(),
  /** 因快捷键冲突被顶替的原命令记录 JSON（用于一键双向恢复） */
  displacedShortcutsJson: z.string().default('[]').volatile(),
})
```

### 3.2 核心数据结构（TypeScript 等价类型）

```ts
type WidgetSize = '1x2' | '2x1' | '2x2' | '3x2' | '4x2' | '4x3'

interface DesktopLayoutV1 {
  version: 1
  pages: DesktopPage[]
}

interface DesktopPage {
  id: string
  items: DesktopItem[]
}

type DesktopItem =
  | {
      kind: 'app'
      itemId: string        // 稳定 ID：panel:<panelId> 或 bundle:<packageName>
      col: number           // 0-based 列坐标
      row: number           // 0-based 行坐标
    }
  | {
      kind: 'folder'
      itemId: string        // folder:<uuid>
      title: string         // 默认「新建文件夹」/ "New Folder"
      col: number
      row: number
      children: string[]    // 内部 App 的 itemId 有序列表（仅允许 app，不允许嵌套 folder/widget）
    }
  | {
      kind: 'widget'
      itemId: string        // widget:<widgetId>:<instanceUuid>
      widgetId: string      // 对应 launchpad.widget 注册 ID
      size: WidgetSize
      col: number
      row: number
    }

interface BackgroundConfig {
  mode: 'preset' | 'image'
  preset: 'minimal' | 'glow' | 'dotgrid'   // 默认 'glow'
  imageFit: 'fill' | 'fit' | 'stretch' | 'tile' | 'center' // Windows 5 种模式，默认 'fill'
  imageBgColor: string                     // fit/center 模式下的边缘底色，默认 '#10141c'
  imageVersion: number                     // 每次上传新图自增，用于拼接 ?v= 破缓存
  scrimOpacity: number                     // 0 ~ 0.6，默认 0.15
  blurPx: number                           // 0 ~ 16，默认 0
}

interface DisplacedShortcutRecord {
  commandId: string
  wasModified: boolean
  previousBinding: object | null           // NormalizedBinding | null
}
```

### 3.3 双写缓存策略

- **读取**：组件挂载时先同步读取 `localStorage['dsh.launchpad.cache.v1']` 立即渲染（零白屏闪烁），随后 `ctx.configForms.get('dsh-launchpad')` 到达后以 Host Config 为权威数据源覆盖并回写本地缓存。
- **写入**：拖拽结束、改名、切换背景等变更立即更新内存 store 与 `localStorage`，并对 Host `form.set(...)` 做 250ms 防抖写入。

### 3.4 本机壁纸 Host HTTP 接口（`index.js`）

壁纸二进制文件统一存放在 `join(PLUGIN_ROOT, 'runtime')` 下，不进入 `localStorage` 与 `cordis.yml`：

| 路由 | 方法 | 功能与校验 |
|---|---|---|
| `/api/launchpad/wallpaper` | `GET` | 读取当前壁纸文件（按 `runtime/wallpaper.meta.json` 记录的文件名与 MIME），返回二进制流 + `Content-Type` + `Cache-Control: public, max-age=31536000, immutable`（配合 `?v=<imageVersion>`）；无壁纸时返回 `404`。 |
| `/api/launchpad/wallpaper` | `POST` | 接收原始图片 body（带 `Content-Type`）或 `multipart/form-data`；严格校验 MIME 白名单（`image/png`, `image/jpeg`, `image/webp`, `image/gif`, `image/avif`）与文件上限（**25 MB**）；原子写入 `runtime/wallpaper.<ext>` 与 `runtime/wallpaper.meta.json` 并清理旧文件；返回 `{ ok: true, mime, size, updatedAt }`。 |
| `/api/launchpad/wallpaper` | `DELETE` | 删除 `runtime/wallpaper.*` 与 meta 文件，返回 `{ ok: true }`。 |

---

## 4. 七大核心模块详细设计

### 4.1 左侧栏非破坏式精简与还原机制

**核心约束**：绝不替换 `sidebar` 插槽（否则会破坏 `ui-sidebar` 独占声明的 `sidebar.workspaces` 和 `sidebar.settings`）。

**实现方式**：
1. 在 `sidebar.panellist` 注册唯一入口：`id: 'launchpad'`，`order: -100`（排在所有插件之前），图标元素带上稳定属性 `data-launchpad-entry="true"`。
2. 在 `ctx.effect()` 中注入 `<style data-dsh-launchpad="sidebar">`，使用现代 CSS `:has()` 精确隐藏左侧栏导航区中的其余条目和「更多」按钮：
   ```css
   /* 展开态与收起窄栏均适用：保留含 data-launchpad-entry 的行，隐藏其余面板行与“更多”菜单锚点 */
   [data-slot="sidebar"] nav > div:not(:has([data-launchpad-entry="true"])),
   [data-slot="sidebar"] nav > button[aria-haspopup="menu"] {
     display: none !important;
   }
   ```
3. **验证与兜底**：若未来 DSH 变更 `nav` 内部包裹层级，增加第二条精确匹配规则（锚定 `[data-sidebar-scrollport] nav` 与 `button[aria-haspopup="menu"]` 的父容器），确保只隐藏同级非 Launchpad 兄弟节点，绝不影响 `sidebar.workspaces`、`sidebar.settings` 与顶部新建会话按钮。
4. **100% 还原**：`ctx.effect()` 返回的 disposer 移除该 `<style>` 元素，停用或卸载插件瞬间恢复所有原生左侧栏入口。

---

### 4.2 双源插件自动发现与点击/右键路由

桌面图标数据源由两个实时源合并去重而成：

| 插件类别 | 发现来源 | 默认是否上桌面 | 左键单击行为 |
|---|---|---|---|
| **A 类：有独立功能页的插件**（如磁盘监测、3B Health、AI Reader、自动化任务、插件管理） | `ctx.slots.entriesOfSlot('sidebar.panellist')`（排除 `launchpad` 自身） | **是** | `ctx.layout.selectPanel(panelId)` |
| **B 类：无独立功能页、有设置/视觉面板的插件**（如 `eye-theme`、`seasonal-touches`） | `pluginManager.listBundles()` 中已启用组合包，且满足：① 在 `settings.section` / `plugins.bundle.config` / `plugins.row.config` 有注册，或 ② 具备客户端模块且不在 A 类中 | **是** | `ctx.get('pluginNavigation')?.openBundle(packageName)`（若注册了 `settings.section` 且无 bundle 详情，可回退触发设置页） |
| **C 类：纯后台能力/工具类插件**（MCP、Skill、无 UI 宿主包） | `pluginManager.listBundles()` 其余已启用组合包 | **否（隐藏）** | 用户在「管理桌面」手动勾选放出后，左键执行 `openBundle(packageName)` |

**统一右键菜单（对桌面与文件夹内所有 App 图标生效）**：
- 打开插件功能页（仅 A 类显示）
- 打开插件设置 / 详情（调用 `pluginNavigation.openBundle(packageName)`）
- 自定义外观（弹出轻量弹窗：修改显示名称 + 选择内置 10 套 Squircle 配色/渐变 + 恢复默认）
- 移出文件夹（仅在文件夹内显示）
- 从桌面隐藏（移入「管理桌面 → 已隐藏」，随时可恢复）

**插件增删时的布局保序规则**：
- 每次插件列表更新时执行 `reconcileLayout(savedLayout, discoveredApps, visibility)`：
  - 已卸载/停用的 App ID 从对应页面或文件夹中自动移除（若文件夹因此仅剩 1 个 App，自动解散并原位替换为该 App）；
  - 新启用且默认可见的 App 自动追加到**最后一页首个可用 `1×1` 空位**（若末页已满则自动新建一页）；
  - 已在桌面或文件夹中的图标保持原有页码、坐标和文件夹归属完全不变。

---

### 4.3 iPadOS 风格多页桌面、2D 网格混排、拖拽与文件夹状态机

#### 1. 响应式网格规格
- 监听桌面主容器宽度（`ResizeObserver`）：
  - `width >= 1040px`：**5 列 × 4 行**（20 格/页）
  - `760px <= width < 1040px`：**4 列 × 4 行**（16 格/页）
  - `width < 760px`：**3 列 × 4 行**（12 格/页）
- 布局持久化以 **逻辑 5 列网格坐标** 为基准；在 4 列/3 列窄屏下，渲染层执行无损紧凑流式投影（小组件宽度自动钳制为 `Math.min(w, cols)`），**绝不覆盖写回**用户的宽屏布局坐标。

#### 2. 翻页交互
- 底部固定区显示 **页码圆点（Page Dots）**，支持点击切换、左右方向键切换、触控板/鼠标横向滚动（带防抖与阈值，避免一次轻滑连续翻多页）。
- 拖拽任意图标或小组件至桌面左侧/右侧 **48px 边缘热区** 悬停 **400ms**，自动翻到上一页或下一页（拖到末页右边缘时自动临时生成空白新页；松手若新页为空则自动回收）。

#### 3. 拖拽与文件夹状态机（Pointer Events，零第三方拖拽库依赖）
- **触发阈值**：鼠标/指针按下移动超过 **6px** 进入拖拽态（无需先长按抖动）；移动不足 6px 松手视为单击。
- **拖拽浮层**：使用 `position: fixed` + `transform: translate3d(x, y, 0) scale(1.06)` 跟随指针，原位显示半透明占位轮廓。
- **文件夹合并（仅 `app` 拖到 `app` 或 `folder` 上）**：
  - 指针中心进入目标 `1×1` 图标中心 **60% 核心区** 时启动 **350ms 悬停计时器**；
  - 达到 350ms 后目标图标外圈出现毛玻璃放大预览环；此时松手：
    - `app → app`：在目标坐标新建 `folder`，`children: [targetAppId, draggedAppId]`；
    - `app → folder`：将 `draggedAppId` 追加到该文件夹末尾。
  - 若指针进入目标边缘区（未停满 350ms 或拖的是 `folder` / `widget`），则触发**2D 网格自动让位重排**（同页内其他元素平滑位移，无法放下时自动顺延至下一页空位）。
- **文件夹毛玻璃展开浮层**：
  - 点击文件夹图标，居中弹出毛玻璃卡片（`backdrop-filter: blur(24px) saturate(160%)`），带平滑缩放过渡动画；
  - 顶部标题点击即可原地编辑并按 Enter / 失焦保存；
  - 内部以 3×3 网格展示图标（超过 9 个支持内部滚动或分页）；支持内部拖拽排序；
  - 将图标拖出浮层边界外超过 **300ms** 自动关闭浮层并无缝衔接桌面拖拽，松手即移回桌面；
  - 文件夹内仅剩 **1 个图标** 时自动解散文件夹，将剩余图标放回文件夹原坐标。

---

### 4.4 开放式小组件（Widget）协议

#### 1. 支持的 6 种标准尺寸

| 尺寸标识 | 占位（列×行） | 典型适用场景 |
|---|---|---|
| `1x2` | 1 列 × 2 行 | 竖向快捷指标、迷你时钟、状态条 |
| `2x1` | 2 列 × 1 行 | 横向通知条、快速状态摘要、单行统计 |
| `2x2` | 2 列 × 2 行 | 标准方形卡片（最近会话、日历、健康圆环） |
| `3x2` | 3 列 × 2 行 | 中等宽幅图文卡、多条待办/进度 |
| `4x2` | 4 列 × 2 行 | 宽幅数据看板、磁盘 I/O 迷你趋势图 |
| `4x3` | 4 列 × 3 行 | 大型仪表盘、多指标综合面板 |

> **约束**：小组件可与 App 图标混排并跨页拖拽，但**不可拖入文件夹**；右键小组件提供「切换尺寸（仅列出该小组件声明的 `sizes`）」「打开所属插件」「从桌面移除」。

#### 2. 零耦合双层开放协议

Launchpad 在注册 `main`（`key: 'launchpad'`）时：
1. 声明子插槽：`'launchpad.widget': { kind: 'list', scope: 'root' }`
2. 提供可选 Cordis 服务：`ctx.reflect.provide('launchpadWidgets', widgetRegistry)`

```ts
// 开放服务接口（其他插件通过 ctx.get('launchpadWidgets') 可选访问）
interface LaunchpadWidgetMeta {
  id: string                  // 与 launchpad.widget 注册的 id 一致
  pluginName?: string         // 所属 npm 包名（用于「打开所属插件」）
  panelId?: string            // 可选关联的 main panelId
  title: string | (() => string)
  description?: string | (() => string)
  sizes: WidgetSize[]         // 支持的尺寸列表，默认 ['2x2']
  defaultSize?: WidgetSize    // 默认尺寸，缺省取 sizes[0]
}

// Launchpad 渲染每个小组件时传入的 Owner Props
interface LaunchpadWidgetOwnerProps {
  size: WidgetSize            // 当前网格尺寸
  cols: number                // 实际占用列数（窄屏钳制后）
  rows: number                // 实际占用行数
  colorScheme: 'light' | 'dark'
  openApp: () => void         // 一键跳转到所属插件功能页或设置页
}
```

- **降级发现**：如果某第三方插件只调用了 `ctx.slots.inject('launchpad.widget', ...)` 而未调用 `ctx.launchpadWidgets.registerMeta(...)`，Launchpad 依然自动发现它，使用其 `label` 作为标题、默认 `sizes: ['2x2']`。
- **错误隔离**：桌面渲染每个小组件实例时外层包裹独立的 React `WidgetErrorBoundary`；任何第三方小组件抛错仅在卡片内显示「小组件加载异常 · 重试 / 移除」，绝不导致桌面崩溃。

#### 3. 第三方插件接入示例（写入 `README.md` 与本方案供复用）

```js
// 任何第三方插件的 client.js 中均可零耦合接入：
// 未安装 Launchpad 时完全静默不报错；安装 Launchpad 后自动出现在「+ 添加小组件」画廊中。
ctx.slots.inject('launchpad.widget', () => {
  const disposeMeta = ctx.get('launchpadWidgets')?.registerMeta({
    id: 'disk-monitor:io-summary',
    pluginName: '@local/dsh-disk-monitor',
    panelId: 'disk-monitor',
    title: () => '磁盘读写概览',
    description: () => '实时展示今日物理磁盘读写总量',
    sizes: ['2x1', '2x2', '4x2'],
    defaultSize: '2x2',
  })
  const disposeSlot = ctx.slots.register(
    { name: 'launchpad.widget', id: 'disk-monitor:io-summary', label: () => '磁盘读写概览' },
    DiskIoSummaryWidget,
  )
  return () => {
    disposeSlot()
    disposeMeta?.()
  }
})
```

#### 4. 内置 2 个示范小组件（随 Launchpad 交付）
1. **时钟与日期（`launchpad:clock`）**：支持 `1x2` / `2x1` / `2x2`；展示当前时间、日期、星期与问候语，随尺寸自适应排版（仅在桌面可见时每秒/每分钟更新，切离页面停止定时器）。
2. **最近会话（`launchpad:recent-sessions`）**：支持 `2x1` / `2x2` / `3x2` / `4x2`；读取标准 `useSessions` 与 `useWorkspaces` Hook，展示最近 2~6 条未归档非空白会话的标题、所属工作区与运行状态点，点击直接调用 `ctx.uiWorkspace.openSession(id)` 续聊。

---

### 4.5 底部 iOS 胶囊对话条与丝滑展开完整 DSH Composer

桌面底部采用上下两层固定结构（无多余 Dock 图标行）：
- 上层：页码圆点（Page Dots）
- 下层：居中悬浮的 **iOS Spotlight 风格对话胶囊**

#### 1. 折叠态（胶囊条）
- 外观：高度 `44px`、宽度 `min(420px, 86vw)`、`border-radius: 999px` 的半透明毛玻璃长条，内含轻量搜索/对话图标、占位提示（「输入任务或开始新对话…」），以及右侧快捷键提示。
- **未发草稿提示**：若用户之前在展开态输入了文字但未发送就收起，胶囊左侧亮起柔和圆点，文字位置展示截断的草稿预览，点击继续编辑。

#### 2. 展开态（完整原生 DSH 对话框）
- **原生能力复用**：展开后在桌面底部居中浮层（宽度 `min(760px, 92vw)`）中挂载由 `SessionProvider` 包裹的 DSH 原生组件工厂：
  ```js
  renderFactorySlot('conversation.content', {
    variant: 'embedded',
    phase: 'hero',
    hero: true,
    onWorkspaceSelected: handleWorkspaceSelected,
  }, {
    slots: { views: EmptyViews }, // 仅呈现完整 Hero/Composer 输入卡片，不渲染历史消息流
  })
  ```
- **Session 绑定策略**：
  - 首次展开时绑定当前最近活跃工作区的空白会话（若无则保持 `sessionId: undefined`，由原生工作区选择器触发 `onWorkspaceSelected` 自动创建/绑定空白会话并 `adopt` 搬移草稿）。
  - 完整保留 DSH 原生能力：工作区选择、模型选择、权限模式、Agent 预设、Plan Mode、附件上传/拖拽、`@` 引用与 `/` 命令。
- **发送后自动切换**：监听所绑定空白会话的提交动作（会话由 `blank: true` 变为非空白或出现 `pendingSubmissions`）→ 立即平滑关闭浮层并调用 `ctx.uiWorkspace.openSession(activeSessionId)` + `ctx.layout.selectPanel(null)` 切入主对话视图。
- **收起交互**：点击浮层外部背景或按 `Esc`（且当前无下拉菜单/输入法组合时）→ 平滑收起回胶囊态，保留草稿不清空。

#### 3. 丝滑变形动画规范
- 使用 FLIP / 统一容器变形（`transition: width 320ms cubic-bezier(0.22, 1, 0.36, 1), height 320ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease`），展开时背景网格轻微柔和虚化或压暗（`opacity` / `scale(0.985)`），焦点自动落入输入框。
- 严格遵守 `@media (prefers-reduced-motion: reduce)`：减弱动态效果模式下直接切换无位移动画。

---

### 4.6 快捷键个性化录制、冲突确认覆写与双向恢复默认

#### 1. 注册与默认键位
通过 `ctx.shortcuts.register` 注册命令 `id: 'launchpad.open'`：
- `desktop:macos`：`Cmd + Shift + H`（`{ code: 'KeyH', modifiers: ['primary', 'shift'] }`）
- `desktop:windows` / `desktop:linux`：`Ctrl + Shift + H`
- `web:macos` / `web:windows`：`Mod + Alt + H`（避开浏览器自带历史记录快捷键）
- `resolve()`：在非模态遮挡（或仅侧栏打开）时执行 `ctx.layout.selectPanel('launchpad')`；若当前已在桌面，可选再次按下切回对话工作区（`selectPanel(null)`）。

#### 2. 专属录制器与冲突判定流程（内置在 Launchpad 设置页）
1. 用户点击「修改快捷键」→ 调用 `await ctx.shortcuts.recording(true)` 暂时挂起原生菜单加速键 → 捕获用户按下的物理键位组合生成 `candidate`。
2. 调用 `const result = ctx.shortcuts.describeBinding(candidate)`：
   - **情况 A（不可用或命中系统固定键 `fixedCatalog`）**：`result.issue !== null` 或冲突 ID 存在于 `fixedCatalog` → 立即红色提示「此键位为系统保留固定快捷键（如停止生成/发送），无法覆盖」，拒绝保存。
   - **情况 B（命中可编辑快捷键 `catalog`）**：`result.conflicts` 非空（排除 `launchpad.open` 自身）→ 读取冲突命令的本地化名称 `conflictLabel`，弹出**确认对话框**：
     > 「快捷键 `{keys}` 当前被「`{conflictLabel}`」占用。确认更改后将清空「`{conflictLabel}`」的快捷键绑定；之后点击恢复默认可一并还原。是否继续？」
     - 用户点击**取消**：放弃修改，保持原样。
     - 用户点击**确认更改**：
       1. 读取当前 `ctx.shortcuts.config.getSnapshot().revision`；
       2. 将每个冲突命令的 `{ commandId, wasModified, previousBinding }` 持久化写入 Host Config 的 `displacedShortcutsJson`（若同一命令此前已被记录过，保留其最早的原绑定）；
       3. 依次执行 `await ctx.shortcuts.edit({ kind: 'clear', id: conflictId }, rev)` 获取新 revision；
       4. 执行 `await ctx.shortcuts.edit({ kind: 'set', id: 'launchpad.open', binding: candidate }, nextRev)`；
       5. 调用 `await ctx.shortcuts.recording(false)`。
   - **情况 C（无冲突）**：直接 `ctx.shortcuts.edit({ kind: 'set', id: 'launchpad.open', binding: candidate }, rev)` 保存。

#### 3. 一键「恢复默认」（双向恢复）
用户点击「恢复默认快捷键」时：
1. 读取最新 `revision`，先调用 `await ctx.shortcuts.edit({ kind: 'reset', id: 'launchpad.open' }, rev)` 恢复「返回桌面」的默认键位。
2. 读取 `displacedShortcutsJson` 中的记录列表，逐条检查目标命令当前是否仍处于未绑定状态（`binding === null`）：
   - 若原记录 `wasModified === false`：调用 `ctx.shortcuts.edit({ kind: 'reset', id: rec.commandId }, nextRev)` 恢复其系统默认绑定；
   - 若原记录 `wasModified === true && rec.previousBinding !== null`：调用 `ctx.shortcuts.edit({ kind: 'set', id: rec.commandId, binding: rec.previousBinding }, nextRev)` 恢复用户原本自定义的绑定。
3. 清空 `displacedShortcutsJson`，弹出成功 Toast 明确告知已恢复的命令列表。

---

### 4.7 视觉系统、单图标定制与 Windows 风格本机壁纸

#### 1. iPadOS 风格 App 图标规范
- **统一形状**：`64px × 64px`（窄屏 `56px × 56px`）Squircle 圆角方形（`border-radius: 22%`），带细腻高光内描边与柔和接触阴影，悬停微抬升 `scale(1.04)`，按下 `scale(0.95)`。
- **图标内容优先级**：
  1. 若该插件包声明并可加载自定义彩色 `icon.svg`（通过 DSH 插件元数据图标 URL），居中渲染；
  2. 否则使用 `renderFactorySlot('sidebar.panel.icon', { id, size: 30, active: false })` 渲染原单色图标，前景纯白，背景按 `hash(itemId)` 自动映射至内置 **10 套高质感渐变色板**（靛蓝、琥珀橙、翡翠绿、珊瑚红、深海青、紫罗兰、玫瑰粉、石墨灰、暖金、松石蓝）。
- **单图标定制**：右键「自定义外观」可修改显示名称、从 10 套色板中任选底座色，或一键恢复默认。

#### 2. 桌面背景与 Windows 风格本机壁纸
- **无需兼容 `eye-theme`**；通过 `useTheme(s => s.active.colorScheme)` 适配 DSH 深浅主题。
- **内置 3 种克制背景**：极简纯色（`minimal`）、柔和弥散光晕（`glow`，默认）、细点阵网格（`dotgrid`）。
- **本机壁纸与 5 种 Windows 显示模式**（通过独立背景层 `div.lp-wallpaper-layer` 渲染，避免模糊滤镜影响前景图标）：

| 模式 | CSS 映射 |
|---|---|
| **填充（Fill）** | `background-size: cover; background-position: center; background-repeat: no-repeat;` |
| **适应（Fit）** | `background-size: contain; background-position: center; background-repeat: no-repeat; background-color: <imageBgColor>;` |
| **拉伸（Stretch）** | `background-size: 100% 100%; background-position: center; background-repeat: no-repeat;` |
| **平铺（Tile）** | `background-size: auto; background-position: top left; background-repeat: repeat;` |
| **居中（Center）** | `background-size: auto; background-position: center; background-repeat: no-repeat; background-color: <imageBgColor>;` |

- **文字可读性保护**：
  - 启用图片壁纸时，桌面图标名称与页码圆点自动切换为高对比浅色文字 + 柔和 `text-shadow: 0 1px 3px rgba(0, 0, 0, 0.55)`；
  - 提供独立遮罩层控制 **压暗不透明度（`0%–60%`，默认 `15%`）** 与背景层 **模糊度（`0–16px`，默认 `0px`，配合 `transform: scale(1.04)` 消除模糊白边）**。

#### 3. 顶部轻量工具栏（桌面右上角）
在桌面顶部安全区（遵循 `--dsh-frame-top-clearance` 与 `--dsh-frame-leading-clearance`，避开 macOS 红绿灯与 Windows 顶栏）右侧提供 3 个极简图标按钮：
- **`+` 添加小组件**：打开小组件画廊抽屉/弹窗，按插件分组预览所有已注册小组件与可选尺寸，一键添加到当前页。
- **整理 / 管理桌面**：管理被隐藏的图标、按需放出 C 类纯后台插件、一键重置默认布局。
- **壁纸与桌面设置**：快速跳转或展开桌面设置（壁纸上传与 5 种模式、遮罩/模糊滑块、背景预设、启动默认进桌面开关、快捷键录制与双向恢复）。

---

## 5. 分阶段施工路线图

建议执行 AI 按以下 4 个阶段推进，每阶段结束后均需通过对应单元测试与实机验证再进入下一阶段：

### Phase 1：插件骨架、左侧栏改造与基础桌面（MVP）
- **产出文件**：`package.json`, `cordis.patch.yml`, `icon.svg`, `locale/zh.json`, `locale/en.json`, `index.js`（Config Schema）, `client.js`（基础版）
- **核心任务**：
  1. 注册 `sidebar.panellist`（`id: 'launchpad', order: -100`）与 `main`（`key: 'launchpad'`）。
  2. 注入非破坏式左侧栏隐藏样式，验证展开/收起窄栏、macOS/Web 布局与停用还原。
  3. 实现双源插件扫描（A 类 `sidebar.panellist` + B/C 类 `pluginManager.listBundles`），渲染 Squircle 网格图标，打通左键直达与右键菜单基础项。
  4. 实现 `settings.section` 设置页基础框架与「启动时自动进入桌面」开关。
- **出口标准**：插件安装后左侧栏仅剩「桌面」入口 + 工作区 + 设置；中间展示所有 A/B 类插件大图标且点击可正确跳转；停用插件左侧栏瞬间恢复。

### Phase 2：iPadOS 交互核心（2D 网格拖拽、文件夹、分页与持久化）
- **产出文件**：纯逻辑网格与文件夹引擎 + `tests/grid-layout.test.mjs`, `tests/folder-ops.test.mjs`, `tests/plugin-merge.test.mjs`
- **核心任务**：
  1. 实现 2D 网格占位与碰撞重排算法（原生支持任意 `w × h` 尺寸元素与响应式列数钳制）。
  2. 实现 Pointer Events 拖拽（6px 阈值）、350ms 悬停合成文件夹、毛玻璃展开弹层、原地重命名、拖出移回桌面、单图标自动解散。
  3. 实现多页翻页（圆点点击、横向滚轮/触控板、边缘悬停 400ms 跨页拖拽与自动增删末页）。
  4. 接入 Host Config + `localStorage` 双写持久化与插件增删保序合并。
- **出口标准**：全部纯逻辑单元测试通过；实机拖动图标换位、合并/解散文件夹、跨页移动，刷新浏览器与重启 DSH 后布局 100% 保持。

### Phase 3：开放式小组件系统 + 底部 iOS 胶囊对话条
- **核心任务**：
  1. 在 `main`（`key: 'launchpad'`）声明 `launchpad.widget` 子插槽，提供 `ctx.launchpadWidgets` 服务，支持 6 种尺寸（`1×2`、`2×1`、`2×2`、`3×2`、`4×2`、`4×3`）、独立 ErrorBoundary、「+ 添加小组件」画廊与右键切尺寸/移除。
  2. 实现 2 个内置示范小组件：`launchpad:clock` 与 `launchpad:recent-sessions`。
  3. 实现底部 iOS 胶囊条 + FLIP/Spring 丝滑展开为嵌入 `conversation.content` Factory 的完整 DSH 对话框；打通草稿保留、发送后平滑切入对话视图与 `Esc`/外部点击收起。
- **出口标准**：两个内置小组件可添加、与 App 图标混排、跨页拖拽、自由切换尺寸；模拟一个抛错的测试小组件不会影响桌面其余内容；底部胶囊点击丝滑展开完整 DSH 选项，发送后自动跳转至对应会话实时输出。

### Phase 4：快捷键冲突覆写与双向恢复 + 本机壁纸（5 种模式）与打磨
- **产出文件**：`index.js`（壁纸 HTTP 接口）, `tests/shortcut-restore.test.mjs`, `README.md`
- **核心任务**：
  1. 在 `index.js` 实现 `/api/launchpad/wallpaper` 的 `GET/POST/DELETE` 与安全校验（白名单 MIME、25MB 上限、原子写入、清理旧文件）。
  2. 在设置页实现本机壁纸上传/清除、Windows 5 种显示模式（填充/适应/拉伸/平铺/居中）、边缘底色、压暗遮罩与模糊滑块、单图标改名与色板定制。
  3. 实现 `launchpad.open` 快捷键注册、专属录制器、固定键拦截、可编辑键冲突确认弹窗与一键双向恢复默认。
  4. 完善中英双语词典、无障碍 `aria-label`、减弱动态效果降级与 `dispose` 全量资源清理。
- **出口标准**：4K 本机图片上传与 5 种模式切换正常且重启保留；快捷键与已有命令冲突时弹窗提示，确认后可覆写，点击恢复默认后原命令快捷键同步恢复。

---

## 6. 边界条件、降级策略与风险清单

1. **无 `pluginManager/listBundles` 权限或远端受限**：优雅降级为仅展示 A 类（`sidebar.panellist`）插件，不弹报错 Toast，不阻塞桌面渲染。
2. **展开底部对话框时无任何工作区**：原样保留 DSH 原生 Hero 的工作区引导选择器，不拦截其目录选择流程；禁止在未绑定工作区时强制发送。
3. **第三方小组件崩溃或尺寸越界**：外层 ErrorBoundary 隔离异常；小组件声明了非法尺寸或窄屏列数不足时自动钳制 `Math.min(w, cols)`，绝不破坏 CSS Grid 布局。
4. **壁纸文件损坏或被手工删除**：`GET /api/launchpad/wallpaper` 返回 404 时，前端自动静默回退到当前主题的 `glow` 预设背景，并在设置页提示「壁纸文件不存在，请重新选择」。
5. **macOS / Windows 桌面端窗口安全区**：桌面顶部工具栏与网格容器必须叠加 `var(--dsh-frame-top-clearance, 0px)` 和 `var(--dsh-frame-leading-clearance, 0px)`，避免内容与红绿灯或展开侧栏按钮重叠。
6. **零残留卸载**：`ctx.effect()` 与 `ctx.on('dispose')` 必须清理所有 `<style>`、全局事件监听器、`ResizeObserver`、定时器、`shortcuts` 注册与 `launchpadWidgets` 服务。

---

## 7. 验收标准与测试清单

### 7.1 自动化单元测试（`node --test tests/*.mjs`）
- [ ] **2D 网格布局测试**：验证 `1×1` App 与 6 种尺寸小组件混排无重叠；验证放置冲突时自动顺延；验证 5 列→4 列→3 列窄屏钳制不破坏原始 5 列坐标。
- [ ] **文件夹状态机测试**：验证 `app+app` 合并、`app+folder` 追加、原地改名、拖出图标、仅剩 1 个图标时自动解散、以及禁止 `widget`/`folder` 进入文件夹。
- [ ] **双源合并测试**：验证 A/B/C 三类插件正确分类；新增插件追加末页；卸载插件自动移除且其余图标/文件夹坐标零漂移。
- [ ] **快捷键双向恢复测试**：验证命中固定键拒绝保存；命中可编辑键记录 `displacedShortcuts`；连续多次改绑覆盖不同命令时，恢复默认能全部还原。

### 7.2 实机联调与手工验收
- [ ] **安装与还原**：通过 `pnpm dsh plugin --profile web add /Users/brucechen/dsh-plugins/plugins/launchpad` 安装启用，左侧栏只显示「桌面」+ 工作区 + 设置；在插件管理页关闭本插件，左侧栏瞬间 100% 恢复原生列表。
- [ ] **桌面交互**：直接鼠标拖动图标换位、悬停 350ms 合成文件夹、展开毛玻璃浮层改名并拖出解散、触控板横滑与边缘悬停 400ms 跨页拖拽均流畅无卡顿。
- [ ] **小组件生态**：在「+ 添加小组件」添加「时钟与日期」与「最近会话」，右键切换 6 种允许尺寸中的不同规格，点击最近会话成功跳转续聊。
- [ ] **底部胶囊对话**：折叠态呈圆角胶囊；单击丝滑展开完整 DSH 对话框（含工作区/模型/权限/预设/附件）；输入文字按 `Esc` 收起后胶囊显示草稿提示，再点开草稿完整保留；点击发送后平滑切入对话视图并正常流式回复。
- [ ] **快捷键冲突与恢复**：将「返回桌面」改为与「切换侧栏」相同的键位 → 弹出冲突提示 → 确认后新键位生效 → 点击「恢复默认」→ 「返回桌面」与「切换侧栏」均恢复原键位。
- [ ] **本机壁纸**：上传一张本地图片，依次切换「填充 / 适应 / 拉伸 / 平铺 / 居中」5 种模式并调节遮罩压暗与模糊滑块，刷新页面后壁纸与参数完整保留；删除壁纸后平滑切回内置背景。
