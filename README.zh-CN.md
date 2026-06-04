# AgentChime

AI agent 的状态信号工具。

AgentChime 是一个开源、本地优先的桌面状态工具，用来提醒开发者本地 AI agent 和终端任务的状态变化，例如运行中、等待输入、已完成、失败、已取消或空闲。
GitHub： https://github.com/agentchime/agentchime

English README: [README.md](README.md)

## 当前能力

- Tauri 桌面应用
- 紧凑状态面板
- 可拖动、可隐藏的置顶浮动小窗
- 灵动岛方向浮窗布局：AgentChime 状态环、当前任务、状态计数、点击内容打开、紧凑控制
- 面板和浮窗关闭时会隐藏到托盘，不会销毁窗口
- 托盘菜单
- 托盘提示会跟随当前最高优先级状态更新
- 轻量托盘菜单：当前状态、常用窗口操作、设置和退出
- 顶部集成入口：查看并选择 Claude Code / Codex CLI / Gemini CLI，区分 AgentChime hook、未配置和配置损坏；未选择时一键配置，选择后单独启用
- 主面板 UI v2：更大的浅色优先 AI 工具风格、更柔和的状态卡片、更干净的状态计数和窗口控制
- 外观页预留“界面风格”预设，并支持浅色 / 深色 / 跟随系统颜色模式
- 设置页分为通用、外观、集成、通知和高级
- 中英文切换
- 状态列表行优化：状态色文字、时间、完成标识
- 最近状态历史
- 本地事件入口
- 本地系统通知
- 设置面板：语言、通知开关、窗口控制、本地事件入口信息
- 设置面板完成控制中心式视觉收敛
- `agentchime emit`：发送状态
- `agentchime run`：包裹终端命令并自动上报生命周期
- `agentchime sessions`：读取当前状态
- `agentchime clear`：清理状态

当前 session 清理规则：

- `completed` 和 `cancelled` 会在 8 秒后自动清理。
- `waiting` 如果 10 分钟没有更新，会按过期状态自动清理。
- `running` 如果 30 分钟没有更新，会按过期状态自动清理。
- `failed` 会保留，需要手动清理。

历史视图会在内存中保留最近 50 条收到的状态事件。应用重启后会清空，也可以在历史视图中手动清空。

## 本地开发

安装依赖：

```powershell
npm install
```

启动桌面端：

```powershell
npm run desktop:dev
```

只启动 Web UI 预览：

```powershell
npm run desktop:web
```

## 常用命令

发送状态事件：

```powershell
npm run agentchime -- emit --source codex-cli --state waiting --title "Codex CLI" --detail "Waiting for approval"
```

包裹一个终端命令：

```powershell
npm run agentchime -- run -- npm test
```

包裹 Codex CLI：

```powershell
npm run agentchime -- run --source codex-cli --title "Codex CLI" -- codex
```

当前通用 wrapper 能稳定识别 `running`、`completed`、`failed`、`cancelled`，但还不能精准识别 Codex CLI 是否正在等待用户输入或审批。

Claude Code 可以使用专门的 hook adapter。它会读取 Claude hook 通过 stdin 传入的 JSON，并自动推断更精准的状态：

```powershell
npm run agentchime -- claude-hook
```

可复制的 hook 配置见 [Claude Code 集成](docs/integrations/claude-code.zh-CN.md)。

读取当前 sessions：

```powershell
npm run agentchime -- sessions
```

读取最近状态历史：

```powershell
curl.exe http://127.0.0.1:37632/history
```

清理 sessions：

```powershell
npm run agentchime -- clear
```

检查桌面端事件服务是否在线：

```powershell
npm run agentchime -- doctor
```

## 状态

| 状态 | 含义 | 默认颜色 |
| --- | --- | --- |
| `running` | 任务正在运行 | 黄色 |
| `waiting` | 等待用户输入或审批 | 黄色 / 红色强调 |
| `completed` | 成功完成 | 绿色 |
| `failed` | 失败或异常退出 | 红色 |
| `cancelled` | 被取消 | 灰色 |
| `idle` | 空闲 | 蓝灰色 |

## 文档

- [产品方向与开发路线](docs/PRODUCT_STRATEGY.zh-CN.md)
- [集成文档索引](docs/integrations/README.md)
- [Claude Code 集成](docs/integrations/claude-code.zh-CN.md)
- [Codex CLI 集成](docs/integrations/codex-cli.zh-CN.md)

## 技术方向

- Tauri 2
- React + TypeScript + Vite
- Rust 后端
- 本地 CLI
- 本地事件总线
- 插件式 agent 集成

## UI 方向

最终 UI 方向参考图：[assets/design/agentchime-final-ui-direction.png](assets/design/agentchime-final-ui-direction.png)

方向：以灵动岛风格为主，默认轻量浮窗，展开后显示紧凑 agent 状态面板。

## v0.1 原则

- 保持 MVP 小而可靠
- 本地优先
- 不急着做云功能
- 优先支持真实开发者工作流
- 先把 Claude Code / Codex CLI / Gemini CLI 等本地 agent 状态接起来

## 下一阶段重点

项目的目标不是先做大而全的云端监控平台，而是先成为开发者愿意长期挂在桌面上的本地 AI agent 状态工具。

近期优先级：

1. 确定新项目名和域名，避开 `state` 词根带来的备案/注册风险。
2. 托盘菜单已调整为更轻的状态摘要 popover；下一步把集成配置收敛到设置页。
3. 做 Claude Code 一键安装 / 检测 / 卸载，降低接入门槛。
4. 继续提升 Claude Code 真实场景识别准确性。
5. 明确 Codex CLI / Gemini CLI 的基础追踪能力边界。
6. 准备 README / 官网 demo 图和 Windows 安装包。
