# MyDesktop 开放小组件与设置协议规范（Widget Protocol v2）

> **文档状态**：已落地规范（Implemented · Protocol v2）· 适用插件 `dsh-my-desktop`（DSH `^0.3.0-rc.4`）  
> **目标读者**：开发第三方 DSH 小组件的 Agent / 开发者，以及维护 `dsh-my-desktop` 小组件协议的贡献者。  
> **兼容性**：100% 向后兼容当前已实现的 v1 协议（`my-desktop.widget` 插槽 + `myDesktopWidgets` 服务）。

---

## 1. 工作原理与核心原则

`dsh-my-desktop` 不扫描其他插件的源码，也不要求第三方插件在 `package.json` 中依赖自己。自动发现通过 DeepSeek Harness（Cordis）的**插槽注入 + 可选服务注册**完成：

1. **零耦合**：第三方插件仅需调用 `ctx.slots.inject('my-desktop.widget', ...)`。
2. **无感降级**：用户未安装或停用 `MyDesktop` 时，`inject` 回调不会触发，零报错、零性能开销。
3. **启动顺序无关与热重载安全**：MyDesktop 会在 `myDesktopWidgets` 服务进入 Cordis `ACTIVE` 状态后才声明 `my-desktop.widget` 子槽，因此无论 `MyDesktop` 先启动、第三方插件先启动，还是 `MyDesktop` 发生热重载，在 `ctx.slots.inject('my-desktop.widget', ...)` 回调内调用 `ctx.get('myDesktopWidgets')?.registerMeta(...)` 都能稳定获取服务并完成注册/重注册（亦可独立通过 `ctx.inject(['myDesktopWidgets'], ...)` 注册元数据）。
4. **双重崩溃隔离与预览隔离**：每个桌面小组件实例运行在独立的 `WidgetErrorBoundary` + DSH `ctx.slots.onEntryError` 保护下，单个小组件报错不影响桌面其余内容；画廊预览通过 `PreviewErrorBoundary` 独立渲染（不复用可弃用的共享槽位条目），预览态抛错绝不会污染全局崩溃状态或导致桌面卡片异常；画廊抽屉本身亦有外层 `GalleryDrawerErrorBoundary` 兜底。
5. **单一配置真相**：小组件实例的设置值（`config`）统一持久化在 `MyDesktop` 的 `layoutJson`（`WidgetDesktopItem.config`）中，由 `MyDesktop` 负责校验、在画廊与卡片 `⋯` 菜单中渲染设置控件，并实时注入给组件。

---

## 2. 必要 vs 可选清单（速查表）

### 2.1 第三方插件接入小组件

| 项 | 级别 | 说明 |
|---|---|---|
| `ctx.slots.inject('my-desktop.widget', ...)` | **必要（MUST）** | 声明式等待 `MyDesktop` 插槽就绪；严禁在 `package.json` 硬依赖 `dsh-my-desktop` |
| `ctx.slots.register({ name: 'my-desktop.widget', id, label }, Component)` | **必要（MUST）** | 注册小组件渲染组件；`id` 推荐 `<plugin-short-name>:<widget-name>`（全局唯一）；**禁止使用保留前缀 `my-desktop:`**（由内置小组件独占） |
| 返回组合清理函数 `() => { disposeSlot(); disposeMeta?.() }` | **必要（MUST）** | 确保插件停用、热重载或卸载时零残留、零内存泄漏 |
| 响应 `size` / `cols` / `rows` 与 `colorScheme` | **必要（MUST）** | 适配声明的每一种尺寸，并同时支持浅色/深色主题与壁纸模式 |
| 尊重 `isPreview === true` | **必要（MUST）** | 在画廊预览态禁止高频轮询、重型副作用或写操作，确保秒开不报错 |
| 交互元素标记 `data-no-drag="true"` | **必要（MUST）** | 按钮、输入框等避免触发桌面拖拽；避开右上角 `44×44px` 的 `⋯` 菜单热区 |
| `ctx.get('myDesktopWidgets')?.registerMeta(...)` | **可选（OPTIONAL）** | 注册描述、多尺寸列表、默认尺寸、所属插件包名、`panelId` 与声明式设置项；MyDesktop 保证触发 `my-desktop.widget` 回调时 `myDesktopWidgets` 已处于 `ACTIVE` 态，也可改用 `ctx.inject(['myDesktopWidgets'], ...)` 独立注册；不调用时自动降级为 `sizes: ['2x2']` + slot `label` |
| `meta.settings` + `meta.defaultConfig` | **可选（OPTIONAL）** | 声明小组件专属设置项（最多 6 项）；声明后自动出现在「添加小组件」画廊与卡片 `⋯` 菜单中 |
| `meta.panelId` / `meta.pluginName` | **可选（OPTIONAL）** | 用于卡片菜单「打开所属插件」、`props.openApp()` 跳转以及画廊分组显示插件正式标题与图标 |
| 调用 `props.updateConfig(patch)` | **可选（OPTIONAL）** | 允许小组件内部交互直接修改并持久化自身 `config`（预览态下为 `undefined`） |

