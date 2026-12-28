# MyDesktop 系统自带小组件布局与渲染问题整改报告

- **项目路径**：`/Users/brucemba/deepseekHarness/dsh-my-desktop`
- **检查范围**：全部 5 个内置小组件（`my-desktop:clock`、`my-desktop:deepseek-balance`、`my-desktop:workspace-pulse`、`my-desktop:recent-sessions`、`my-desktop:pending-approvals`）、公共卡片容器与异常兜底（`WidgetCard`、`WidgetErrorBoundary`）、桌面网格几何及画廊预览尺寸基准
- **覆盖维度**：全量支持的网格尺寸（`1x2` / `2x1` / `2x2` / `3x2` / `4x2` / `4x3`）、全量桌面密度与大屏模式（紧凑 3 列 / 8 列 / 7 列 / 6 列默认 / 5 列舒展 / 大图标模式 / BigScreen 1440×900~2560×1440）、全量运行状态（正常 / 密集长文本 / 空状态 / 加载中 / 错误 / 未配置 / Hover 悬停）、双语（`zh` / `en`）与浅色/深色主题
- **性质说明**：本报告仅记录核查确认的现状缺陷、根因、像素账本、源码定位与验收标准，不预设具体修复实现方案。

---

## 一、桌面网格实际渲染像素基准

根据 `src/client/styles/tokens.css`、`src/client/styles/desktop.css`（`.dsh-lp-grid-cell-widget`）与 `src/shared/adaptive-layout.ts`（`computeBigScreenMetrics`），每个小组件卡片的实际渲染宽高计算如下：

- 宽：$W(C) = C \cdot \text{cellWidth} + (C - 1) \cdot \text{colGap} - 2 \cdot \text{cellInsetX}$，其中 $\text{cellInsetX} = (\text{cellWidth} - \text{iconSize}) / 2$
- 高：$H(R) = R \cdot \text{cellHeight} + (R - 1) \cdot \text{rowGap} - \text{widgetPadTop} - \text{widgetPadBottom}$

| 桌面模式 | `1x2` | `2x1` | `2x2` | `3x2` | `4x2` | `4x3` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 紧凑 / 3 列（标准图标） | 58×184 | 176×70 | 176×184 | 294×184 | 412×184 | 412×298 |
| 8 列（标准图标） | 64×200 | 194×76 | 194×200 | 324×200 | 454×200 | 454×324 |
| 7 列（标准图标） | 64×204 | 198×78 | 198×204 | 332×204 | 466×204 | 466×330 |
| 6 列默认（标准图标） | 68×218 | 212×84 | 212×218 | 356×218 | 500×218 | 500×352 |
| 5 列舒展（标准图标） | 72×244 | 238×94 | 238×244 | 404×244 | 570×244 | 570×394 |
| BigScreen 1440×900 | 66×212 | 204×84 | 204×212 | 342×212 | 480×212 | 480×340 |
| BigScreen 1920×1080 | 70×227 | 218×89 | 218×227 | 366×227 | 514×227 | 514×365 |
| BigScreen 2560×1440 | 76×248 | 238×96 | 238×248 | 400×248 | 562×248 | 562×400 |
| 6 列大图标模式 | 80×212 | 230×86 | 230×212 | 380×212 | 530×212 | 530×338 |
| 8 列大图标模式 | 72×188 | 202×76 | 202×188 | 332×188 | 462×188 | 462×300 |
| 紧凑大图标模式 | 68×172 | 186×70 | 186×172 | 304×172 | 422×172 | 422×274 |
| **画廊预览 (`WIDGET_PREVIEW_NATURAL_DIMENSIONS`)** | **114×218** | **244×102** | **218×218** | **356×218** | **500×218** | **500×352** |

---

## 二、全局系统性问题

