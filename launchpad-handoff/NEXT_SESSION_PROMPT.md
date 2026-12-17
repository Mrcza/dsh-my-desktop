# 新窗口继续开发提示词

> **已执行（2026-12-17 深夜）**：本文件是本次收口会话的任务单与起点快照，保留作历史记录。实际交付、修复清单、验证数字与最终状态见 [`VERIFICATION_REPORT.md`](./VERIFICATION_REPORT.md) 与 [`WORKLOG.md`](./WORKLOG.md) Session 3（基线 `510635f` → 当前 HEAD；DSH rc.4、117 单测、92 项 E2E 全绿）。

> 建议配合下列设置使用：标准模式、完全权限、High；不要用 Plan Mode 等待审批。完整建议见对话中的设置的表格或本文件下方章节。

````text
你现在接手 `@local/dsh-launchpad`。这是运行在 DeepSeek Harness（DSH）里的纯第三方插件，目标是把 DSH 的插件导航升级成 iPadOS 风格、可长期日常使用的精品应用桌面。项目不是从零开始：六项核心功能已经写完，独立复核也通过了大半，但还没有达到‘明早打开就是精品交付’的状态。请做最后一轮收口、实证和交付，不要重写，不要靠新增功能制造进度。

## 工作现场

- 工作目录：`/Users/brucechen/dsh-plugins/plugins/launchpad`
- Git 根：`/Users/brucechen/dsh-plugins`
- DSH 宿主仓库：`/Users/brucechen/Desktop/deepseek-harness`（只读参考，不要改任何文件）
- 交接文档目录：`/Users/brucechen/dsh-plugins/launchpad-handoff/`；先读 `README.md`、`ARCHITECTURE.md`、`VERIFICATION_REPORT.md`、`NEXT_STEPS.md`，再读本次新增的 `INDEPENDENT_REVIEW.md`（它是 2026-12-17 晚的独立复核，包含已验证问题、文件行号和明早的完成定义）。
- 当前 web 实例：`http://127.0.0.1:3090`；profile：`~/.dsh/profiles/web`。当前 web profile 的 `package.json` **尚未安装** `@local/dsh-launchpad`。
- DSH 仓库刚在 21:17 从 0.3.0-rc.2 更新到 0.3.0-rc.4：旧报告里的 71/71、rc.2 是历史证据，不能再当当前基线。
- Git 根下的 `plugins/ai-reader/` 有 77 个未提交改动，属于别的项目。**绝对不要修改、stash、reset、checkout，也不要 `git add -A`。**
- `plugins/launchpad/` 和 `launchpad-handoff/` 目前全部是未跟踪文件，没有任何 Git checkpoint。
- 运行中的 3090 DSH 进程是用户当前界面：**不要 kill/restart 它**（可能直接终止你自己的会话）。真浏览器测试请用隔离的临时 `DSH_HOME` 和 3299 端口。

## 当前基线

- 源码约 2.1 万行（含 CSS），严格 TypeScript；核心功能、Host 壁纸安全、小组件协议、侧栏非破坏式隐藏、Spotlight 原生输入卡都已实现。
- 本次复核：`typecheck` 0 错误，`pnpm run test` 58/58，`pnpm run build` 成功。
- 在 DSH rc.4 上复跑 E2E 得到 **70/71**、0 console/page/failed-request 错误。唯一失败 `b2-class-b-opens-plugin-destination` 是旧断言仍在找 rc.2 的文案“安装、启用并配置插件”；实际点击 `dsh-base` 后已经打开了 rc.4 的插件管理页。先确认真实行为正确，再更新断言，不要为了让数字变绿而跳过产品问题。
- 旧截图中 05/10/15（Spotlight、文件夹弹窗、快捷键冲突）看似透明，是 `waitFor(visible)` 后立刻截图撞上 220–260ms 入场动画；本次等待 450ms 重拍后稳态正常。**截图助手要先等动画结束；不要据此乱改玻璃透明度。**
- 仍有已证实的体验和状态一致性问题（详见 `INDEPENDENT_REVIEW.md`）：2×2 时钟秒数压到 `⋯` 按钮、拖拽合并时标签重影、文件夹弹窗没有关闭按钮、小组件 `⋯` 默认不可见、壁纸下玻璃对比度下降、`default-workspace` 与“默认工作区”不一致、默认图标和裸包名辨识度差，以及隐藏撤销重复、拖空后点击被吞、快捷键冲突写入事务、文件夹重排索引、触摸 `touch-action`、图标自定义弹窗焦点等。

## 请按这个顺序做