### 2.2 `MyDesktop` 宿主侧必须保证的能力

| 项 | 级别 | 说明 |
|---|---|---|
| 暴露 `my-desktop.widget`（`list`, `root`）与 `myDesktopWidgets` 服务 | **必要（MUST）** | 已在 `src/client/index.tsx` 实现 |
| 读取并渲染 `meta.settings`（画廊 + 卡片 `⋯` 菜单） | **必要（MUST）** | 替代当前写死 `CLOCK_WIDGET_ID` 的分支，统一驱动内置与第三方小组件设置 |
| 按 `meta.settings` 校验并补齐 `defaultConfig` | **必要（MUST）** | 防止损坏、过期或类型不匹配的持久化配置导致组件崩溃 |
| 传入 `isPreview` 与 `updateConfig` 给小组件 | **必要（MUST）** | 画廊传 `isPreview: true`（不传 `updateConfig`）；桌面传 `isPreview: false` |
| 画廊分组关联 `useDiscoveredApps` 标题与图标 | **可选（推荐）** | 优先展示插件本地化名称与图标，未命中时回退至去前缀包名 |

---

## 3. 协议契约（TypeScript 定义）

以下类型定义归属 `src/shared/types.ts`（纯类型，零 DOM/Node 依赖）。第三方插件无需 import 该文件，按结构对齐即可。

### 3.1 元数据与设置项 Schema（`MyDesktopWidgetMeta`）

```ts
export type WidgetSize = '1x2' | '2x1' | '2x2' | '3x2' | '4x2' | '4x3'
export type WidgetConfigValue = string | number | boolean
export type WidgetConfigMap = Readonly<Record<string, WidgetConfigValue>>
export type DynamicLabel = string | (() => string)

export interface WidgetSettingOption {
  readonly value: string
  readonly label: DynamicLabel
}

export type WidgetSettingField =
  | {
      readonly key: string
      readonly type: 'segmented' // 2–4 个短选项，渲染为 Apple 风格分段胶囊
      readonly label: DynamicLabel
      readonly defaultValue: string
      readonly options: readonly WidgetSettingOption[]
    }
  | {
      readonly key: string
      readonly type: 'select' // 5+ 选项或动态列表，渲染为下拉选择框
      readonly label: DynamicLabel
      readonly defaultValue: string
      readonly options: readonly WidgetSettingOption[] | (() => readonly WidgetSettingOption[])
    }
  | {
      readonly key: string
      readonly type: 'toggle' // 布尔开关
      readonly label: DynamicLabel
      readonly defaultValue: boolean
    }
  | {
      readonly key: string
      readonly type: 'number' // 有界数值
      readonly label: DynamicLabel
      readonly defaultValue: number
      readonly min?: number
      readonly max?: number
      readonly step?: number
      readonly unit?: string // 如 's'、'%'、'条'
    }
  | {
      readonly key: string
      readonly type: 'text' // 短单行文本
      readonly label: DynamicLabel
      readonly defaultValue: string
      readonly placeholder?: DynamicLabel
      readonly maxLength?: number
    }

export interface MyDesktopWidgetMeta {
  /** 必要：必须与 `my-desktop.widget` 插槽注册的 `id` 完全一致 */
  readonly id: string
  /** 必要：小组件标题（支持函数以响应语言切换） */
  readonly title: DynamicLabel
  /** 必要：支持的尺寸列表；为空或全非法时自动降级为 ['2x2'] */
  readonly sizes: readonly WidgetSize[]

  /** 可选：所属 npm 包名（用于画廊分组关联与打开插件详情） */
  readonly pluginName?: string
  /** 可选：所属 DSH 侧栏页面 ID（优先用于 `openApp()` 跳转） */
  readonly panelId?: string
  /** 可选：简短功能描述（1 句话） */
  readonly description?: DynamicLabel
  /** 可选：默认尺寸（默认取 `sizes[0]`） */
  readonly defaultSize?: WidgetSize
  /** 可选：声明式小组件设置项（上限 6 项，超出部分将被忽略） */
  readonly settings?: readonly WidgetSettingField[]
  /** 可选：默认配置；未指定时自动由 `settings[].defaultValue` 汇总生成 */
  readonly defaultConfig?: WidgetConfigMap
}
```