### G-01 [P0] 画廊预览基准尺寸与真实桌面尺寸严重失真
- **源码定位**：`src/client/widgets/widget-helpers.ts:44-53`、`src/client/styles/tokens.css:106-113`、`src/client/styles/desktop.css:1135-1142`
- **问题描述**：
  - `1x2` 在真实桌面上因左右各扣除 `--lp-cell-inset-x`，宽度严格等于单枚图标宽（`58–80px`，默认 `68px`），而画廊预览基准写为 `114×218px`（比默认桌面宽 **68%**）。
  - `2x1` 在真实桌面上高度仅 `70–96px`（默认 `84px`），而画廊预览基准写为 `244×102px`。
  - 导致在“添加小组件”抽屉中正常展示的 `1x2` 与 `2x1` 卡片，放置到桌面后立即发生严重溢出与裁切。

### G-02 [P0] 卡片外层硬裁切与内部固定条目/折行高度预算失配
- **源码定位**：`src/client/styles/widgets.css:21`（`.dsh-lp-widget-card { overflow: hidden; }`）及各组件内部列表/芯片区域
- **问题描述**：多个组件以固定条目数（如 `2x1` 塞 2 行、`2x2` 塞 4 行、`3x2` 单列塞 5 行）或无限制折行（`flex-wrap: wrap`）渲染内容，未匹配实际可用像素高度，导致底部元素被 `overflow: hidden` 直接拦腰截断。

### G-03 [P1] 右上角 `⋯` 菜单按钮（`.dsh-lp-widget-more-btn`）遮挡与避让行为在各组件间割裂
- **源码定位**：`src/client/styles/widgets.css:62-97`
- **问题描述**：`.dsh-lp-widget-more-btn` 固定占右上角 `44×44px`（可见圆形按钮 `24×24px` 位于 `top: 10px; right: 10px`）。各内置组件处理方式不统一且存在明显缺陷：
  - `Clock (1x2)`：完全无避让，hover 时直接遮挡顶部图标或表盘。
  - `Clock (2x1 analog)`：漏配 hover 避让选择器，hover 时直接压在右侧问候语上。
  - `DeepSeekBalance (2x2 / 3x2 / 4x2)`、`Clock (2x2 digital)`、`WorkspacePulse (2x1)`、`DeepSeekBalance (2x1)`：常驻大额 `padding-right`（`28–48px`），导致非 hover 状态下右侧出现明显空洞/内容左偏，且在窄条形卡片里浪费四分之一有效宽度。
  - `RecentSessions` / `PendingApprovals` / `WorkspacePulse (2x2+)`：hover 时才平滑增加 `padding-right: 28px`，但在窄卡片下会瞬间把标题压断。

### G-04 [P0/P1] 公共崩溃与失效兜底卡片在 `1x2` 与 `2x1` 下存在溢出与严重挤压
- **源码定位**：`src/client/widgets/WidgetCard.tsx:464`、`src/client/widgets/WidgetErrorBoundary.tsx:47-98`、`src/client/styles/widgets.css:130-227`
- **问题描述**：
  - **`1x2` 崩溃/失效态（P0）**：`isCompactFallback` 仅判断 `rows <= 1 || item.size === '2x1'`，`1x2` 走常规垂直布局；在 `58–68px` 宽（内宽 `30–40px`）中，标题被迫竖排折成 4–5 行，多个操作按钮纵向堆叠溢出卡片。
  - **`2x1` 崩溃态双按钮（P1）**：紧凑横排扣除 `padding: 8px 38px 8px 12px` 后有效宽度仅 `126–162px`，右侧双按钮（`重试`+`移除` 或 `Reload`+`Remove`）占 `95–120px`，左侧错误标题被挤至 `20–50px`（仅显示 1–3 字）。

---

## 三、各内置小组件详细问题清单

### 1. 时钟与日期 (`my-desktop:clock`)
- **支持尺寸**：`1x2`、`2x1`、`2x2`
- **支持风格**：`digital`（现代数字）、`analog`（经典模拟）
- **核心文件**：`src/client/widgets/ClockWidget.tsx`、`src/client/styles/widgets.css:383-779`

