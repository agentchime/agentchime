# AgentChime

Status signals for AI agents.

中文说明: [README.zh-CN.md](README.zh-CN.md)

AgentChime is an open-source, local-first desktop status tool for AI agents and terminal tasks. It helps developers know when their local agents are running, waiting for input, completed, failed, cancelled, or idle without staring at a terminal all day.

GitHub: https://github.com/agentchime/agentchime

## Why

Modern AI coding agents can run for minutes, call tools, ask for approval, fail, or finish while you are focused somewhere else. AgentChime turns those invisible terminal states into clear signals.

The first version focuses on local desktop feedback:

- Tray indicator
- Floating desktop status widget with drag and hide controls
- Dynamic-island-inspired widget layout with AgentChime status ring, status counts, click-to-open content, and compact controls
- Panel and widget close actions hide windows instead of destroying them
- Local desktop notifications
- Tray tooltip reflects the current highest-priority status
- Lightweight tray popover for current status, common window actions, settings, and quit
- Header integrations entry for selecting Claude Code / Codex CLI / Gemini CLI, AgentChime hook / invalid config detection, one-click configure when nothing is selected, and per-agent enable
- Main panel UI v2: larger light-first AI-tool styling, softer cards, refined status counts, and cleaner window controls
- Appearance settings reserve interface style presets and support light/dark/system color modes
- Settings panel with General, Appearance, Integrations, Notifications, and Advanced sections
- Refined settings control-center layout
- Simple status colors
- Multiple agent/session status list
- Recent status history view
- Refined agent rows with state-colored labels, timestamps, and completion markers

Hardware outputs such as RGB lights are interesting, but they are planned for later instead of v0.1.

## Core States

| State | Meaning | Color |
| --- | --- | --- |
| `running` | Agent or task is actively working | Yellow |
| `waiting` | Agent is blocked and needs user input or approval | Yellow / red accent |
| `completed` | Task finished successfully | Green |
| `failed` | Task failed or exited with an error | Red |
| `cancelled` | Task was cancelled by the user or system | Gray |
| `idle` | Nothing is currently active | Blue / gray |

## Target Integrations

AgentChime is designed to support terminal-based AI tools such as:

- Claude Code
- OpenAI Codex CLI
- Gemini CLI
- Cursor Agent
- Other local CLI agents and long-running terminal tasks

The integration layer should stay plugin-friendly so new tools can be added without rewriting the desktop app.

Integration docs:

- Product direction and roadmap: [中文](docs/PRODUCT_STRATEGY.zh-CN.md)
- [Integrations index](docs/integrations/README.md)
- [Claude Code](docs/integrations/claude-code.md)
- [Claude Code 中文](docs/integrations/claude-code.zh-CN.md)
- [OpenAI Codex CLI](docs/integrations/codex-cli.md)
- [OpenAI Codex CLI 中文](docs/integrations/codex-cli.zh-CN.md)

## MVP Scope

For v0.1, keep the product small and reliable:

- A cross-platform desktop app
- Tray status indicator
- Floating status widget
- Local desktop notification on important state changes
- Local event model for agent status updates
- Initial watcher/integration for one or more CLI agents
- Clear README and contributor-friendly project structure

Out of scope for v0.1:

- Cloud sync
- User accounts
- Hosted dashboard
- Hardware RGB integrations
- Slack, Discord, Feishu, WeCom, or webhook outputs

## Product Direction

AgentChime should feel like a status signal system, not only a notification script.

The preferred early UI direction is a lightweight floating widget inspired by a dynamic island, with an optional expanded view for multiple agents and sessions. The default experience should be calm, glanceable, and local-first.

Final UI direction reference: [assets/design/agentchime-final-ui-direction.png](assets/design/agentchime-final-ui-direction.png)

Future outputs may include:

- RGB lights
- USB hardware
- Webhooks
- Slack / Discord / Feishu / WeCom
- Web dashboard

## Technical Direction

The current preferred architecture:

- Tauri for the desktop shell
- React + TypeScript for the UI
- Local CLI watcher process
- Local event bus for status changes
- Plugin-style integrations
- Local notification adapter
- Later: output adapters for hardware and remote services

## Local Development

Prerequisites:

- Node.js
- npm
- Rust and Cargo
- Microsoft C++ Build Tools on Windows
- Microsoft Edge WebView2 Runtime on Windows