### 3.2 小组件接收的 Props（`MyDesktopWidgetOwnerProps`）

```ts
export interface MyDesktopWidgetOwnerProps {
  /** 当前选中的标准尺寸标记 */
  readonly size: WidgetSize
  /** 实际渲染列跨度（窄屏下可能小于 size 的理论列数） */
  readonly cols: number
  /** 实际渲染行跨度 */
  readonly rows: number
  /** 当前主题色彩模式 */
  readonly colorScheme: 'light' | 'dark'
  /** 跳转到所属插件页面或插件详情 */
  readonly openApp: () => void
  /** 是否处于「添加小组件」画廊实时预览中（预览态必须避免轮询与写操作） */
  readonly isPreview: boolean

  /** 桌面实例唯一 ID（预览态为 `preview:<widgetId>`） */
  readonly itemId?: string
  /** 已经过 schema 校验并合并默认值的实例配置 */
  readonly config?: WidgetConfigMap
  /** 桌面运行态下的配置增量更新回调（写 null/undefined 删除该键；预览态不提供） */
  readonly updateConfig?: (
    patch: Readonly<Record<string, WidgetConfigValue | null | undefined>>,
  ) => void
}
```

### 3.3 配置校验与安全规则（宿主强制执行）

- **字段上限**：单个小组件最多保留 **6 个**有效设置项；复杂配置应留在插件自身的设置页（通过 `openApp()` 进入）。
- **键名约束**：`key` 仅允许 `/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/`，重复 `key` 仅保留首个。
- **类型强校验**：
  - `segmented` / `select`：值必须是有效选项之一，否则回退 `defaultValue`（若动态 `options()` 为空则降级隐藏该项）。
  - `toggle`：必须为 `boolean`。
  - `number`：必须为有限数字，并自动按 `[min, max]` 钳制。
  - `text`：必须为 `string`，并按 `maxLength`（默认上限 `80`）截断。
- **防御第三方异常**：`label()`、`options()` 等动态函数必须在 `try/catch` 内求值，抛错时降级回退，绝不阻塞画廊或菜单打开。

---

## 4. 视觉与交互设计指引（Apple iPadOS 18 / visionOS 风格）

`MyDesktop` 采用 **Apple iPadOS 18 / visionOS 液态毛玻璃（Liquid Frosted Glass）** 视觉体系（Token 定义见 `src/client/styles/tokens.css`，卡片容器见 `src/client/styles/widgets.css`）。第三方小组件遵循以下规则即可自动与桌面融为一体。

### 4.1 必要规则（MUST）

1. **不要自绘外框**：外层 `.dsh-lp-widget-card` 已提供连续曲率 Squircle 圆角（`24px` / `corner-shape: squircle` `44px`）、毛玻璃背景、1px 顶部高光内描边和双层投影。小组件根节点应占满容器（`width: 100%; height: 100%; box-sizing: border-box; overflow: hidden;`），**禁止**再套不透明纯色大底板、外边框或外阴影。
2. **使用继承的 CSS 变量**：不要写死 `#000` / `#fff` 文字色。直接使用从卡片继承的语义 Token，即可自动适配浅色、深色、自定义壁纸以及 `crystal` / `balanced` / `high-contrast` 三档玻璃材质：
   - 文字层级：`var(--lp-ink-primary)`（主数据/标题）、`var(--lp-ink-secondary)`（副标题）、`var(--lp-ink-muted)`（说明/时间戳，已保证对比度 >= 4.5:1）
   - 内部区块底面：`var(--lp-glass-bg-subtle)`、悬停态 `var(--lp-glass-bg-hover)`、细分割线 `var(--lp-glass-border)`
   - 语义强调色：`var(--lp-accent)`、`var(--lp-live)`（运行中绿点）、`var(--lp-warn)`（警告/待处理）、`var(--lp-danger)`、`var(--lp-success)`
   - 字体与数字：继承 `var(--lp-font)`；所有实时数值、时间、百分比**必须**开启 `font-variant-numeric: tabular-nums` 防止跳动。