| 编号 | 级别 | 尺寸 / 状态 | 问题描述与像素依据 | 源码位置 |
| :--- | :--- | :--- | :--- | :--- |
| **CLK-01** | **P0** | `1x2` 数字（常态） | 默认宽 `68px` 扣左右 padding `20px` 仅剩 `48px`（8 列 `44px`，紧凑 `38px`）。时间写死 `font-size: 36px`（两位数字宽 ~`42–46px`），在 8 列与紧凑模式下贴边/横向裁切；底部星期与日期（`12月28日` / `December 28` / `Wednesday`）无 `nowrap`，在 `48px` 内异常折行（如 `12月\n28日`）或英文断词溢出。 | `widgets.css:504-534` |
| **CLK-02** | **P1** | `1x2` 数字 & 模拟（Hover） | 无右上角避让机制。Hover 时 `⋯` 按钮（`right: 10–34px`）直接覆盖在顶部居中的时段徽标（`28×28`）或模拟表盘右上角上。 | `widgets.css:62-97`, `504-519`, `616-620` |
| **CLK-03** | **P1** | `1x2` 模拟（常态） | 表盘 `.dsh-lp-analog-frame.is-compact` 被 `width: min(100%, 84px)` 压缩至 `48×48px`（紧凑 `38×38px`），表盘数字实高仅 ~`4.8px` 难以辨认；在 `218px` 高卡片中，表盘与底部日期间出现超 `100px` 空白，比例失衡；底部日期同 CLK-01 异常折行。 | `widgets.css:616-620`, `636-640` |
| **CLK-04** | **P0** | `2x1` 模拟（常态） | `.dsh-lp-analog-frame.is-strip` 写死 `width: 76px; height: 76px`，加 `20px` 上下 padding 需 `96px` 高度。在默认 6 列（`84px`）、1440（`84px`）、8 列（`76px`）、7 列（`78px`）、紧凑（`70px`）下，**表盘上下边缘均被卡片硬切**。 | `widgets.css:621-627`, `642-645` |
| **CLK-05** | **P0** | `2x1` 模拟（Hover） | `.dsh-lp-clock--analog-2x1` 未包含在 `.dsh-lp-clock--2x1` 的 hover `padding-right: 42px` 选择器中，hover 时右上角 `⋯` 按钮直接遮挡右侧问候语（`早上好` / `Good morning`）。同时表盘 `76px`+间距在 8 列/紧凑下令右侧日期横向裁切。 | `widgets.css:544-556`, `621-627` |
| **CLK-06** | **P0** | `2x1` 数字（常态 & Hover） | 默认 6 列内宽 `176px`，左侧时间（~`82px`）+ gap `12px` + 右侧 `12月28日 · 星期一`（~`92px`）= `186px`，常态即开始截断（英文日期被砍半）；hover 时 `padding-right` 从 `18px` 跳增至 `42px`（内宽骤降至 `152px`），右侧文字明显左移并严重裁切。且紧凑缩字规则仅针对 `data-compact="true"`，未覆盖 `8-col`/`7-col`。 | `widgets.css:536-604` |
| **CLK-07** | **P2** | `2x2` 数字（常态） | `.dsh-lp-clock-header` 常驻 `padding-right: 30px`，但 hover 时 `.dsh-lp-clock-seconds` 又设为 `opacity: 0`，导致非 hover 状态下秒数与右侧边缘间距达 `46px`，左右视觉不对称。 | `widgets.css:424-456` |

---

### 2. DeepSeek 余额 (`my-desktop:deepseek-balance`)
- **支持尺寸**：`2x1`、`2x2`、`3x2`、`4x2`
- **支持状态**：正常数据、低余额预警、今日充值徽章、隐藏金额、未配置凭据（`no_key`）、无效 Key（`invalid_key`）、加载中、拉取失败
- **核心文件**：`src/client/widgets/DeepSeekBalanceWidget.tsx`、`src/client/styles/widgets.css:1625-2023`、`src/shared/deepseek-pricing.ts:218-235`

