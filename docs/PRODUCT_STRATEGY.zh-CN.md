# AgentChime 产品方向与开发路线

> 注：项目名和域名可能会因为 `state` 词根备案/注册风险而调整。本文先描述产品方向，最终名称确定后再统一替换品牌名。

## 目标

AgentChime 要做成一个很多开发者愿意安装、愿意长期挂在桌面上的本地 AI agent 状态工具。

它不是一个大而全的云端监控平台，也不是只会弹通知的小脚本。它的核心价值是：

> 让本地 AI coding agent 的状态变得可见、可信、好看。

用户应该能一眼知道：

- 哪个 agent 正在运行
- 哪个 agent 正在等我审批或输入
- 哪个任务已经完成
- 哪个任务失败了
- 是否需要我回到终端处理

## 产品定位

短期定位：

> Local-first status signals for AI agents.

中文：

> 本地优先的 AI agent 状态提醒工具。

更具体地说，AgentChime 是一个桌面托盘工具：

- 不要求登录
- 不上传代码
- 不依赖云服务
- 默认运行在本机
- 通过托盘、浮窗、桌面通知展示状态
- 优先支持 Claude Code、Codex CLI、Gemini CLI、Cursor Agent 等本地开发工具

## 目标用户

第一批用户不是所有程序员，而是已经在高频使用 AI coding agent 的开发者：

- 同时开多个 Claude Code / Codex / Gemini 任务的人
- 经常离开终端去写文档、看网页、处理其它工作的开发者
- 使用长任务、代码生成、测试修复、重构流程的人
- 不想一直盯着终端等待审批或完成的人

## 差异化

AgentChime 不要和企业级 observability 平台硬碰硬。我们的优势应该是小、快、本地、漂亮、易安装。

应该强调：

- **Local-first**：用户代码和任务状态默认留在本地。
- **Glanceable**：浮窗和托盘一眼就能看懂。
- **Agent-aware**：不是普通进程监控，而是理解 agent 的 running / waiting / completed / failed。
- **Beautiful enough to share**：UI 要足够干净，有截图传播价值。
- **Low setup cost**：安装和集成 Claude Code 应该尽量一键完成。

不应该过早强调：

- 团队 dashboard
- 用户账号
- 云同步
- 大规模日志分析
- 企业审计
- 硬件 RGB 灯

这些可以作为未来扩展，但不是让第一批用户喜欢它的原因。

## 传播点

要让项目有机会火起来，必须有一个非常清楚的 demo：

> 我同时开了几个 AI agent，AgentChime 在桌面角落告诉我谁在跑、谁等我、谁完成了。

适合传播的内容：

- 15 秒短视频：Claude Code 等待审批时浮窗变红，完成后变绿并自动消失。
- 对比图：没有 AgentChime 时要盯终端；有 AgentChime 后可以安心切走。
- README 顶部 GIF：托盘、浮窗、通知、History 一起展示。
- 一条命令安装 Claude Code integration。

## 当前阶段判断

现在项目已经具备 MVP 雏形：

- 桌面端
- 托盘图标
- 浮窗
- 主面板
- 本地事件服务
- 状态历史
- Claude Code hook adapter
- Codex 基础进程追踪
- 中英文 UI

但还不适合正式大范围发布。原因：

- 名称和域名还未最终确定。
- Claude Code 集成还需要一键安装体验。
- 主面板已增加集成入口，支持选择具体 agent 后单独启用/迁移；未选择时走一键配置。
- 主面板已进入 UI v2：保留当前布局，但默认向浅色、简洁、现代 AI 工具风格靠拢，状态卡片、计数区、窗口控制和底部工具栏已做视觉精修。
- 已做一轮工程稳定性巡检：修复中文文案乱码风险，移除 UI 中的临时问号/字母图标，改为 CSS 绘制图标，并补充本地导出文件的忽略规则。
- 集成面板 UI 已打磨为三张 agent 卡片：Claude Code 突出 Native hook 和推荐启用，Codex CLI 标记为基础追踪，Gemini CLI 标记为暂未支持。
- 主面板空状态和状态卡片已做 UI polish：空状态改为监听状态页风格，任务卡增加状态环、来源标签、状态胶囊和更清晰的时间区。
- 设置页已放大到接近主面板的视觉重量：弹层尺寸、左侧 dock、标题、说明文字、设置行和控件都提升了一档，避免像缩小版工具窗口。
- 浮窗、托盘菜单和设置控件继续统一到浅色 AI 工具风格：浮窗保留黑色灵动岛但细化内高光和状态计数区，托盘菜单调整为轻量白色状态 popover，设置下拉和底部控制按钮减少原生控件感。
- 集成弹窗已同步放大并重新调整卡片、按钮和提示信息的密度，避免从设置页进入集成时出现视觉缩水。
- 外观设置区分“界面风格”和“颜色模式”，为后续接入桌面样式预设做准备。
- Codex CLI 识别仍是基础追踪，不够精准。
- Codex CLI 已接入基础 wrapper：桌面端可生成 `agentchime-codex` 本地启动脚本，CLI 也支持 `agentchime codex` 快捷命令；当前仍属于进程生命周期追踪，等待用户输入的精准识别后续继续研究。
- 托盘菜单已开始从“控制台”收敛为轻量状态摘要，后续继续打磨浮窗和设置页。
- 缺少官网/README 的强 demo 图和 GIF。

