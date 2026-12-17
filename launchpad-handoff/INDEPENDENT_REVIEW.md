# Launchpad 独立复核（2026-12-17 晚）

> **处理状态（Lead，2026-12-17 深夜）**：本文件作为独立复核的原始记录保留；其中 §4/§5 的高价值问题均已修复并补充单测或真实浏览器回归（详见 [`VERIFICATION_REPORT.md`](./VERIFICATION_REPORT.md) §2 与 [`WORKLOG.md`](./WORKLOG.md) Session 3）。§2/§3 的 70/71、截图透明等均是该时点的历史事实，当前基线为 DSH 0.3.0-rc.4 / 117 单测 / 92 项 E2E 全绿；复测证据见 `screenshots/`。

> 本文件是新的只读复核记录，**不是**上一轮 `VERIFICATION_REPORT.md` 的替代。它记录 2026-12-17 21:38–21:50（Asia/Shanghai）对 `@local/dsh-launchpad` 的独立检查、发现的残余问题、以及新会话的起点事实。

## 1. 当时结论

- 功能面已经完整：侧栏精简与卸载还原、多页桌面/文件夹、小组件协议与 3 个内置小组件、Spotlight 原生输入卡、快捷键冲突恢复、壁纸与 5 种显示模式均有真实实现。
- 代码底子好：严格 TypeScript，约 2.1 万行源码（含 CSS），纯函数网格引擎可测，持久化/壁纸安全有实质防护。**不应推倒重写。**
- 但还不能说“明早打开就是精品验收”：证据基线已过时、若干体验收尾和几个真实状态一致性问题仍在，且项目还没有任何 Git 提交、没有安装进当前 web profile。
- 独立检查复核的量化结果：`typecheck` 0 错误；58/58 单测通过；`build` 成功；真实浏览器 E2E **70/71**（当前 DSH 0.3.0-rc.4），0 console/page/failed-request 错误；唯一失败是旧文案断言（见 §2）。

## 2. 最重要的新事实：DSH 宿主已从 rc.2 更新到 rc.4

- 21:17 本机 DSH 仓库（只读参考）/Users/brucechen/Desktop/deepseek-harness 自动快进：`b95804f`（0.3.0-rc.2）→ `0b7b58b`（**0.3.0-rc.4**）。
- 旧 `VERIFICATION_REPORT.md`、README 的“71/71、rc.2”是旧环境结果；现在必须按 rc.4 重新验收和更新文档。
- 本次在 rc.4 上复跑 E2E：70/71 通过，唯一失败 `b2-class-b-opens-plugin-destination`。详情：`lpGone=true`，点击 `bundle:@deepseek-ai/dsh-base` 后确实打开了插件管理页（正文出现 `插件 刷新 添加插件 已安装 应用桌面 内置 …`），但旧测试仍断言 rc.2 的文案“安装、启用并配置插件”，故 fail。**先确认目标页面是否正确，再更新断言；不要为了变绿直接跳过产品问题。**
- 其余 70 个检查在 rc.4 仍通过：布局、拖拽/文件夹、Spotlight、快捷键、壁纸、响应式、卸载清理等核心路径没有出现依赖断裂。
- 复核时复跑了完整 E2E（隔离 DSH_HOME，端口 3299，macOS Chromium）。`launchpad-handoff/screenshots/` 的 25 张 PNG 和 `e2e-results.json` 现为此次 rc.4 运行的结果；`screenshots/e2e-results.json` 是 70/71。上一轮文档仍写 71/71/rc.2，待后续同步。

## 3. 已排除的假警报：弹窗截图“透明”是截图时机，不是稳态缺陷

- 旧 05-Spotlight、10-文件夹、15-快捷键冲突截图截在 `waitFor(visible)` 后立即，CSS 入场动画（opacity 0→1，220–260ms）尚未完成，所以看起来透底、重叠。
- 本次让 `shot()` 先等 450ms 再截图后，三处稳态都正常：Spotlight 有明确的模糊玻璃底，文件夹弹窗白底清晰，冲突对话框正常。**不要根据旧透明截图改 alpha 或加遮罩；先复拍。**
- E2E 的截图助手应永久改为等待入场动画结束或 `animations: 'disabled'`；截图前等 DOM 可见不等于视觉稳定。旧审查者看不到图，漏掉了这一点。

## 4. 已证实的视觉/交互收尾项（按用户感知排序）