| 编号 | 级别 | 尺寸 / 状态 | 问题描述与像素依据 | 源码位置 |
| :--- | :--- | :--- | :--- | :--- |
| **DS-01** | **P0** | `2x1` 正常态 | `.dsh-lp-deepseek--2x1` 常驻 `padding: 10px 38px 10px 14px`，默认 6 列可用宽仅 `160px`（8 列 `142px`，紧凑 `124px`）。右侧 `flex: none` 区域（长倒计时 `2小时 22分后低谷` / `Off-peak in 2h 22m` + `22px` 刷新按钮）占 `115–133px`，左侧余额区仅剩 **`17–35px`**（8 列/紧凑直接溢出为负），主余额被截成 `¥1...` 甚至不可见，今日消耗完全被压没。 | `widgets.css:1649-1655`, `1787-1826` |
| **DS-02** | **P0** | `2x1` 未配置 / 错误态 | `.dsh-lp-deepseek-error-inline` 缺少 `white-space: nowrap` 与省略号截断，在被挤压的左侧栏中折成 4–5 行竖排溢出底边，且缺乏清晰的重试交互按钮。 | `DeepSeekBalanceWidget.tsx:373-381`, `widgets.css:1833-1836` |
| **DS-03** | **P0** | `2x2` 底部峰谷倒计时栏（全状态） | `.dsh-lp-deepseek-square-footer` 左侧峰谷胶囊（~`72px`）为 `flex: none`，右侧 `.dsh-lp-deepseek-countdown` 设 `white-space: nowrap` 但**无 `min-width: 0; overflow: hidden; text-overflow: ellipsis`**。在 8 列（内宽 `162px`）、紧凑（`144px`），或默认 6 列遇跨天倒计时（`1天 14小时后高峰`）及英文（`Off-peak in 2h 22m`）时，倒计时直接超出卡片右边缘被硬切。 | `widgets.css:1828-1831`, `1919-1925` |
| **DS-04** | **P1** | `2x2` / `3x2` / `4x2` 顶栏（非 Hover 态，截图已复现） | `.dsh-lp-deepseek-head` 常驻 `padding-right: 28px`，非 hover 时刷新按钮 `↻` 距右边缘 `44px`，呈现明显左偏悬空感，与同屏其他小组件顶栏右对齐风格不一致。 | `widgets.css:1657-1664` |
| **DS-05** | **P1** | `2x2` 未配置 / 无效 Key 态（截图已复现） | 描述文案 `请先在 DSH 登录 DeepSeek 账号，或配置 DEEPSEEK_API_KEY` 未设 `text-wrap: balance`，中英文混排断句生硬；在紧凑（`184px` 高）与大图标矮格（`172px` 高）下，标题 + 3~4 行描述 + 重试按钮 + 底部峰谷栏超出总高，重试按钮或底栏被裁切。 | `widgets.css:2002-2023` |
| **DS-06** | **P0** | `3x2` 顶栏（常态） | `3x2` 命中 `isWide`，顶栏同排放入标题 + 日类型（`工作日`）+ 完整峰谷胶囊（`高峰时段 原价` / `Off-peak 50% off`）+ 刷新按钮，右侧 `flex: none` 占 `173–186px`。在 8 列（扣常驻右距后内宽 `264px`）与紧凑模式（`234px`）下，左侧标题被挤压截断为 `DeepS...` 甚至单字母。 | `DeepSeekBalanceWidget.tsx:419-440`, `widgets.css:1657-1772` |
| **DS-07** | **P0** | `3x2` KPI 卡片内部（正常态 & 今日充值态） | `3x2` 两栏 KPI 框并排，默认 6 列每框内宽仅 `133px`（8 列 `117px`，紧凑 `102px`）。左框底部 `赠金 ¥10.00 · 充值 ¥118.45`（~`145px`）在默认 6 列下即必然截断；右框存在 `充值 +¥xx` 徽章时，在窄密度下挤压 `今日消耗` 标签。 | `DeepSeekBalanceWidget.tsx:467-515`, `widgets.css:1927-1953` |
| **DS-08** | **P1** | `3x2` / `4x2` 24h 时间轴（矮卡片） | 宽屏正常态总需高度约 `198px`，在紧凑（`184px`）、8 列大图标（`188px`）、紧凑大图标（`172px`）下，底部时间轴刻度 `00:00…24:00` 被卡片底边裁切。 | `widgets.css:1955-2000` |
| **DS-09** | **P2** | `2x2` 大额余额 & 消耗行 | `.dsh-lp-deepseek-hero-val` 在窄格大额数字（如 `¥12,345.67`）下会被 `text-overflow: ellipsis` 截断为 `¥12,34...`；`.dsh-lp-deepseek-spend-row` 左右两项未设 `gap`，极端窄宽下文字可能贴合。 | `widgets.css:1864-1872`, `1899-1917` |

