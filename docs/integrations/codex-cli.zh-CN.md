# OpenAI Codex CLI 集成

当前 StateCue 通过通用命令 wrapper 支持 Codex CLI。

## 基础用法

启动 StateCue 桌面端：

```powershell
npm run desktop:dev
```

确认本地事件服务在线：

```powershell
npm run statecue -- doctor
```

通过 StateCue 启动 Codex：

```powershell
npm run statecue -- run --source codex-cli --title "Codex CLI" -- codex
```

也可以指定一个稳定的 session id：

```powershell
npm run statecue -- run --id codex-main --source codex-cli --title "Codex CLI" -- codex
```

它会自动上报：

| 进程事件 | StateCue 状态 |
| --- | --- |
| Codex 进程启动 | `running` |
| Codex 以退出码 `0` 结束 | `completed` |
| Codex 以非零退出码结束 | `failed` |
| 用户 Ctrl+C 中断 | `cancelled` |

## 当前限制

通用 wrapper 暂时不能精准识别 Codex 是否正在等待用户输入。它目前只能稳定识别进程生命周期状态。

后续如果 Codex CLI 提供稳定 hooks、结构化输出或可解析的等待/审批信号，可以继续做 Codex 专用 adapter。

已经在 Codex 桌面应用里运行中的会话，不会自动出现在 StateCue 里，除非它主动发送事件。wrapper 只在通过 `statecue run` 启动 Codex 时生效。

## 项目内自测桥接

为了在开发 StateCue 时自测 StateCue，本仓库的 `AGENTS.md` 会要求 Codex agent 在本地 StateCue 事件服务在线时，使用稳定的 `codex-current` session 主动上报状态：

```powershell
npm run statecue -- emit --id codex-current --source codex-cli --state running --title "Codex CLI" --detail "Working on StateCue"
```

这能让当前项目里的 Codex 工作状态显示到 StateCue，但它仍然是一个显式桥接方案，不等于通用的 Codex 自动集成。

## 清理规则

如果 Codex 是通过 wrapper 正常关闭或 Ctrl+C 中断，StateCue 会上报 `cancelled`。

如果终端被意外关闭，导致状态没有收到结束事件，StateCue 会按过期状态保守清理：

- `waiting` 10 分钟没有更新后自动清理。
- `running` 30 分钟没有更新后自动清理。
- `failed` 会保留，需要手动清理。
