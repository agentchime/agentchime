# AgentChime Project Context

AgentChime is an open-source project for AI agent status notifications.

## Product idea

AgentChime helps developers know when local AI agents and terminal tasks change state.

Target tools include:
- Claude Code
- OpenAI Codex CLI
- Gemini CLI
- Cursor Agent
- other terminal-based AI agents

## Core states

AgentChime should track and display states such as:

- Running
- Waiting for user input
- Completed
- Failed
- Cancelled

## MVP goal

The first version should focus on a desktop status tool:

- Tray indicator
- Floating desktop status widget
- Local desktop notification
- Simple status colors:
  - Yellow: running or waiting
  - Green: completed
  - Red: failed
  - Blue/gray: idle

Hardware support such as USB RGB lights should be planned for later, but not required in v0.1.

## Product positioning

AgentChime is not just a light tool. It should be designed as:

> Status signals for AI agents.

Future outputs may include:

- Desktop notifications
- RGB lights
- USB hardware
- Webhooks
- Slack / Discord / Feishu / WeCom
- Web dashboard

## Technical direction

Prefer a clean, cross-platform desktop architecture.

Consider:
- Tauri + React + TypeScript
- local CLI watcher
- local event bus
- plugin-style integrations

The first version should be simple, reliable, and easy for developers to run locally.

## Development principles

- Keep the MVP small.
- Do not overbuild cloud features in v0.1.
- Prioritize local-first behavior.
- Make the project open-source friendly.
- Use clear names and readable code.
- Add README documentation early.

## AgentChime dogfooding

When working on this repository from Codex, prefer reporting the current Codex session to the local AgentChime receiver if it is running:

- At the start of meaningful work, emit a `running` event with id `codex-current`.
- When blocked and waiting for user input, emit a `waiting` event.
- When the work is finished, emit a `completed` event.
- If the work fails or is cancelled, emit `failed` or `cancelled`.

Example:

```powershell
npm run agentchime -- emit --id codex-current --source codex-cli --state running --title "Codex CLI" --detail "Working on AgentChime"
```

This is a project-local bridge for dogfooding AgentChime. It is not yet a general automatic Codex integration.