1. **时钟 2×2 秒数贴到 `⋯` 菜单按钮**：`14-page-2.png`、`13-widget-menu-resize.png`。`ClockWidget.tsx:233` 渲染秒数，`.dsh-lp-clock-seconds` 仅 `margin-right:22px`（`ecosys.css:652-657`），右侧菜单按钮 24px 宽 + `right:10px` 占 34px，实际重叠约 4px。给秒数独立安全区（≥34px）或移出 header。
2. **合并文件夹时标签重影**：`09-folder-merge-armed.png`，ghost 的标签叠在目标 tile 的标签上，出现两套“自动化任务”。`LaunchpadDesktop.tsx:836-847` 渲染 ghost 的 inner；目标 `data-merge-target=true` 时隐藏一方 label，只留合并提示。
3. **文件夹弹窗没有可见的关闭控件**：`FolderModal.tsx:425-460` 只有标题按钮，关闭只能 Esc/点空白；其它抽屉都有 ×。加右上关闭或底部完成按钮，并确保焦点/可访问名称。
4. **小组件 `⋯` 入口默认不可见**：`ecosys.css:374-405` 默认 opacity:0，只 hover/focus-within/菜单展开时显示（hover:none 才常显）。桌面用户看不出可配置；改为常驻低对比（hover 增强），并把 24px 点击目标扩大到 ≥44px 热区。
5. **壁纸下玻璃容器文字对比度变差**：`19-launchpad-with-wallpaper.png` / `20-...after-reload.png` 中“暂无近期会话”“工作区/运行中”等偏灰。现有对比度 E2E（v5/v6）只在默认背景测。用亮/暗/高饱和壁纸补测，必要时提高卡片/工具栏玻璃 alpha 或加自适应 scrim；别靠加深所有主题破坏质感。
6. **应用图标与名称的兜底不够像成品**：`01–04` 中“插件”“自动化任务”用同一默认蓝图标；`@deepseek-ai/dsh-base` 裸包名被折成两行。`useDiscoveredApps.ts:126-128` 回退 bundle.name/共享 icon。无 meta.title 时给可读短名，重复默认图标用确定性色相/字母徽标区分。
7. **工作区命名不统一**：工作区脉搏显示 `default-workspace`，侧栏是「默认工作区」（`12b`、`14`、`19`；`WorkspacePulseWidget.tsx:123-142,284`）。使用与侧栏/DSH 一致的显示名或解析规则；2×1 时钟的“12月17日周四”与 2×2 的“12月17日 · 星期四”格式也统一。
8. **空态密度/可发现性（低优先）**：当前 E2E 临时环境只有 3 个应用和 1–2 张卡，主屏大片留白看起来像未完成；这是测试环境稀疏，不要为此堆装饰。若要改善，可加克制的空态引导（一次性拖拽提示、文件夹标题 hover 铅笔等），严格限制新增功能范围。

## 5. 代码审计的残余问题（不要重写，按价值修）

> 以下由独立只读代码审计给出；前两项审计员已用内存/源码复现或定位，均有明确文件行号。修时补回归测试。

- **P2 隐藏应用后撤销可能复制文件夹子项**：`src/client/store/launchpad-store.ts:226-291` 的 `restoreHiddenAppLayout` 在旧文件夹已解散时只清顶层 app；若原同文件夹的另一个 app 已被移入别的文件夹，撤销会把它同时留在新文件夹并复制回旧文件夹。修：恢复前/后从所有现存文件夹中移除同名子项，统一 remove/reconcile，然后校验布局不变量。加时序单测。
- **P2 拖到空白后约 1.5 秒内第一次点击被吞**：`src/client/desktop/useDesktopDrag.ts:319-324,795-797` 的 click suppression 只在下一次 click 消费；拖到空白时浏览器不派发后续 click，直到定时器结束。`FolderModal.tsx:367-380` 同逻辑。修：pointerup 后下一宏任务/短窗口内没有 click 自动清掉抑制；加真实浏览器“拖到空白→立刻点另一图标”。
- **P2 快捷键冲突写入非原子，卸载不还原被顶替命令**：`src/client/shortcuts/ShortcutRecorder.tsx:86-103,205-238` 逐条先清空冲突命令，再设置 launchpad，最后才写 displaced 账本；中途失败会留下被解绑的 DSH 命令。只有手动恢复默认才回滚，插件 dispose 不处理。修：先持久化账本→执行可回滚事务→失败回滚/重试；dispose 时对账本匹配且仍为空的命令 best-effort 还原。假 shortcuts 服务注入第二条失败做单测。
- **P3 文件夹内重排用过滤后的数组下标**：`FolderModal.tsx:399-401,463-468,351-364` 把 `index` 当 `folder.children` 的下标；有未解析子项时会重排错对象。按 appId 在 `folder.children` 找 index。
- **P3 触摸拖动小组件易被浏览器手势取消**：`launchpad.css:414` 只给 `.dsh-lp-tile` `touch-action:none`，`.dsh-lp-widget-card` 没有。
- **P3 无障碍**：`IconCustomizeDialog.tsx:112-127` 声明 `aria-modal` 却无 focus trap/焦点恢复；`SpotlightChatPill.tsx:173-194` 的 `hasOpenComposerPopover` 用 `offsetParent !== null` 判断 DSH 弹层，而 fixed 菜单的 offsetParent 可能为 null，且 `dialogEl` 为空时 `undefined !== null` 为真，可能误收起 Spotlight（按 Esc 前要验证）。
- **P3 防抖未冲刷**：`launchpad-store.ts:52,401-410` 的 250ms 防抖没有 pagehide/beforeunload 冲刷，最后一次编辑后立刻刷新可能丢最新值。