---

### 3. 工作区概览 (`my-desktop:workspace-pulse`)
- **支持尺寸**：`2x1`、`2x2`、`3x2`、`4x2`、`4x3`
- **支持状态**：正常数据、运行中会话 > 0、无工作区、工作区启动失败（`launchError`）、加载中、错误
- **核心文件**：`src/client/widgets/WorkspacePulseWidget.tsx`、`src/client/styles/widgets.css:1045-1240`

| 编号 | 级别 | 尺寸 / 状态 | 问题描述与像素依据 | 源码位置 |
| :--- | :--- | :--- | :--- | :--- |
| **WP-01** | **P0** | `4x2` / `3x2` 快速进入工作区（截图已复现） | `maxWorkspaces = 4` 且 `.dsh-lp-pulse-pills` 使用 `flex-wrap: wrap`。默认 6 列 `218px` 高扣除上下 padding（`38px`）+ header（`24px`）+ 4 KPI（`68px`）+ gaps（`26px`）+ 标题（`22px`）后**仅剩 `40px`**（仅容 1 行 `27px` 芯片）。当 4 个芯片折成第 2 行（需 `60px`），**第 2 行被底边直接拦腰截断（截图 `生活助手开发 0`）**；8 列（剩 `22px`）与紧凑（剩 `6px`）下连第 1 行也会被切。 | `WorkspacePulseWidget.tsx:246`, `widgets.css:1049-1197` |
| **WP-02** | **P0** | `2x1` 正常态 | `.dsh-lp-pulse--2x1` 常驻 `padding: 12px 48px 12px 16px`，默认 6 列可用宽仅 `148px`（8 列 `130px`，紧凑 `112px`）。内部横排 3 组 KPI（中文 ~`116px`，英文 >`165px`）+ gap `10px` + `新建对话` 按钮（`78px`）= **`204px+`**，**右侧 `新建对话` 按钮必然被顶出裁切大半**。 | `widgets.css:1060-1084` |
| **WP-03** | **P0** | `2x2` 快速进入工作区 & 启动报错态 | 默认 6 列剩余高度仅 `54px`（8 列 `36px`，紧凑 `20px`），2 个较长工作区芯片折成 2 行（`60px`）即被底边裁切；触发 `launchError` 提示条（+`31px`）后，下方芯片整行被顶出卡片底边。Hover 时顶栏缩进 `28px` 在 8 列/紧凑下将 `工作区概览` 压成 `工作...`。 | `WorkspacePulseWidget.tsx:246`, `356-380` |
| **WP-04** | **P1** | `3x2` 四列 KPI 网格 | `3x2` 使用 `is-4col` 四等分，在紧凑模式（`294px` 宽）下每格内宽仅 `36px`，英文标签（`Workspaces`/`Running`/`Sessions`）全部被截断为 3 字符，运行中呼吸点加两位数时内容逼近边缘。 | `WorkspacePulseWidget.tsx:332`, `widgets.css:1096-1142` |
| **WP-05** | **P0** | `4x3` 大仪表盘（常态 & 报错态） | 顶栏 + KPI（`68px`）+ 6 个工作区芯片（2 行 `82px`）+ 最近会话 2×2（`88px`）+ padding/gaps 共需 **`337px`**。默认 6 列（`352px`）仅余 `15px`，一旦工作区折成 3 行、出现 `launchError`、或切至 8 列（`324px`）/紧凑（`298px`）/大图标模式（`274–300px`），底部「最近会话」第 2 行被截半或彻底不可见。 | `WorkspacePulseWidget.tsx:246`, `382-403` |

