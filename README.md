# dsh-my-desktop（应用桌面 / MyDesktop）

> **独立 GitHub 仓库**：[Mrcza/dsh-my-desktop](https://github.com/Mrcza/dsh-my-desktop)。插件包名保留 `@local/dsh-my-desktop`，以兼容现有 DSH profile 配置、桌面布局与第三方小组件协议。

> **中文简介** · [English Version Below](#english-overview)

将 DeepSeek Harness（DSH `^0.3.0-rc.1`）的插件导航升级为 **iPadOS 风格的多页应用桌面**。本插件以纯第三方插件形态运行，**零修改 DSH 宿主源码**，停用或卸载后 100% 恢复原生侧栏与状态。

---

## 核心特性

1. **非破坏式极简左侧栏**
   - 保留 DSH 官方品牌/折叠、新建会话、工作区/会话列表与底部设置；
   - 插件导航区仅保留排在最顶部的**「桌面 / MyDesktop」**入口，自动隐藏其余插件行与「更多」菜单（展开态、56px 窄图标栏与抽屉模式全适配）；
   - 停用或卸载插件后，移除注入样式表，原侧栏瞬间 100% 复原。
2. **iPadOS 风格多页桌面与文件夹**
   - 自动发现并合并所有已启用插件：**A 类**（独立侧栏页面插件）、**B 类**（含配置或前端界面的插件）默认上桌面，**C 类**（纯后台能力插件）可在「管理桌面」按需放出；
   - 统一连续曲率 Squircle 图标（支持原插件彩色 `icon.svg`、10 套高质感渐变色板与右键「自定义外观」改名/换色）；
   - 响应式网格（`>=1040px` 5×4、`760–1039px` 4×4、`<760px` 3×4），窄屏采用无损投影，绝不破坏宽屏 5 列规范坐标；
   - 原生 Pointer Events 直接拖拽：实时让位重排预览、悬停目标中心 350ms 合并文件夹、毛玻璃文件夹弹层（原地改名、内部排序、拖出 300ms 无缝接回桌面、仅剩 1 个图标自动解散）、左右 48px 边缘悬停 400ms 跨页拖拽。
3. **开放式小组件（Widget）协议 v2**
   - 对外暴露零耦合的 `my-desktop.widget` 子插槽与可选 `ctx.get('myDesktopWidgets')` 服务，支持 **6 种标准尺寸**（`1×2`、`2×1`、`2×2`、`3×2`、`4×2`、`4×3`）、声明式设置项与小组件画廊实时微缩预览；
   - 每个小组件实例享有双重崩溃隔离（React ErrorBoundary + DSH 槽位 `onEntryError` 兜底），统一复用 `ContextMenu` 实现视口自适应菜单、尺寸切换与全键盘排序（向前/向后移动、移至上一页/下一页）；
   - 内置 **4 个示范小组件**（覆盖全部 6 种尺寸）：
     - **时钟与日期（`my-desktop:clock`）**：`1×2` / `2×1` / `2×2`（离开桌面或页面隐藏时自动暂停定时器）
     - **最近会话（`my-desktop:recent-sessions`）**：`2×1` / `2×2` / `3×2` / `4×2`（点击直达续聊）
     - **工作区脉搏（`my-desktop:workspace-pulse`）**：`2×1` / `2×2` / `3×2` / `4×2` / `4×3`（实时工作区指标、运行态统计与快捷启动）
     - **待处理审批（`my-desktop:pending-approvals`）**：`2×1` / `2×2` / `4×2`（实时汇总待处理任务/审批动态）
4. **底部悬浮 Dock 与 iOS 胶囊对话入口（Spotlight Pill）**
   - 底部玻璃 Dock 整合页码指示器（支持 `ArrowLeft`/`ArrowRight`/`Home`/`End` 键盘焦点同步）与 Spotlight 对话胶囊，可在设置中自由切换显隐；
   - 折叠态为 44px 毛玻璃圆角胶囊，含快捷键提示与未发草稿红点/预览；单击丝滑展开为完整的 DSH 原生对话卡片（复用 `conversation.content` 工厂）；
   - 发送后平滑切入该会话视图；点击外部或按 `Esc`（避开输入法组合与下拉菜单）收起并保留草稿。
5. **快捷键自定义与双向恢复默认**
   - 接入 DSH 原生 `ctx.shortcuts` 体系，自动拦截系统保留固定键（红字拒绝）；
   - 命中可编辑快捷键时弹窗提示冲突命令名称，确认覆写后记录最早原绑定；一键「恢复默认」同步还原桌面快捷键与被顶替的原命令绑定。
6. **壁纸工作室（明暗双壁纸、多图库、5 种显示模式）与图标风格**
   - 内置精选预置壁纸与多套极简/光晕/网格预设，支持明暗主题独立配对、多壁纸图库管理（最多 8 张）与主色调自动提取；
   - 支持上传本机图片（PNG / JPEG / WebP / GIF / AVIF，单文件上限 **25 MiB**，Host 端执行二进制魔数校验与原子写入至 `runtime/`），完整提供 **填充 / 适应 / 拉伸 / 平铺 / 居中** 5 种显示模式、边缘底色、压暗遮罩（`0–60%`）与背景模糊（`0–16px`）；
   - 支持 iOS/iPadOS 18 风格图标外观（标准 / 深色 / 着色自定义色相）、3 档液态玻璃质感（通透 / 均衡 / 高对比度）与完整系统级无障碍适配（`prefers-reduced-transparency: reduce` 高可读实底回退、`prefers-reduced-motion: reduce` 全量 Portal/抖动/小组件动画降级）。

---

## 安装、开发与卸载

### 1. 构建与测试（从源码安装前执行）

```sh
cd /Users/brucemba/deepseekHarness/dsh-my-desktop
pnpm install
pnpm run typecheck
pnpm run build
pnpm run test
```

当前发布级验证基线（**Phase 5B 终验，2026-12-20**）：
- **类型检查**：`pnpm run typecheck` — **0 errors**
- **生产包瘦身**：开启 JS + 内联 CSS 压缩，移除发布包内 `dist/*.map`（开发调试可用 `pnpm run build:dev`），内置壁纸 `assets/liang-FiatCar.jpeg` 视觉无损优化至 **276.2 KB**（-62.6%）；核心发布产物总体积由 **3.29 MB 缩减至 785.9 KB（-76.7%）**：
  - `dist/host.js`：41.0 KB → **19.6 KB**（-52.3%）
  - `dist/client.js`：919.4 KB → **490.1 KB**（-46.7%）
  - `dist/*.map`：1,672.0 KB → **0 KB**（生产包移除）
- **自动化单测**：**25 个测试文件 / 216 项用例全覆盖**（含 Phase 5B 新增的 `useFocusTrap`、`shortcut-controller`、`sidebar-style`、Dock 与偏好迁移及菜单构建器测试）。
- **浏览器 E2E 脚本**：`docs/handoff/run-browser-e2e.mjs` 已同步便携路径解析、`ContextMenu` 统一选择器与 Phase 5B 键盘/无障碍检查项；历史实测基线 92/92 检查通过、0 unexpected console error / 0 page error / 0 failed request，详见 [`docs/handoff/VERIFICATION_REPORT.md`](docs/handoff/VERIFICATION_REPORT.md)。

DSH 嵌套远程服务（如 `remote.pluginManager`）必须通过子 fiber `ctx.inject(['remote', 'remote.pluginManager'], ...)` 访问，不能从组件 fiber 直接读取 `ctx.get('remote')?.pluginManager`。

开发时可使用监听编译或带 Sourcemap 的开发构建：

```sh
pnpm run build:dev
pnpm run build:watch
```

### 2. 安装到本地 DSH Profile（以 `web` 为例）

在 DeepSeek Harness 仓库目录下运行：

```sh
pnpm dsh plugin --profile web add link:/Users/brucechen/dsh-my-desktop
```

或使用本地路径安装：

```sh
pnpm dsh plugin --profile web add /Users/brucechen/dsh-my-desktop
```

启动 Web：

```sh
pnpm dsh web
```

### 3. 停用与卸载（100% 还原）

- **临时停用**：在 DSH「插件管理」中关闭 `@local/dsh-my-desktop`，左侧栏立即恢复全部原生插件入口与「更多」按钮。
- **彻底卸载**：
  ```sh
  pnpm dsh plugin --profile web remove @local/dsh-my-desktop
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

本机壁纸经由 Host 端 `/api/my-desktop/wallpaper`（`GET` / `HEAD` / `POST` / `DELETE`）持久化至插件目录下的 `runtime/`（已加入 `.gitignore`，不占用 `localStorage` 与 `cordis.yml`）：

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

任何第三方 DSH 插件无需在 `package.json` 中依赖 `@local/dsh-my-desktop` 即可暴露桌面小组件。未安装 MyDesktop 时完全静默无报错；安装后自动出现在桌面右上角「`+` 添加小组件」画廊中。

```tsx
// 在任意第三方插件的客户端入口（client.tsx / client.js）中注册：
import React from 'react'

interface MyDesktopWidgetOwnerProps {
  size: '1x2' | '2x1' | '2x2' | '3x2' | '4x2' | '4x3'
  cols: number
  rows: number
  colorScheme: 'light' | 'dark'
  openApp: () => void
}

function MyMetricsWidget({ size, colorScheme, openApp }: MyDesktopWidgetOwnerProps) {
  const isCompact = size === '2x1' || size === '1x2'
  return (
    <div
      style={{
        height: '100%',
        padding: isCompact ? 12 : 16,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        color: colorScheme === 'dark' ? '#f5f7fb' : '#161b26',
      }}
    >
      <div style={{ fontWeight: 600, fontSize: 13 }}>My Metrics ({size})</div>
      <button type="button" onClick={openApp} style={{ alignSelf: 'flex-start' }}>
        Open Plugin
      </button>
    </div>
  )
}

export function registerMyMyDesktopWidget(ctx: any) {
  // 1. 注入 my-desktop.widget 插槽（若未安装 MyDesktop，ctx.slots.inject 会安全等待）
  return ctx.slots.inject('my-desktop.widget', () => {
    // 2. 可选：通过 ctx.get('myDesktopWidgets') 注册富元数据与支持的尺寸列表
    //    （不调用也可降级发现，自动使用 slot label 与默认 sizes: ['2x2']）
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

<a id="english-overview"></a>
## English Overview

`@local/dsh-my-desktop` turns DeepSeek Harness (`^0.3.0-rc.1`, `dsh.manifestVersion: 1`) plugin navigation into an **iPadOS-style multi-page desktop launcher** without modifying any DSH host source files. Disabling or removing the plugin restores the native sidebar immediately.

### Highlights
- **Non-destructive Sidebar Simplification:** Keeps branding/collapse, New Chat, Workspaces/Sessions, and Settings intact while leaving only **MyDesktop** in the plugin rail (expanded, 56px icon rail, and drawer modes).
- **Multi-Page 2D Grid, Drag & Folders:** Responsive 5/4/3-column grid (preserving canonical 5×4 coordinates), live pointer-event drag reflow preview, 350ms hover folder merge, frosted folder modal (inline rename, drag-out handoff, single-icon auto-dissolve), 48px edge-drag page flips, and per-icon title/10-palette customization.
- **Open Widget Ecosystem:** Zero-coupling `my-desktop.widget` child slot + optional `ctx.get('myDesktopWidgets')` service supporting 6 grid sizes (`1x2`, `2x1`, `2x2`, `3x2`, `4x2`, `4x3`), dual crash isolation (React ErrorBoundary + DSH slot `onEntryError` recovery), gallery drawer, and 3 built-in widgets (`my-desktop:clock`, `my-desktop:recent-sessions`, `my-desktop:workspace-pulse`).
- **Bottom iOS Spotlight Chat Pill:** Translucent 44px pill morphing smoothly into DSH's native `conversation.content` embedded hero composer with unsent draft preservation and seamless session handoff on send.
- **Custom Shortcuts with Bidirectional Restore:** Registers `my-desktop.open`, blocks fixed system keys, prompts before displacing editable commands, and restores both MyDesktop and every displaced command in one click.
- **Local Wallpaper & Presets:** Host `/api/my-desktop/wallpaper` API with binary magic-byte validation (PNG/JPEG/WebP/GIF/AVIF, max 25 MiB), atomic writes to `runtime/`, 5 Windows display modes (`fill`, `fit`, `stretch`, `tile`, `center`), edge fill color, scrim opacity, blur with bleed compensation, and 3 built-in presets (`minimal`, `glow`, `dotgrid`).

### Build, Test & Install
```sh
cd /Users/brucechen/dsh-my-desktop
pnpm install
pnpm run typecheck && pnpm run build && pnpm run test
```

Install into a local DSH profile (run in your DeepSeek Harness workspace):
```sh
pnpm dsh plugin --profile web add link:/Users/brucechen/dsh-my-desktop
```

Uninstall cleanly:
```sh
pnpm dsh plugin --profile web remove @local/dsh-my-desktop
```

### Engineering Handoff Documentation
Full architecture reference, ADRs, chronological worklog, verification ledger, and continuation guide live in [`docs/handoff/README.md`](docs/handoff/README.md).