### 待验证风险（不要直接当 bug 修）

- `useDiscoveredApps.ts:70-83,215-231` 未订阅 `modules.loadCache`：纯客户端 UI 的 Class B 包若晚于 listBundles 加载，可能被归为 C 并隐藏。
- 拖拽提交使用起始 `baseLayoutRef` 快照（`useDesktopDrag.ts:546,736-794`）；拖拽期间若 reconcile/远端配置变更，落点可能覆盖新状态或复活已移除图标。
- `LaunchpadDesktop.tsx:272-278` 未向 `reconcileWithApps` 传 `registeredWidgetIds`：卸载插件后其小组件实例不会自动清理；`hydrated` 把 `status !== 'loading'`（含 unavailable）当就绪，可能提前 prune。
- `WidgetCard.tsx:175-183,275-279` 重试时直接渲染 `slotEntry.component`，可能绕过 DSH slot 上下文。
- E2E 未覆盖：小组件真正抛错→重试/移除、零工作区、触摸/pen 长按、并发写、卸载时带小组件实例；“聊天模式/编辑器菜单/审批卡”等 DSH rc.4 文案变化可能让旧断言漂移。
- 真实浏览器目前只覆盖 macOS Chromium headless；物理 iPadOS Safari/触屏、DSH Electron 桌面未做硬件/原生验收。

## 6. 交付与工程缺口

- **整个 `plugins/launchpad/` 与 `launchpad-handoff/` 都没有被 Git 跟踪（0 个已跟踪文件）**：没有任何 checkpoint，改动无法 diff/revert。
- Git 根 `/Users/brucechen/dsh-plugins` 里 `plugins/ai-reader/` 有 77 个未提交改动（非本项目）。**不要 `git add -A`、不要 reset/stash/checkout 它们的改动。** 用路径限定的 `git add -- plugins/launchpad launchpad-handoff`。
- 当前 `~/.dsh/profiles/web/package.json` **没有** `@local/dsh-launchpad`，用户现在刷新/重开当前 web 实例看不到桌面。需要用 link 安装到 web profile；当前 3090 实例不要从正在执行任务的窗口里杀掉重启（会中断会话），安装后告知用户重启/按热重载提示操作。
- README / VERIFICATION_REPORT / WORKLOG 里仍有旧环境（rc.2、71/71）和“待锁定/后续”残留；需要按 rc.4 实跑结果更新，不能只改数字。
- E2E runner 目前是 `launchpad-handoff/run-browser-e2e.mjs`（1600 行），不在插件包里；建议保留可复跑路径，并在 README/交接文档写清楚。其截图助手需先等动画结束再截。
- README 顶部只讲功能和本地验证；发布前可补 3–5 张最终截图/动图，但这不是今天核心。

## 7. 已扎实、明确不要推倒重来的部分

- `src/shared/grid-layout.ts` / `folder-ops.ts` + 250 步 fuzz 守恒测试；纯函数拖拽预览；`persistence.ts` 清洗与碰撞自愈；warm cache + echo guard 写回。
- `wallpaper-service.ts` 的魔数、25 MiB 上限、原子写、并发锁、GET/HEAD/ETag/安全头与单测；Host 侧流式 body。
- `plugin-manager-bridge.ts` 的子 fiber `ctx.inject(['remote','remote.pluginManager'])` 安全注入与卸载清理；`WidgetErrorBoundary` + slot `onEntryError` 双重隔离；侧栏 CSS `:has()` 非破坏式隐藏。
- i18n 中英字典完整性、主焦点环/焦点陷阱/reduced-motion 处理、配色与 squircle 系统、gallery/设置抽屉的分层。

## 8. 建议的明早完成定义（Definition of Done）

1. 初始基线已提交（只含本项目和 handoff）；后续修复有清晰 commit。
2. `pnpm run typecheck && pnpm run build && pnpm run test` 全绿（≥58 单测，新增修复有回归测试）。
3. rc.4 隔离真浏览器 E2E **全绿**（修复断言并证明实际行为），0 console/page/failed request；`shot()` 等动画结束后重拍 25 张并**用图像输入实际看过**关键状态。
4. 上述高价值体验/状态问题已修或明确记录未修原因；不新增破坏范围的大功能。
5. 已 link 安装到当前 `web` profile；重新打开后可见 Launchpad，停用/卸载可还原；文档与最新实跑证据/版本一致。
6. 最终中文交付说明：做了什么、命令与结果、证据路径、未解风险、用户只需做什么（重启/刷新）。
