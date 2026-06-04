# Claude Code 集成

这份文档说明如何把 Claude Code hooks 接入 AgentChime。

参考：[Anthropic Claude Code hooks 官方文档](https://docs.anthropic.com/en/docs/claude-code/hooks)。

## 前置条件

先启动 AgentChime 桌面端：

```powershell
npm run desktop:dev
```

保持桌面端运行，Claude Code 的 hook 才能把状态发给 AgentChime。

## 状态映射

AgentChime 的 Claude Code adapter 会读取 hook stdin 中的 JSON，根据 `hook_event_name`、`session_id`、`cwd`、`tool_name`、`message` 等字段自动推断状态。

| Claude Code hook | AgentChime 状态 | 含义 |
| --- | --- | --- |
| `SessionStart` | `running` | Claude 会话开始或恢复 |
| `UserPromptSubmit` | `running` | 用户提交 prompt，Claude 开始处理 |
| `PreToolUse` | `running` | Claude 准备调用工具 |
| `PostToolUse` | `running` | 工具调用成功，Claude 可能继续处理 |
| `PostToolUseFailure` | `running` | 工具失败，但 Claude 可能会修正并继续 |
| `PermissionRequest` | `waiting` | Claude 正在等待工具权限审批 |
| `Notification` | `waiting` | Claude 需要用户注意 |
| `Elicitation` | `waiting` | MCP 工具请求用户输入 |
| `ElicitationResult` | `running` | 用户输入已返回，Claude 继续处理 |
| `Stop` | `completed` | Claude 本轮响应完成 |
| `StopFailure` | `failed` | 本轮因为 API 或运行错误结束 |
| `SessionEnd` | `completed` / `cancelled` | 会话结束；中断类 reason 会映射为取消 |

`PostToolUseFailure` 不直接标记为 `failed`，是因为 Claude Code 经常会在工具失败后继续修正命令或方案。AgentChime 只在 `StopFailure` 这类本轮真正失败的事件上标红。

## Windows PowerShell 辅助脚本

项目里已经提供脚本：

```powershell
scripts\integrations\claude-code\agentchime-claude-hook.ps1
```

手动测试示例：

```powershell
powershell -ExecutionPolicy Bypass -File D:\Java\AgentChime\scripts\integrations\claude-code\agentchime-claude-hook.ps1 -State running -Detail "Tool use started"
```

Claude Code hook 真实运行时会把事件 JSON 通过 stdin 传给脚本，所以配置里通常不需要传 `-State`。

```powershell
@'
{"session_id":"abc123","cwd":"D:\\Java\\AgentChime","hook_event_name":"PermissionRequest","tool_name":"Bash"}
'@ | powershell -ExecutionPolicy Bypass -File D:\Java\AgentChime\scripts\integrations\claude-code\agentchime-claude-hook.ps1
```

## Claude Code hooks 示例

把下面这种配置加到 Claude Code settings 里，并按你本机路径调整 `D:\\Java\\AgentChime`。

Claude Code hook 配置可以放在用户设置、项目设置或本地项目设置中，例如：

- `~/.claude/settings.json`
- `.claude/settings.json`
- `.claude/settings.local.json`

可复制模板：

- Windows：`scripts/integrations/claude-code/settings.windows.example.json`
- macOS/Linux：`scripts/integrations/claude-code/settings.posix.example.json`

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "powershell -ExecutionPolicy Bypass -File D:\\Java\\AgentChime\\scripts\\integrations\\claude-code\\agentchime-claude-hook.ps1"
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "powershell -ExecutionPolicy Bypass -File D:\\Java\\AgentChime\\scripts\\integrations\\claude-code\\agentchime-claude-hook.ps1"
          }
        ]
      }
    ],
    "PermissionRequest": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "powershell -ExecutionPolicy Bypass -File D:\\Java\\AgentChime\\scripts\\integrations\\claude-code\\agentchime-claude-hook.ps1"
          }
        ]
      }
    ],
    "Notification": [{ "hooks": [{ "type": "command", "command": "powershell -ExecutionPolicy Bypass -File D:\\Java\\AgentChime\\scripts\\integrations\\claude-code\\agentchime-claude-hook.ps1" }] }],
    "Stop": [{ "hooks": [{ "type": "command", "command": "powershell -ExecutionPolicy Bypass -File D:\\Java\\AgentChime\\scripts\\integrations\\claude-code\\agentchime-claude-hook.ps1" }] }],
    "StopFailure": [{ "hooks": [{ "type": "command", "command": "powershell -ExecutionPolicy Bypass -File D:\\Java\\AgentChime\\scripts\\integrations\\claude-code\\agentchime-claude-hook.ps1" }] }]
  }
}
```

## macOS / Linux 辅助脚本

项目里也提供：

```sh
scripts/integrations/claude-code/agentchime-claude-hook.sh
```

先加执行权限：

```sh
chmod +x scripts/integrations/claude-code/agentchime-claude-hook.sh
```

hook 命令示例：

```sh
/path/to/AgentChime/scripts/integrations/claude-code/agentchime-claude-hook.sh
```

## 注意事项

- 先运行 `npm run agentchime -- doctor`，确认 AgentChime 本地事件服务在线。
- 当前开发阶段，辅助脚本会直接调用本地 Node CLI 脚本。
- 以后打包出正式 CLI 后，可以改成直接调用 `agentchime emit`。
- Claude Code 会给 hook 命令提供 `CLAUDE_PROJECT_DIR` 环境变量；辅助脚本会默认把它作为项目路径。
- 新版 adapter 优先读取 Claude Code hook JSON 里的 `session_id` 和 `cwd`，可以区分多个 Claude 会话。
- 如果 AgentChime 没有运行，hook 会跳过上报并正常退出，避免阻塞 Claude Code 工作流。
- 通知已经做了去重，同一个 session 的同一种状态不会反复刷通知。
- `completed` 和 `cancelled` 会在 8 秒后自动清理。