---

### 4. 最近会话 (`my-desktop:recent-sessions`)
- **支持尺寸**：`2x1`、`2x2`、`3x2`、`4x2`
- **支持状态**：有会话列表、空状态、加载中、错误
- **核心文件**：`src/client/widgets/RecentSessionsWidget.tsx`、`src/client/styles/widgets.css:887-1043`, `2030-2039`

| 编号 | 级别 | 尺寸 / 状态 | 问题描述与像素依据 | 源码位置 |
| :--- | :--- | :--- | :--- | :--- |
| **RS-01** | **P0** | `2x1` 列表态 & 加载态 | 硬编码 `limit = 2`。padding `20px` + header `17px` + gap `6px` + 2 行（每行 `25px` + gap `3px` = `53px`）= **`96px`**。在默认 6 列（`84px`）、1440（`84px`）、1080（`89px`）、8 列（`76px`）、紧凑（`70px`）下，**第 2 条记录 100% 被底边裁切**（8 列/紧凑仅露细缝）。加载态 2 条 `28px` 骨架条需 `106px`，同样溢底。 | `RecentSessionsWidget.tsx:66-70`, `widgets.css:887-925`, `1037-1043` |
| **RS-02** | **P1** | `2x1` 空状态 | 横排图标 `28px` + 标题 `暂无近期会话` + 按钮 `开始新对话` 在紧凑模式（内宽 `148px`）下总宽超 `200px`，且 `.dsh-lp-recent-empty-title` 无 `nowrap`/省略号，被迫折成 2–3 行竖排撑破 `70px` 高度。 | `widgets.css:991-1035` |
| **RS-03** | **P0** | `2x2` 列表态 | 硬编码 `limit = 4`，每行双文本实高 `47px`，4 条 + 顶栏 + 内边距共需 **`259px`**（触发 `@container (min-width: 230px)` 后涨至 `273px`），**在所有桌面模式下第 4 条记录均必然被底边拦腰截断**。 | `RecentSessionsWidget.tsx:66-70`, `widgets.css:887-965`, `2030-2039` |
| **RS-04** | **P0** | `3x2` 列表态 | `limit = 5` 但 `isTwoColumn` 仅在 `cols >= 4` 时开启，导致单列硬塞 5 条（触发容器查询后总需 **`327px`** > `218px`），第 4 条被砍半、第 5 条彻底不可见。 | `RecentSessionsWidget.tsx:66-70`, `167` |
| **RS-05** | **P1** | `4x2` 列表态 | 双列 3 行（6 条）触发容器查询后总需 **`219px`**，在 1440（`212px`）、8 列（`200px`）、紧凑（`184px`）及大图标模式下，第 3 行（第 5、6 条）的工作区副标题被底边裁切。 | `RecentSessionsWidget.tsx:68`, `widgets.css:908-913` |
| **RS-06** | **P2** | `2x2` 空状态（矮卡片） | 紧凑大图标模式（`172px` 高）下空状态需约 `184px`，底部 `开始新对话` 按钮贴底微裁。 | `widgets.css:967-1015` |

---

### 5. 等待审批 (`my-desktop:pending-approvals`)
- **支持尺寸**：`2x1`、`2x2`、`3x2`、`4x2`
- **支持状态**：有待审批列表、空状态、加载中、错误
- **核心文件**：`src/client/widgets/PendingApprovalsWidget.tsx`、`src/client/styles/widgets.css:1362-1575`, `2030-2039`