3. **避开右上角 `⋯` 安全区**：卡片右上角固定悬浮 `44×44px`（视觉圆形 `24×24px`，位于 `top: 10px; right: 10px`）的 `⋯` 菜单按钮。
   - **不要**在右上角 `44×44px` 内放置核心点击按钮。
   - 头部右侧内容（如时间、计数胶囊）应在卡片 hover / 触屏时预留至少 `28px–42px` 右侧空间，或直接放在左侧/底部。
4. **拖拽与点击互不冲突**：
   - 可点击元素使用原生 `<button>` / `<a>` 或显式添加 `data-no-drag="true"`。
   - 尽量设计为**一瞥即得（Glanceable）的无滚动布局**；确需内部滚动的区域必须添加 `data-lp-widget-scroll="true"`。
5. **内边距与同心圆角**：
   - 标准内边距：`padding: var(--lp-widget-padding, 16px)`（紧凑条 `2x1` / `1x2` 可缩至 `10px 14px`）。
   - 内部子卡片圆角：`border-radius: var(--lp-widget-inner-radius, 12px)`（与外框 `24px` 保持同心几何）。
   - 胶囊标签/按钮：`border-radius: var(--lp-radius-pill, 999px)`。

### 4.2 标准尺寸与布局建议

下表对应 `WIDGET_PREVIEW_NATURAL_DIMENSIONS`（`src/client/widgets/widget-helpers.ts`）的基准比例：

| 尺寸 | 网格跨度 | 画廊自然基准（px） | 适用内容形态 |
|---|---|---|---|
| `1x2` | 1 列 × 2 行 | `114 × 218` | 竖向极简指标（如单数值 + 图标、竖排时钟） |
| `2x1` | 2 列 × 1 行 | `244 × 102` | 横向紧凑条（左主指标 / 右状态或快捷入口，最多 1–2 行） |
| `2x2` | 2 列 × 2 行 | `218 × 218` | 经典方卡（默认兜底尺寸：标题栏 + 1 个核心数字/图表 或 2–3 条列表） |
| `3x2` | 3 列 × 2 行 | `356 × 218` | 中宽卡片（2–3 个 KPI 块 + 简短列表或状态胶囊） |
| `4x2` | 4 列 × 2 行 | `500 × 218` | 宽幅看板（双列列表、多指标横排或趋势条） |
| `4x3` | 4 列 × 3 行 | `500 × 352` | 大型仪表盘（顶部 KPI 行 + 中部快捷标签 + 底部双列动态） |

> **注意窄屏适配**：在窄视口（3/4 列）下，桌面会对宽小组件做无损宽度裁剪（`cols` 可能小于 `size` 的原始列数）。布局判断应优先参考 `cols` 和 `rows`，而不是只看 `size` 字符串。

### 4.3 推荐与禁止（可选最佳实践）

- **推荐**：顶部使用「8px 语义色点 + 12.5px 粗体标题」的统一轻头部；空状态提供清晰图标 + 1 句说明 + 1 个胶囊按钮；离开桌面或 `document.hidden === true` 时暂停定时器。
- **禁止**：塑料感强斜向高光、大面积高饱和不透明背景遮盖毛玻璃、在卡片内嵌套复杂多步骤表单、在预览态弹出浏览器原生 `alert`/`confirm`。

---

## 5. 第三方插件完整接入示例（Agent 可直接复用）