1. **先保护现场。** 确认 `git status` 后，用路径限定的方式先提交当前基线（只含本项目与交接目录，绝不能带入 ai-reader）：`git -C /Users/brucechen/dsh-plugins add -- plugins/launchpad launchpad-handoff`，然后做一个明确的中文/英文 commit。之后的修改拆成清晰、可回退的 commit。
2. **对齐 rc.4 验证基线。** 复跑 typecheck、build、58 个单测与隔离 E2E；修正 `b2` 的旧文案断言，使它验证 rc.4 插件管理目的地的真实行为；把 `run-browser-e2e.mjs` 的 `shot()` 改为等待入场动画稳定（≥350–450ms 或等文档动画结束）后再截图。不要用旧的 71/71 或 rc.2 结论交差。
3. **先修高价值真实问题，再做克制的 UX 收口。** 以 `INDEPENDENT_REVIEW.md` 为准，至少处理：隐藏应用撤销产生重复子项、拖到空白后首次点击被吞、快捷键冲突写入/卸载回滚、文件夹重排索引、小组件触摸 `touch-action`、IconCustomizeDialog 焦点与 Spotlight 菜单 Esc、防抖卸载冲刷；以及 2×2 时钟秒数、合并重影、文件夹关闭按钮、小组件 `⋯` 可发现性/点击热区、壁纸对比度测试、工作区名称、无标题/重复图标的兜底。每项修复都补单测或真实浏览器回归；待验证风险先复现再改，别把猜测当 bug。
4. **重新实证。** 跑完整的 `pnpm run typecheck && pnpm run build && pnpm run test` 与隔离 E2E，要求全绿（≥71 检查）、0 console/page/failed request。重拍稳定态截图后，**你自己用 `read_image` 真正查看** 浅色/深色、Spotlight、文件夹弹窗、快捷键冲突、壁纸、管理桌面与卸载还原等关键图；不要只看 DOM 几何或 OCR。补充 E2E：小组件抛错→重试/移除、拖空后马上点另一图标、Spotlight 中打开菜单后按 Esc、以及你修复项的回归。
5. **同步文档与最终交付。** 更新 README、VERIFICATION_REPORT、WORKLOG、NEXT_STEPS，把 rc.4/最新检查数/截图时机/仍未验证的限制写真实；删掉过时的‘71/71、rc.2、待锁定’表述。最后再考虑是否安装到当前 web profile：`cd /Users/brucechen/Desktop/deepseek-harness && pnpm dsh plugin --profile web add link:/Users/brucechen/dsh-plugins/plugins/launchpad`。不要杀掉当前 3090 进程；如果必须重启或刷新才生效，在最终回复里给用户精确的一步操作。

## 时间、范围与交付规则

- 你是在为用户‘明早看到成品’做一夜冲刺。优先保证一个可运行、已提交、验证全绿、文档一致的版本，再考虑额外细节；不要引入大改版、新子系统、依赖升级或大范围格式化。
- **自主推进，不要停在计划阶段等批准**（不要用 Plan Mode 等待审批）。只有遇到确实危险/不可恢复的操作或缺少凭据时才向用户提问；否则做合理决定并记录。
- 不要修改 `/Users/brucechen/Desktop/deepseek-harness`、`plugins/ai-reader` 或其它插件；不要 reset/stash/checkout 它们。不要 `git add -A`。
- 不要虚报通过；测试失败要保留真实输出并查根因。若时间到了仍有未修项，停在一个可运行、可回退、证据真实的状态，在最终中文回复中列出未完成项与风险。
- 以下全部满足才算完成：① 初始与修复 commit 干净、未碰无关改动；② typecheck/build/单测全绿且新增修复有回归；③ rc.4 隔离 E2E 全绿、0 运行时错误、稳定态截图经过读图确认；④ 高价值缺陷已修或有明确未修说明；⑤ 文档与实跑一致；⑥ 已安装/说明如何让当前 web 实例看到 Launchpad，并验证停用或卸载可还原。
- 最终回复用简体中文：先给结论，再列改动、实际验证命令与结果、关键证据路径、未解风险、用户唯一需要做的操作（重启/刷新等）。不要只写“已完成”。
````

## 推荐设置

| 项目 | 建议 | 理由 |
|---|---|---|
| 模型 | DeepSeek 账号 → `deepseek-flash`（显示为 DeepSeek-V4.1-Flash） | 本机当前已跑通的账号路由，1M 上下文、支持读图；不要临时换到未验证的贵价/Pro-only 模型。 |
| 推理等级 | `High` | 足够处理多文件修复与真实浏览器验证；`Max/XHigh` 更慢更贵，不建议全程使用。 |
| Agent 预设 | **标准模式** | 截图中的默认选择；不要选聊天/极简/创造模式。PTC 可选，但标准模式更少意外。 |
| 会话权限 | **完全权限**（确认风险） | 夜间无人值守，需要构建、隔离 DSH_HOME、headless E2E、最终 link 安装。 |
| 计划模式 | 关闭 | Plan Mode 会等待审批；不要整夜卡在批准步骤。 |
| 工作目录/Worktree | 当前 `/Users/brucechen/dsh-plugins/plugins/launchpad`，**不要新建 worktree** | 项目全部未跟踪，从 HEAD 切 worktree 会看不到这些文件。 |
| 子智能体 | 可开启；子代理模型保持继承/关闭单独模型选择 | 适合独立只读审计；写入交给主代理，避免冲突。 |
| 图像输入 | 确保当前模型/工具能读图 | 上一轮视觉审查没看图；此次要求主代理用 `read_image` 亲自看稳定态截图。 |
| 机器 | 接电源、防止睡眠、保持 DSH 服务与网络 | 夜间长任务需要持续推进；当前 3090 不要杀掉重启。 |