Install dependencies:

```powershell
npm install
```

Run the desktop app:

```powershell
npm run desktop:dev
```

Run only the web UI preview:

```powershell
npm run desktop:web
```

Send a local status event while the desktop app is running:

```powershell
curl.exe -X POST http://127.0.0.1:37632/events `
  -H "Content-Type: application/json" `
  -d "{\"id\":\"codex-1\",\"source\":\"codex-cli\",\"state\":\"waiting\",\"title\":\"Codex CLI\",\"detail\":\"Waiting for approval\"}"
```

Read current sessions from the local event receiver:

```powershell
curl.exe http://127.0.0.1:37632/sessions
```

Read recent status history from the local event receiver:

```powershell
curl.exe http://127.0.0.1:37632/history
```

Send an event with the local development CLI:

```powershell
npm run agentchime -- emit --source codex-cli --state waiting --title "Codex CLI" --detail "Waiting for approval"
```

The desktop app shows local notifications for `waiting`, `completed`, and `failed` events.
Notification categories can be enabled or disabled from the settings panel.

Session cleanup behavior:

- `completed` and `cancelled` sessions are cleared after 8 seconds.
- `waiting` sessions are treated as stale and cleared after 10 minutes without updates.
- `running` sessions are treated as stale and cleared after 30 minutes without updates.
- `failed` sessions stay visible until cleared manually.

The history view keeps the latest 50 received status events in memory. It is cleared when the app restarts or when the history view is cleared manually.

Read sessions with the local development CLI:

```powershell
npm run agentchime -- sessions
```

Clear sessions:

```powershell
npm run agentchime -- clear
npm run agentchime -- clear --id run-1
```

Check whether the desktop event receiver is online:

```powershell
npm run agentchime -- doctor
```

Run a command and report its lifecycle:

```powershell
npm run agentchime -- run -- npm test
```

The `run` command sends:

- `running` when the process starts
- `completed` when it exits with code `0`
- `failed` when it exits with a non-zero code
- `cancelled` when interrupted

You can also provide metadata:

```powershell
npm run agentchime -- run --source codex-cli --title "Codex CLI" -- codex
```

The generic wrapper reports process lifecycle states only. It can detect `running`,
`completed`, `failed`, and `cancelled`, but it cannot yet precisely detect when
Codex CLI is waiting for approval or user input.

Claude Code hooks can use the dedicated adapter, which reads Claude hook JSON
from stdin and infers more precise states:

```powershell
npm run agentchime -- claude-hook
```

See [Claude Code integration](docs/integrations/claude-code.md) for ready-to-copy hook settings.

Possible event shape:

```ts
type AgentState =
  | "running"
  | "waiting"
  | "completed"
  | "failed"
  | "cancelled"
  | "idle";

type AgentStatusEvent = {
  id: string;
  source: "claude-code" | "codex-cli" | "gemini-cli" | "cursor-agent" | "custom";
  state: AgentState;
  title: string;
  detail?: string;
  projectPath?: string;
  startedAt?: string;
  updatedAt: string;
};
```

## Roadmap

Integration docs are available in [docs/integrations](docs/integrations/README.md).

The near-term goal is not to become a large cloud monitoring platform. The project should first become a polished local desktop status tool that AI coding agent users want to keep running.

### v0.1

- Scaffold desktop app
- Define shared status event model
- Build tray indicator
- Build floating desktop widget
- Add local desktop notifications
- Add local status history
- Add first CLI watcher/integration
- Document local development workflow

### Next

- Finalize the new product name and domain.
- Tray menu v3 is now a lighter status-summary popover; next, move integration setup into Settings.
- Add one-click Claude Code integration install / status / uninstall.
- Keep improving Claude Code real-world state accuracy.
- Clearly label Codex CLI and Gemini CLI as basic tracking until better native signals exist.
- Prepare strong README / website demo screenshots and Windows installer smoke tests.

### Later

- More agent integrations
- Rule-based notification preferences
- Webhook output
- RGB light output
- Hardware device support
- Team dashboard

## Development Principles

- Keep the MVP small.
- Prioritize local-first behavior.
- Avoid cloud features in v0.1.
- Prefer clear names and readable code.
- Make the project easy for developers to run locally.
- Design for extension, but do not overbuild too early.

## License

MIT.
