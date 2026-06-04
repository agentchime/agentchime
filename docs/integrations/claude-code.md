# Claude Code Integration

This guide shows how to connect Claude Code hooks to AgentChime during local development.

Reference: [Anthropic Claude Code hooks documentation](https://docs.anthropic.com/en/docs/claude-code/hooks).

## Prerequisites

Start the AgentChime desktop app:

```powershell
npm run desktop:dev
```

Keep it running while Claude Code sends hook events.

## State Mapping

AgentChime's Claude Code adapter reads the hook JSON from stdin and infers status from fields such as `hook_event_name`, `session_id`, `cwd`, `tool_name`, and `message`.

| Claude Code hook | AgentChime state | Meaning |
| --- | --- | --- |
| `SessionStart` | `running` | Claude session started or resumed |
| `UserPromptSubmit` | `running` | User submitted a prompt and Claude started working |
| `PreToolUse` | `running` | Claude is about to use a tool |
| `PostToolUse` | `running` | Tool use finished and Claude may continue working |
| `PostToolUseFailure` | `running` | Tool use failed but Claude may recover |
| `PermissionRequest` | `waiting` | Claude is waiting for tool approval |
| `Notification` | `waiting` | Claude needs user attention |
| `Elicitation` | `waiting` | An MCP tool is asking for user input |
| `ElicitationResult` | `running` | User input was received and Claude continues working |
| `Stop` | `completed` | Claude finished the response |
| `StopFailure` | `failed` | Claude failed because of an API or runtime error |
| `SessionEnd` | `completed` / `cancelled` | Session ended; interrupt-like reasons map to cancelled |

`PostToolUseFailure` is not marked as `failed` because Claude Code often recovers from a failed command or tool call. AgentChime only marks `StopFailure` as failed.

## Windows PowerShell Helper

AgentChime includes a helper script:

```powershell
scripts\integrations\claude-code\agentchime-claude-hook.ps1
```

Manual fallback example:

```powershell
powershell -ExecutionPolicy Bypass -File D:\Java\AgentChime\scripts\integrations\claude-code\agentchime-claude-hook.ps1 -State running -Detail "Tool use started"
```

In real Claude Code hooks, Claude passes event JSON through stdin, so the settings command usually does not need `-State`.

```powershell
@'
{"session_id":"abc123","cwd":"D:\\Java\\AgentChime","hook_event_name":"PermissionRequest","tool_name":"Bash"}
'@ | powershell -ExecutionPolicy Bypass -File D:\Java\AgentChime\scripts\integrations\claude-code\agentchime-claude-hook.ps1
```

## Example Claude Code Hooks

Add hook commands to your Claude Code settings using the hook events your workflow needs.

Claude Code hook settings can be placed in user settings, project settings, or local project settings such as:

- `~/.claude/settings.json`
- `.claude/settings.json`
- `.claude/settings.local.json`

Ready-to-copy templates:

- Windows: `scripts/integrations/claude-code/settings.windows.example.json`
- macOS/Linux: `scripts/integrations/claude-code/settings.posix.example.json`

Example shape:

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

## macOS / Linux Helper

AgentChime also includes:

```sh
scripts/integrations/claude-code/agentchime-claude-hook.sh
```

Make it executable:

```sh
chmod +x scripts/integrations/claude-code/agentchime-claude-hook.sh
```

Example hook command:

```sh
/path/to/AgentChime/scripts/integrations/claude-code/agentchime-claude-hook.sh
```

## Notes

- Run `npm run agentchime -- doctor` first to confirm the AgentChime event receiver is online.
- During development, the helper calls the local Node CLI script directly.
- After AgentChime has a packaged CLI, the helper can call `agentchime emit` directly.
- Claude Code provides `CLAUDE_PROJECT_DIR` to hook commands; the helper uses it as the default project path.
- The adapter prefers `session_id` and `cwd` from Claude Code hook JSON, so multiple Claude Code sessions can be tracked separately.
- If AgentChime is not running, the hook skips reporting and exits successfully to avoid blocking Claude Code.
- Notifications are deduplicated by session id and state, so repeated `waiting` events for the same session should not keep spamming notifications.
- `completed` and `cancelled` sessions auto-clear after 8 seconds.