| 编号 | 级别 | 尺寸 / 状态 | 问题描述与像素依据 | 源码位置 |
| :--- | :--- | :--- | :--- | :--- |
| **PA-01** | **P0** | `2x1` 列表态 | ① `limit = 2` 且每行含 `2px` 边框，总需 **`100px`**，在 `70–89px` 高度下第 2 条必被底边砍半或仅剩细缝；<br>② 行内右侧 `⚠ 待审批` 徽章占 `58px`（英文 `74px`），在紧凑模式（内宽 `148px`）下标题仅剩 **`35–51px`**（仅显示 2–3 字符）。 | `PendingApprovalsWidget.tsx:58-63`, `widgets.css:1362-1510` |
| **PA-02** | **P0** | `2x2` 列表态 | ① `limit = 4` 总需 **`267px`**，在所有桌面高度下第 4 条必被底边截断；<br>② 默认 6 列内宽 `180px` 扣行内边距与 `待审批` 徽章后，标题仅剩 **`79px`**（英文 `63px`，8 列 `61px`，紧凑 `43px`），几乎所有标题均严重截断；<br>③ Hover 顶栏缩进 `28px` 后，英文 `Pending Approvals` + `3 pending` 直接压断标题。 | `PendingApprovalsWidget.tsx:58-63`, `widgets.css:1416-1510` |
| **PA-03** | **P0** | `3x2` 列表态 | `limit = 5` 但为单列布局，触发容器查询后总需 **`339px`** > `218px`，第 4 条被砍半、第 5 条彻底消失。 | `PendingApprovalsWidget.tsx:60`, `112` |
| **PA-04** | **P1** | `4x2` 列表态 | 双列 3 行（6 条）总需 **`225px`**，在默认 6 列（`218px`）、1440（`212px`）、8 列（`200px`）、紧凑（`184px`）下，第 3 行底边/副标题被持续裁切。 | `PendingApprovalsWidget.tsx:59`, `widgets.css:1426-1431` |
| **PA-05** | **P2** | `2x1` 空状态（英文紧凑） | 英文 `No pending approvals`（~`122px`）加图标与间距超 `148px` 内宽，折成 2 行贴边。 | `widgets.css:1517-1567` |

---

## 四、附带发现（非小组件但同屏可见）

- **A-01 [P2] 应用图标标签单字孤行（截图已复现）**
  - **源码定位**：`src/client/styles/desktop.css:1314-1333`（`.dsh-lp-tile-label`）
  - **问题描述**：如截图中 `随对话更新的标题` 在 2 行折行时出现孤立单字 `题` 独占第 2 行，缺少平衡断行处理。

---

## 五、整改验收标准

完成整改后，需在 **紧凑 3 列 / 8 列 / 6 列默认 / 5 列舒展 / 大图标模式 / BigScreen 1440×900 与 2560×1440**、**中文与英文**、**浅色与深色**、以及**常态 / 密集数据 / 长文案 / 空状态 / 加载 / 错误 / 未配置 / Hover 悬停**全组合下满足：

1. **零非预期裁切与溢底**：任意网格尺寸与密度下，不存在元素被卡片底边/右边拦腰截断、模拟表盘切边、时间轴刻度消失、或列表最后一条只露半截的现象。
2. **零悬停遮挡与诡异留白**：右上角 `⋯` 菜单按钮在所有组件与尺寸（含 `1x2` 与 `2x1` 模拟时钟）下均不遮挡核心信息；非 hover 状态下不存在因预留菜单位导致的明显偏左空洞。
3. **零异常断行与信息压死**：不存在竖排断字、单字孤行、金额被压成 1 位数字加省略号、或列表标题被徽章挤到不足 4 个字符的情况。
4. **画廊预览与真实桌面一致**：`WIDGET_PREVIEW_NATURAL_DIMENSIONS` 所呈现的视觉比例与实际桌面渲染一致，不出现“预览正常、落地崩坏”。