## 开发路线

### Phase 0：品牌与可发布基础

目标：定名，避免后续迁移成本。

- 确定新项目名和 `.com` 域名。
- 确认 GitHub org / repo 是否改名。
- 统一应用名、CLI 名、文档名、图标文案。
- 保留旧名迁移说明，避免早期用户迷路。

完成标准：

- 新名称可注册、可备案、无明显敏感词风险。
- README、应用、CLI、安装包、GitHub 名称一致。

### Phase 1：把 Claude Code 做到极顺

目标：让第一批用户 1 分钟内装好并看到效果。

- 增加 `agentchime claude install` 或桌面端“安装 Claude Code 集成”按钮。
- 桌面端集成入口先承接 Claude Code 一键启用、状态检测和测试信号。
- 自动备份并合并 `~/.claude/settings.json`。
- 增加 `agentchime claude status`，显示是否已配置。
- 增加 `agentchime claude uninstall` 或 restore。
- 对 Stop / SessionEnd / PermissionRequest 做更多真实场景测试。
- 减少误报、重复卡片、运行中残留。

完成标准：

- 用户不需要手动复制 JSON。
- Claude waiting / completed / failed 在真实使用中稳定。

### Phase 2：托盘和浮窗体验打磨

目标：让用户愿意一直开着，愿意截图。

- 重做托盘菜单为轻量 popover：当前状态 + 最高优先级任务 + 快捷操作。
- 把集成状态和配置能力收敛到主面板/设置页，避免托盘菜单变成复杂控制台。
- 浮窗继续保持灵动岛方向，但减少杂乱按钮。
- 主面板聚焦详细列表和 History，不承担所有设置功能。
- 设置页承接通用、外观、集成、通知和高级设置，视觉方向参考现代 AI 工具的浅色设置界面。
- 增加 “Open” 主操作和更清晰的 close / hide 行为。
- 做 README 顶部 GIF / 截图。

完成标准：

- 空闲、等待、完成三种状态都好看。
- 小屏和高 DPI 下不拥挤、不截断。

### Phase 3：Codex / Gemini 基础可用

目标：覆盖更多 AI coding agent 用户，但不承诺无法做到的精准度。

- Codex CLI 先明确标注为 basic process tracking。
- 研究 Codex 是否有可稳定读取的 hook、日志、事件或 JSON 输出。
- 提供 `agentchime run --source codex-cli --title "Codex CLI" -- codex` 的更友好文档。
- Gemini CLI 先做 wrapper 和手动 emit，再寻找更精确集成方式。
- 集成状态里区分：Native hook / Basic tracking / Not configured。

完成标准：

- 用户知道每个集成的能力边界。
- 不把“基础进程追踪”包装成“精准状态识别”。

### Phase 4：公开发布

目标：获得第一批真实用户和反馈。

- 打 Windows 安装包。
- 准备 macOS 构建说明或安装包计划。
- 写清楚隐私说明：本地优先、不上传代码。
- README 顶部增加截图/GIF。
- 发布到 GitHub、V2EX、Reddit、Hacker News、X、即刻等。
- 收集 issue：安装失败、hook 失败、误报、UI 建议。

完成标准：

- 用户能从 README 到安装成功不超过 5 分钟。
- 至少有一个强 demo 能让人马上理解价值。

### Phase 5：扩展输出

目标：从桌面提醒扩展到更多“状态信号”。

优先级从高到低：

- Webhook
- Slack / Discord / Feishu / WeCom
- RGB 灯
- USB 小硬件
- Web dashboard
- Team dashboard

这些不应该进入第一版主线，除非已经有足够多用户明确需要。

## 近期优先级

接下来最值得做的 6 件事：

1. 确定新名称和域名。
2. 继续打磨托盘菜单 v3，保持轻量状态摘要，把复杂配置移入设置页。
3. 做 Claude Code 一键安装 / 检测 / 卸载。
4. 继续完善 Claude Code 真实场景稳定性。
5. 准备官网/README 的第一张强 demo 图。
6. 重新打包 Windows 安装包并做 smoke test。

## 暂缓事项

以下事情先不做，避免分散：

- 云端账号系统
- 团队管理
- 复杂规则引擎
- 硬件灯
- 付费功能
- 大型 dashboard
- 大量 agent 集成同时铺开

## 成功指标

早期不看收入，先看是否有人真的愿意装：

- GitHub stars
- README 到安装成功的转化
- Claude Code 集成成功率
- 用户是否长期打开托盘和浮窗
- 用户是否主动提 issue / feature request
- 用户是否愿意分享截图或视频

## 产品原则

- 准确比花哨重要。
- 一键安装比功能数量重要。
- 本地优先比云端扩展重要。
- 小而美比大而全重要。
- 漂亮截图本身就是增长资产。