```tsx
import React, { useEffect, useState } from 'react'

interface MyDesktopWidgetProps {
  size: '1x2' | '2x1' | '2x2' | '3x2' | '4x2' | '4x3'
  cols: number
  rows: number
  colorScheme: 'light' | 'dark'
  openApp: () => void
  isPreview: boolean
  config?: Readonly<Record<string, string | number | boolean>>
  updateConfig?: (patch: Readonly<Record<string, string | number | boolean | null | undefined>>) => void
}

function DiskSummaryWidget({
  cols,
  rows,
  openApp,
  isPreview,
  config,
}: MyDesktopWidgetProps) {
  const showFreeSpace = config?.showFreeSpace !== false
  const unit = config?.unit === 'percent' ? 'percent' : 'gb'
  const isStrip = rows === 1
  const [usagePct, setUsagePct] = useState(68)

  useEffect(() => {
    // 必要：画廊预览态不启动轮询
    if (isPreview) return
    const timer = window.setInterval(() => {
      if (document.hidden) return
      // 拉取真实数据...
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [isPreview])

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
        fontVariantNumeric: 'tabular-nums',
        color: 'var(--lp-ink-primary)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 999,
            background: 'var(--lp-live)',
            flex: 'none',
          }}
        />
        <span style={{ fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          磁盘监测
        </span>
      </div>

      <div style={{ fontSize: isStrip ? 22 : 30, fontWeight: 650, letterSpacing: '-0.03em' }}>
        {unit === 'percent' ? `${usagePct}%` : '312 GB'}
      </div>

      {!isStrip && showFreeSpace && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontSize: 11.5, color: 'var(--lp-ink-muted)' }}>
            {cols >= 3 ? '剩余 188 GB · 健康' : '剩余 188 GB'}
          </span>
          <button
            type="button"
            data-no-drag="true"
            onClick={openApp}
            style={{
              padding: '4px 10px',
              borderRadius: 'var(--lp-radius-pill, 999px)',
              border: '1px solid var(--lp-glass-border)',
              background: 'var(--lp-glass-bg-subtle)',
              color: 'var(--lp-ink-primary)',
              font: 'inherit',
              fontSize: 11.5,
              cursor: 'pointer',
            }}
          >
            详情
          </button>
        </div>
      )}
    </div>
  )
}

export function registerDiskWidget(ctx: any): () => void {
  // 必要：注入 my-desktop.widget 插槽（零耦合，未装 MyDesktop 时静默等待）
  return ctx.slots.inject('my-desktop.widget', () => {
    // 可选：注册元数据与声明式设置项
    const disposeMeta = ctx.get('myDesktopWidgets')?.registerMeta({
      id: 'disk-monitor:summary',
      pluginName: '@local/dsh-disk-monitor',
      panelId: 'disk-monitor',
      title: () => '磁盘概览',
      description: () => '实时展示主磁盘空间与健康状态',
      sizes: ['2x1', '2x2', '3x2'],
      defaultSize: '2x2',
      settings: [
        {
          key: 'unit',
          type: 'segmented',
          label: () => '显示单位',
          defaultValue: 'percent',
          options: [
            { value: 'percent', label: () => '百分比' },
            { value: 'gb', label: () => '容量 (GB)' },
          ],
        },
        {
          key: 'showFreeSpace',
          type: 'toggle',
          label: () => '显示剩余空间',
          defaultValue: true,
        },
      ],
    })

    // 必要：注册渲染组件（id 必须与 registerMeta.id 一致）
    const disposeSlot = ctx.slots.register(
      {
        name: 'my-desktop.widget',
        id: 'disk-monitor:summary',
        label: () => '磁盘概览',
      },
      DiskSummaryWidget,
    )

    // 必要：返回组合清理函数
    return () => {
      disposeSlot()
      disposeMeta?.()
    }
  })
}
```

---

## 6. `dsh-my-desktop` 宿主实现总览（已落地）

上述 Protocol v2 契约已在当前代码库中完整落地，并保持 100% 向后兼容 v1：

1. **`src/shared/types.ts`**：已定义 `WidgetConfigValue`、`WidgetSettingOption`、`WidgetSettingField`、`ResolvedWidgetSettingField` 及扩展后的 `MyDesktopWidgetMeta` / `ResolvedMyDesktopWidget` / `MyDesktopWidgetOwnerProps`。
2. **`src/client/widgets/widget-registry.ts`**：已实现 `sanitizeWidgetSettings`、`resolveWidgetConfig`、`scheduleWhenServiceActive()`（待 `myDesktopWidgets` 进入 Cordis `ACTIVE` 后声明子槽）、`my-desktop:` 命名空间保护与同名 id 注册栈，并忽略 `preview:*` 崩溃上报。
3. **`src/client/widgets/ClockWidget.tsx`**：已将内置时钟的 `clockStyle` 迁移为声明式 `settings` 官方参照实现。
4. **`src/client/widgets/WidgetGalleryDrawer.tsx`**：通用渲染 `widget.settings`（`segmented` / `select` / `toggle` / `number` / `text`）与 `radiogroup` roving 键盘导航；预览通过独立 `PreviewErrorBoundary` 渲染（不共享可弃用 `renderSlot`），外层带 `GalleryDrawerErrorBoundary` 兜底。
5. **`src/client/widgets/WidgetCard.tsx` & `WidgetErrorBoundary.tsx`**：在统一 `ContextMenu` 中渲染 `meta.settings`（支持 `Tab` / `Arrow` 键盘可达），注入校验后的 `config` / `isPreview: false` / `updateConfig`，并对 `rows <= 1`（`2x1`）提供单行紧凑崩溃兜底卡。
6. **回归测试**：覆盖于 `tests/widget-registry.test.mjs`、`tests/phase4-third-party-widgets.test.mjs` 与 `tests/phase4b-spotlight-widgets.test.mjs`。
