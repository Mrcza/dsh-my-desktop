# dsh-my-desktop（应用桌面 / MyDesktop）

> **GitHub**：[Mrcza/dsh-my-desktop](https://github.com/Mrcza/dsh-my-desktop) · **npm**：[`dsh-my-desktop`](https://www.npmjs.com/package/dsh-my-desktop)

> **中文简介** · [English Version Below](#english-overview)

将 DeepSeek Harness（DSH `^0.3.0-rc.4 || ^0.4.0-alpha.1`）的插件导航升级为 **iPadOS 风格的多页应用桌面**。本插件以纯第三方插件形态运行，**零修改 DSH 宿主源码**，停用或卸载后 100% 恢复原生侧栏与状态。

## 界面预览

| 暗色壁纸桌面 | 浅色桌面与小组件 |
| :---: | :---: |
| ![暗色壁纸桌面](docs/images/desktop-dark.png) | ![浅色桌面与小组件](docs/images/desktop-light.png) |

| 小组件画廊 | Spotlight 对话胶囊 |
| :---: | :---: |
| ![小组件画廊](docs/images/widget-gallery.png) | ![Spotlight 对话胶囊](docs/images/spotlight-pill.png) |

---

## 核心特性

1. **非破坏式极简左侧栏**
   - 保留 DSH 官方品牌/折叠、新建会话、工作区/会话列表与底部设置；
   - 插件导航区仅保留排在最顶部的**「桌面 / MyDesktop」**入口，自动隐藏其余插件行与「更多」菜单（展开态、56px 窄图标栏与抽屉模式全适配）；
   - 停用或卸载插件后，移除注入样式表，原侧栏瞬间 100% 复原。
2. **iPadOS 风格多页桌面与文件夹**
   - 自动发现并合并所有已启用插件：**A 类**（独立侧栏页面插件）、**B 类**（含配置或前端界面的插件）默认上桌面，**C 类**（纯后台能力插件）可在「管理桌面」按需放出；通过 `ctx.modules.subscribeModules` 与 `modulesSettled` 门控避免启动发现阶段误裁剪已保存布局；
   - 统一连续曲率 Squircle 图标（支持原插件彩色 `icon.svg`、10 套高质感渐变色板与右键「自定义外观」改名/换色）；
   - **大屏模式（默认：大屏自由）与经典居中三档布局**：支持在设置中通过 3 卡片可视化示意图切换 **`大屏自由`（默认）** / **`大屏分区`** / **`经典居中`**，大屏模式按窗口比例自动舒展并保存独立无损 `adaptive` 坐标覆盖层（缩放窗口与切换模式均不丢失坐标）；大屏分区支持小组件与应用左右独立悬停滚轮/触控板/滑动翻页（`160ms` 惯性流锁隔离）、发光分割线、方向互换（`widgets-left` / `widgets-right`）及窄屏顶部胶囊标签页自动回退；经典模式保留固定 `5×3` 宽松 / `6×4` 标准 / `8×5` 紧凑三档密度与无损响应式投影；
   - 原生 Pointer Events 直接拖拽（含 Pointer Capture 失捕与交接保护、`isActive` FLIP 门控）：实时让位重排预览、悬停目标中心 350ms 合并文件夹、毛玻璃文件夹弹层（原地改名、内部排序、拖出 300ms 无缝接回桌面、仅剩 1 个图标自动解散）、左右 48px 边缘悬停 400ms 跨页拖拽。
3. **开放式小组件（Widget）协议 v2**
   - 对外暴露零耦合的 `my-desktop.widget` 子插槽与可选 `ctx.get('myDesktopWidgets')` 服务（待 `myDesktopWidgets` 进入 Cordis `ACTIVE` 后声明子槽，并保留 `my-desktop:` 命名空间），支持 **6 种标准尺寸**（`1×2`、`2×1`、`2×2`、`3×2`、`4×2`、`4×3`）、声明式设置项与基于独立 `PreviewErrorBoundary`（不共享可弃用槽位）的小组件画廊实时微缩预览；
   - 每个小组件实例享有双重崩溃隔离（React `WidgetErrorBoundary` + DSH 槽位 `onEntryError` 兜底，含 `2×1` 单行紧凑兜底卡），画廊外层具备 `GalleryDrawerErrorBoundary` 兜底，支持崩溃后完整 React 元素重试与按 entry/winner 维度隔离故障状态；已卸载或失效的小组件在桌面展示占位提示并提供一键清理入口（`pruneMissingWidgets`）；
   - 统一复用 `ContextMenu` 实现视口自适应菜单、尺寸切换与全键盘排序（向前/向后移动、移至上一页/下一页）；
   - 内置 **5 个示范小组件**（覆盖全部 6 种尺寸）：
     - **时钟与日期（`my-desktop:clock`）**：`1×2` / `2×1` / `2×2`（离开桌面或页面隐藏时自动暂停定时器）
     - **最近会话（`my-desktop:recent-sessions`）**：`2×1` / `2×2` / `3×2` / `4×2`（点击直达续聊）
     - **工作区脉搏（`my-desktop:workspace-pulse`）**：`2×1` / `2×2` / `3×2` / `4×2` / `4×3`（实时工作区指标、运行态统计与快捷启动）
     - **待处理审批（`my-desktop:pending-approvals`）**：`2×1` / `2×2` / `3×2` / `4×2`（实时汇总待审批会话动态，点击直达）
     - **DeepSeek 余额与峰谷时段（`my-desktop:deepseek-balance`）**：`2×1` / `2×2` / `3×2` / `4×2`（实时余额、北京时间今日消耗、峰谷定价状态与倒计时，以及宽卡 24h 时间轴；通过 Host 只读代理 `/api/my-desktop/deepseek-balance` 复用 `ctx.credentials` / `deepseekAccount` / 环境变量凭据）
4. **底部悬浮 Dock 与 iOS 胶囊对话入口（Spotlight Pill）**
   - 底部玻璃 Dock 整合页码指示器（支持 `ArrowLeft`/`ArrowRight`/`Home`/`End` 键盘焦点同步）与 Spotlight 对话胶囊，可在设置中自由切换显隐；关闭 Spotlight 时仍保留新建对话回退入口；
   - 折叠态为 44px 毛玻璃圆角胶囊，含快捷键提示、无障碍草稿名称/描述与未发草稿红点/预览；单击丝滑展开为完整的 DSH 原生对话卡片（复用 `conversation.content` 工厂）；
   - 发送后平滑切入该会话视图；点击外部或按 `Esc`（接入全局统一 LIFO Escape 栈，避开输入法组合与下拉菜单）收起并保留草稿。
5. **快捷键自定义与双向恢复默认**
   - 接入 DSH 原生 `ctx.shortcuts` 体系，自动拦截系统保留固定键（红字拒绝）；录制器仅在聚焦态捕获按键，失焦自动取消并放行 `Tab` 导航；
   - 命中可编辑快捷键时弹窗提示冲突命令名称，确认覆写后记录最早原绑定；一键「恢复默认」同步还原桌面快捷键与被顶替的原命令绑定。
6. **壁纸工作室（4 大交互式光影预设、轮播、明暗双壁纸、多图库、5 种显示模式）、数据安全与无障碍**
   - 内置 4 套 WebGL / Canvas 2D 混合渲染的交互式大气背景预设（**`caustics` 液态焦散（默认首选）**、`glow` 液态丝绸、`dotgrid` 动态矩阵、`horizon` 远山视差）与 **3 张精选预置壁纸**（`liang-FiatCar.jpeg`、`whale-chan.jpg`、`liang-wufeng.jpg`），支持轮播播放、明暗主题独立配对、多壁纸图库管理（最多 8 张）与主色调自动提取；删除图库壁纸时原子修补明暗双配对引用，防止失效引用残留；
   - 支持上传本机图片（PNG / JPEG / WebP / GIF / AVIF，单文件上限 **25 MiB**，Host 端流式读取、二进制魔数校验、原子写入与失败回滚/孤儿清理，默认持久化至 `$DSH_HOME/data/dsh-my-desktop` 并兼容旧 `runtime/` 自动迁移），完整提供 **填充 / 适应 / 拉伸 / 平铺 / 居中** 5 种显示模式、边缘底色、压暗遮罩（`0–60%`）与背景模糊（`0–16px`）；
   - 持久化安全保障：损坏或未知高版本 `layoutJson` 进入只读恢复态（不静默覆写用户数据），并提供乐观并发冲突保护；
   - 支持 iOS/iPadOS 18 风格图标外观（标准 / 深色 / 着色自定义色相）、3 档液态玻璃质感（通透 / 均衡 / 高对比度）与完整系统级无障碍适配（`prefers-reduced-transparency: reduce` 高可读实底回退、`prefers-reduced-motion: reduce` 全量动画降级、焦点陷阱 `tabIndex < 0` 过滤、列表语义包裹及设置项 `radiogroup`/`tablist` roving 键盘导航）。

---

## 安装与卸载

### 1. 快速安装（终端用户）

- **通过 npm 安装（推荐）**：
  ```sh
  dsh plugin --profile web add dsh-my-desktop
  ```
  *（若在 DeepSeek Harness 源码仓库中运行，请使用 `pnpm dsh plugin --profile web add dsh-my-desktop`。）*

- **通过 GitHub 安装**：
  ```sh
  dsh plugin --profile web add github:Mrcza/dsh-my-desktop
  ```

- **通过界面安装**：打开 DeepSeek Harness Web / 桌面端的「插件管理」，搜索 `dsh-my-desktop` 或粘贴上述包名即可安装并启用。

启动 Web：

```sh
dsh web
```

### 2. 停用与卸载（100% 还原）

- **临时停用**：在 DSH「插件管理」中关闭 `dsh-my-desktop`，左侧栏立即恢复全部原生插件入口与「更多」按钮。
- **彻底卸载**：
  ```sh
  dsh plugin --profile web remove dsh-my-desktop
  ```

### 3. 本地开发与构建

```sh
cd <path-to-dsh-my-desktop>
pnpm install
pnpm run typecheck
pnpm run build
pnpm run check:dist
pnpm run test
```

当前质量门禁与脚本：
- **类型检查**：`pnpm run typecheck`（`tsc --noEmit`）
- **生产包构建与产物校验**：`pnpm run build`（开启 JS + 内联 CSS 压缩，清理 `dist/*.map`）+ `pnpm run check:dist`（逐字节核对 `dist/` 与源码同步、零 `.map`、零本机路径泄露），已挂入 `prepack` 门禁；内置默认壁纸 `assets/liang-FiatCar.jpeg` 已无损优化至约 276 KB
- **自动化单测**：`pnpm run test`（`node --test tests/*.test.mjs`），覆盖数据完整性、插件发现时序、Host 壁纸服务、第三方小组件协议、桌面交互/无障碍、i18n 一致性与发布门禁

DSH 嵌套远程服务（如 `remote.pluginManager`）必须通过子 fiber `ctx.inject(['remote', 'remote.pluginManager'], ...)` 访问，不能从组件 fiber 直接读取 `ctx.get('remote')?.pluginManager`。

开发时可使用监听编译或带 Sourcemap 的开发构建：

```sh
pnpm run build:dev
pnpm run build:watch
```

在本地 DeepSeek Harness 工作区以 `link:` 方式调试本仓库：

```sh
pnpm dsh plugin --profile web add link:<path-to-dsh-my-desktop>
```

---

## 快捷键说明

「返回桌面 / 切换工作区」（命令 ID：`my-desktop.open`）在不同平台下的无冲突默认绑定：

| 运行环境 | 默认快捷键 | 说明 |
|---|---|---|
| macOS 桌面端（`desktop:macos`） | `Cmd + Shift + H` | 在应用桌面与当前对话工作区之间切换 |
| Windows 桌面端（`desktop:windows`） | `Ctrl + Shift + H` | 在应用桌面与当前对话工作区之间切换 |
| Linux 桌面端（`desktop:linux`） | `Alt + Shift + H` | 避开 DSH Linux 保留的 `Ctrl + H` 组合 |
| macOS 浏览器（`web:macos`） | `Cmd + Alt + H` | 避开浏览器原生历史记录快捷键 |
| Windows 浏览器（`web:windows`） | `Ctrl + Alt + H` | 避开浏览器原生历史记录快捷键 |

可在 **设置 → 应用桌面（Settings → MyDesktop）** 或桌面右上角设置抽屉中自由录制新快捷键或一键双向恢复默认。

---

## 壁纸模式与持久化

本机壁纸经由 Host 端 `/api/my-desktop/wallpaper` 接口提供服务：
- `GET` / `HEAD`：读取壁纸或图库列表（`?list=1`），支持 `ETag` 与不可变缓存；
- `POST`：流式上传本机壁纸（`requestBody: 'streaming'`，严格 25 MiB 限流、二进制魔数校验、原子写入与失败回滚/孤儿清理）；
- `POST /api/my-desktop/wallpaper?action=delete`（可选 `&id=<wallpaperId>`）：删除指定或全部本机壁纸（严格遵循 DSH Fetch 方法白名单，替代旧 `DELETE` 方法）。

壁纸文件与元数据默认持久化至包外目录 **`$DSH_HOME/data/dsh-my-desktop`**（未设置 `DSH_HOME` 时回退至 `~/.dsh/data/dsh-my-desktop`，不占用 `localStorage` 与 `cordis.yml`），覆盖升级或重装插件包时保留数据：

- **旧版 `runtime/` 自动迁移策略**：自动一次性复制迁移仅适用于本地 `link:` 源码安装且旧插件目录存在 `<plugin>/runtime/` 的场景，完成后会在目标目录写入 `.legacy-migration-v1` 标记（后续清空壁纸不会复活旧文件）；
- **tarball / 打包升级说明**：`package.json` 的 `files` 不包含 `runtime/`，通过 tarball 安装或升级的实例始终直接读写 `$DSH_HOME/data/dsh-my-desktop`。若旧壁纸位于其他目录，可手动将 `wallpaper.*`、`wallpaper.meta.json`、`wallpapers.json` 及 `wp-*.*` 复制到 `$DSH_HOME/data/dsh-my-desktop/` 后重启 DSH：

| 显示模式 | 英文标识 | 行为说明 |
|---|---|---|
| 填充 | `fill` | 等比缩放铺满全屏（`cover`），居中裁切多余边缘（默认） |
| 适应 | `fit` | 等比完整显示整张图片（`contain`），四周以自定义边缘底色填充 |
| 拉伸 | `stretch` | 宽高分别拉伸至 `100% × 100%` 填满桌面 |
| 平铺 | `tile` | 按原图尺寸从左上角重复平铺（`repeat`） |
| 居中 | `center` | 按原图尺寸居中显示，四周以边缘底色填充 |

若壁纸文件在磁盘上被手工删除，前端在收到 `404` 后会静默回退到当前主题的预设背景，并在设置页提示重新上传。

---

## 第三方插件接入小组件（零耦合 SDK 示例）

> 完整协议规范（含声明式设置项 Schema、Apple iPadOS 18 视觉与安全区规范、必要/可选清单与宿主升级清单）见 [`docs/WIDGET_PROTOCOL.md`](docs/WIDGET_PROTOCOL.md)。

任何第三方 DSH 插件无需在 `package.json` 中依赖 `dsh-my-desktop` 即可暴露桌面小组件。未安装 MyDesktop 时完全静默无报错；安装后自动出现在桌面右上角「`+` 添加小组件」画廊中。若该插件后续被卸载，桌面上已放置的小组件实例将显示失效占位卡，用户可在卡片或设置中一键清理。

```tsx
// 在任意第三方插件的客户端入口（client.tsx / client.js）中注册：
import React from 'react'

interface MyDesktopWidgetOwnerProps {
  size: '1x2' | '2x1' | '2x2' | '3x2' | '4x2' | '4x3'
  cols: number
  rows: number
  colorScheme: 'light' | 'dark'
  openApp: () => void
  isPreview?: boolean
}

function MyMetricsWidget({ size, cols, rows, openApp }: MyDesktopWidgetOwnerProps) {
  const isStrip = rows <= 1
  const isNarrow = cols <= 1
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: isStrip ? '10px 42px 10px 14px' : 'var(--lp-widget-padding, 16px)',
        display: 'flex',
        flexDirection: isStrip ? 'row' : 'column',
        alignItems: isStrip ? 'center' : 'stretch',
        justifyContent: 'space-between',
        gap: 8,
        color: 'var(--lp-ink-primary)',
      }}
    >
      <div style={{ fontWeight: 600, fontSize: 13 }}>
        {isNarrow ? 'Metrics' : `My Metrics (${size})`}
      </div>
      <button
        type="button"
        data-no-drag="true"
        onClick={openApp}
        style={{
          alignSelf: isStrip ? 'center' : 'flex-start',
          padding: '4px 10px',
          borderRadius: 'var(--lp-radius-pill, 999px)',
          border: '1px solid var(--lp-glass-border)',
          background: 'var(--lp-glass-bg-subtle)',
          color: 'var(--lp-ink-primary)',
          font: 'inherit',
          cursor: 'pointer',
        }}
      >
        Open Plugin
      </button>
    </div>
  )
}

export function registerMyMyDesktopWidget(ctx: any) {
  // 1. 注入 my-desktop.widget 插槽（若未安装 MyDesktop，ctx.slots.inject 会安全等待；
  //    MyDesktop 会在 myDesktopWidgets 服务进入 ACTIVE 态后再声明该子槽，确保无论加载先后
  //    或热重载，回调内的 ctx.get('myDesktopWidgets') 均可用；亦可独立使用 ctx.inject(['myDesktopWidgets'], ...)）
  return ctx.slots.inject('my-desktop.widget', () => {
    // 2. 可选：通过 ctx.get('myDesktopWidgets') 注册富元数据与支持的尺寸列表
    //    （注意：`my-desktop:` 前缀为内置小组件保留，第三方请使用 `<your-plugin>:<widget>`；
    //    不调用也可降级发现，自动使用 slot label 与默认 sizes: ['2x2']）
    const disposeMeta = ctx.get('myDesktopWidgets')?.registerMeta({
      id: 'my-plugin:metrics',
      pluginName: '@scope/my-plugin',
      panelId: 'my-plugin',
      title: () => 'My Metrics',
      description: () => 'Live status summary for My Plugin',
      sizes: ['2x1', '2x2', '4x2'],
      defaultSize: '2x2',
    })

    // 3. 注册实际渲染组件（id 必须与 registerMeta.id 一致）
    const disposeSlot = ctx.slots.register(
      {
        name: 'my-desktop.widget',
        id: 'my-plugin:metrics',
        label: () => 'My Metrics',
      },
      MyMetricsWidget,
    )

    // 4. 返回组合清理函数，保证热重载或卸载零泄漏
    return () => {
      disposeSlot()
      disposeMeta?.()
    }
  })
}
```

---

## 许可与内置资源说明（License & Bundled Assets）

- **代码许可**：本项目源码采用 **MIT License**，详见根目录 [`LICENSE`](LICENSE)。
- **内置资源**：
  - `icon.svg`：项目原创 SVG 插件图标，随项目以 MIT License 分发。
  - `assets/liang-FiatCar.jpeg`：内置默认桌面背景图（1920×1080 优化版本，约 276 KB）。
  - `assets/whale-chan.jpg`、`assets/liang-wufeng.jpg`：新增精选内置桌面壁纸，随本插件包本地分发；如需替换为自有壁纸，可直接在「桌面设置 → 壁纸」上传本地图片或切换交互式预设。

---

<a id="english-overview"></a>
## English Overview

`dsh-my-desktop` turns DeepSeek Harness (`^0.3.0-rc.4 || ^0.4.0-alpha.1`, `dsh.manifestVersion: 1`) plugin navigation into an **iPadOS-style multi-page desktop launcher** without modifying any DSH host source files. Disabling or removing the plugin restores the native sidebar immediately.

### Highlights
- **Non-destructive Sidebar Simplification:** Keeps branding/collapse, New Chat, Workspaces/Sessions, and Settings intact while leaving only **MyDesktop** in the plugin rail (expanded, 56px icon rail, and drawer modes).
- **Big Screen Mode (Free / Split-Zone) & Classic Multi-Page Grid:** Defaults to **Big Screen · Free** with a 3-card visual selector (**Big Screen · Free** → **Big Screen · Split** → **Classic Grid**). Big Screen scales proportionally across 4:3, 16:10, 16:9 FHD/QHD/4K, and ultrawide displays using lossless `adaptive` coordinate overlays; Split-Zone adds an optically centered luminous divider, independent per-zone wheel/trackpad/touch/keyboard pagination (`160ms` inertia isolation), reversible zone order (`widgets-left` / `widgets-right`), empty-zone CTA cards, and automatic narrow-window tab switcher fallback; Classic keeps fixed `5×3` spacious / `6×4` standard / `8×5` compact densities. Includes `ctx.modules.subscribeModules` + `modulesSettled` discovery gating, pointer-capture-guarded drag with live reflow preview, 350ms hover folder merge, frosted folder modal (inline rename, drag-out handoff, single-icon auto-dissolve), 48px edge-drag page flips, and per-icon customization.
- **Open Widget Ecosystem (Protocol v2):** Zero-coupling `my-desktop.widget` child slot + optional `ctx.get('myDesktopWidgets')` service supporting 6 grid sizes (`1x2`, `2x1`, `2x2`, `3x2`, `4x2`, `4x3`), `renderSlot`-powered gallery previews (`only` + `isPreview`), dual crash isolation with full React element retry & entry-scoped error tracking, missing-widget placeholders with one-click cleanup (`pruneMissingWidgets`), and **5 built-in widgets** (`my-desktop:clock`, `my-desktop:recent-sessions`, `my-desktop:workspace-pulse`, `my-desktop:pending-approvals`, and `my-desktop:deepseek-balance` backed by read-only Host proxy `/api/my-desktop/deepseek-balance`).
- **Bottom iOS Spotlight Chat Pill & Unified Accessibility:** Translucent 44px pill morphing smoothly into DSH's native `conversation.content` embedded hero composer with unsent draft preservation (and a New Chat fallback when Spotlight is disabled), unified LIFO Escape stack, focus-trapped dialogs (`tabIndex < 0` filtered), and roving keyboard navigation on settings `radiogroup`/`tablist` controls.
- **Custom Shortcuts with Bidirectional Restore:** Registers `my-desktop.open`, focus-scoped recording with blur cancellation and Tab passthrough, fixed-key blocking, conflict confirmation, and one-click bidirectional restore.
- **Local Wallpaper Studio & Data Integrity:** 4 hybrid WebGL/Canvas 2D interactive presets (**`caustics` Liquid Caustics (first & default)**, `glow`, `dotgrid`, `horizon`), slideshow mode, 3 curated bundled wallpapers (`liang-FiatCar.jpeg`, `whale-chan.jpg`, `liang-wufeng.jpg`), Host `/api/my-desktop/wallpaper` API with streaming upload (`requestBody: 'streaming'`, 25 MiB cap, binary magic-byte validation, atomic writes with rollback & orphan cleanup), deletion via `POST ?action=delete`, default storage under `$DSH_HOME/data/dsh-my-desktop` (with legacy `runtime/` auto-migration), atomic light/dark wallpaper-pair cleanup on delete, 5 display modes (`fill`, `fit`, `stretch`, `tile`, `center`), and read-only recovery for corrupted or future-version `layoutJson`.

### Quick Install
```sh
# From npm (recommended)
dsh plugin --profile web add dsh-my-desktop

# Or directly from GitHub
dsh plugin --profile web add github:Mrcza/dsh-my-desktop
```

Uninstall cleanly:
```sh
dsh plugin --profile web remove dsh-my-desktop
```

### Local Development
```sh
cd <path-to-dsh-my-desktop>
pnpm install
pnpm run typecheck && pnpm run build && pnpm run check:dist && pnpm run test
```

See [`docs/WIDGET_PROTOCOL.md`](docs/WIDGET_PROTOCOL.md) for the full third-party widget protocol specification.
