# Claude Code Integration

This guide shows how to connect Claude Code hooks to StateCue during local development.

Reference: [Anthropic Claude Code hooks documentation](https://docs.anthropic.com/en/docs/claude-code/hooks).

## Prerequisites

Start the StateCue desktop app:

```powershell
npm run desktop:dev
```

Keep it running while Claude Code sends hook events.

## State Mapping

Recommended first mapping:

| Claude Code hook | StateCue state | Meaning |
| --- | --- | --- |
| `PreToolUse` | `running` | Claude is about to use a tool |
| `Notification` | `waiting` | Claude needs attention or approval |
| `Stop` | `completed` | Claude finished the response |

This is intentionally simple for v0.1. More precise adapters can be added later.

## Windows PowerShell Helper

StateCue includes a helper script:

```powershell
scripts\integrations\claude-code\statecue-claude-hook.ps1
```

Examples:

```powershell
powershell -ExecutionPolicy Bypass -File D:\Java\StateCue\scripts\integrations\claude-code\statecue-claude-hook.ps1 -State running -Detail "Tool use started"
```

```powershell
powershell -ExecutionPolicy Bypass -File D:\Java\StateCue\scripts\integrations\claude-code\statecue-claude-hook.ps1 -State waiting -Detail "Claude Code needs attention"
```

```powershell
powershell -ExecutionPolicy Bypass -File D:\Java\StateCue\scripts\integrations\claude-code\statecue-claude-hook.ps1 -State completed -Detail "Claude Code completed"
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

## macOS / Linux Helper

StateCue also includes:

```sh
scripts/integrations/claude-code/statecue-claude-hook.sh
```

Make it executable:

```sh
chmod +x scripts/integrations/claude-code/statecue-claude-hook.sh
```

Example hook command:

```sh
/path/to/StateCue/scripts/integrations/claude-code/statecue-claude-hook.sh waiting "Claude Code needs attention"
```

## Notes

- Run `npm run statecue -- doctor` first to confirm the StateCue event receiver is online.
- During development, the helper calls the local Node CLI script directly.
- After StateCue has a packaged CLI, the helper can call `statecue emit` directly.
- Claude Code provides `CLAUDE_PROJECT_DIR` to hook commands; the helper uses it as the default project path.
- Notifications are deduplicated by session id and state, so repeated `waiting` events for the same session should not keep spamming notifications.
- `completed` and `cancelled` sessions auto-clear after 8 seconds.
