# Claude Code 集成

这份文档说明如何把 Claude Code hooks 接入 StateCue。

参考：[Anthropic Claude Code hooks 官方文档](https://docs.anthropic.com/en/docs/claude-code/hooks)。

## 前置条件

先启动 StateCue 桌面端：

```powershell
npm run desktop:dev
```

保持桌面端运行，Claude Code 的 hook 才能把状态发给 StateCue。

## 状态映射

v0.1 建议先使用简单映射：

| Claude Code hook | StateCue 状态 | 含义 |
| --- | --- | --- |
| `PreToolUse` | `running` | Claude 准备调用工具 |
| `Notification` | `waiting` | Claude 需要用户注意或审批 |
| `Stop` | `completed` | Claude 本轮响应完成 |

这不是最终精细版 adapter，但足够作为第一个真实集成。

## Windows PowerShell 辅助脚本

项目里已经提供脚本：

```powershell
scripts\integrations\claude-code\statecue-claude-hook.ps1
```

示例：

```powershell
powershell -ExecutionPolicy Bypass -File D:\Java\StateCue\scripts\integrations\claude-code\statecue-claude-hook.ps1 -State running -Detail "Tool use started"
```

```powershell
powershell -ExecutionPolicy Bypass -File D:\Java\StateCue\scripts\integrations\claude-code\statecue-claude-hook.ps1 -State waiting -Detail "Claude Code needs attention"
```

```powershell
powershell -ExecutionPolicy Bypass -File D:\Java\StateCue\scripts\integrations\claude-code\statecue-claude-hook.ps1 -State completed -Detail "Claude Code completed"
```

## Claude Code hooks 示例

把下面这种配置加到 Claude Code settings 里，并按你本机路径调整 `D:\\Java\\StateCue`。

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
    "PreToolUse": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "powershell -ExecutionPolicy Bypass -File D:\\Java\\StateCue\\scripts\\integrations\\claude-code\\statecue-claude-hook.ps1 -State running -Detail \"Tool use started\""
          }
        ]
      }
    ],
    "Notification": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "powershell -ExecutionPolicy Bypass -File D:\\Java\\StateCue\\scripts\\integrations\\claude-code\\statecue-claude-hook.ps1 -State waiting -Detail \"Claude Code needs attention\""
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "powershell -ExecutionPolicy Bypass -File D:\\Java\\StateCue\\scripts\\integrations\\claude-code\\statecue-claude-hook.ps1 -State completed -Detail \"Claude Code completed\""
          }
        ]
      }
    ]
  }
}
```

## macOS / Linux 辅助脚本

项目里也提供：

```sh
scripts/integrations/claude-code/statecue-claude-hook.sh
```

先加执行权限：

```sh
chmod +x scripts/integrations/claude-code/statecue-claude-hook.sh
```

hook 命令示例：

```sh
/path/to/StateCue/scripts/integrations/claude-code/statecue-claude-hook.sh waiting "Claude Code needs attention"
```

## 注意事项

- 先运行 `npm run statecue -- doctor`，确认 StateCue 本地事件服务在线。
- 当前开发阶段，辅助脚本会直接调用本地 Node CLI 脚本。
- 以后打包出正式 CLI 后，可以改成直接调用 `statecue emit`。
- Claude Code 会给 hook 命令提供 `CLAUDE_PROJECT_DIR` 环境变量；辅助脚本会默认把它作为项目路径。
- 通知已经做了去重，同一个 session 的同一种状态不会反复刷通知。
- `completed` 和 `cancelled` 会在 8 秒后自动清理。
