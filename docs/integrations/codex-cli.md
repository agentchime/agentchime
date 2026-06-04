# OpenAI Codex CLI Integration

AgentChime currently supports Codex CLI through the generic command wrapper.

## Basic Usage

Start the AgentChime desktop app:

```powershell
npm run desktop:dev
```

Check that the local event receiver is online:

```powershell
npm run agentchime -- doctor
```

Run Codex through AgentChime:

```powershell
npm run agentchime -- run --source codex-cli --title "Codex CLI" -- codex
```

After enabling Codex from the desktop Integrations page, AgentChime also writes a local wrapper:

```powershell
%USERPROFILE%\.agentchime\bin\agentchime-codex.cmd
```

Use it to start Codex with AgentChime lifecycle tracking:

```powershell
%USERPROFILE%\.agentchime\bin\agentchime-codex.cmd
```

For repository-local usage, the CLI also provides a shorter command:

```powershell
npm run agentchime -- codex
```

You can also give the session a stable id:

```powershell
npm run agentchime -- run --id codex-main --source codex-cli --title "Codex CLI" -- codex
```

This reports:

| Process event | AgentChime state |
| --- | --- |
| Codex process starts | `running` |
| Codex exits with code `0` | `completed` |
| Codex exits with non-zero code | `failed` |
| User interrupts with Ctrl+C | `cancelled` |

## Current Limitation

The generic wrapper cannot precisely detect when Codex is waiting for user input. It can only reliably detect process lifecycle states.

Future Codex-specific adapters may use official hooks, structured output, or terminal output parsing if Codex exposes a stable signal for waiting/approval states.

Codex sessions that are already running inside the Codex desktop app are not automatically
visible to AgentChime unless they explicitly emit events. The wrapper only works when Codex
itself is launched through `agentchime run`.

## Project Dogfooding Bridge

For this repository, `AGENTS.md` asks Codex agents to emit a stable `codex-current`
session while working if the local AgentChime receiver is online:

```powershell
npm run agentchime -- emit --id codex-current --source codex-cli --state running --title "Codex CLI" --detail "Working on AgentChime"
```

This helps test AgentChime while developing AgentChime, but it is still an explicit bridge rather
than a general automatic Codex adapter.

## Cleanup Behavior

If Codex is closed or interrupted cleanly through the wrapper, AgentChime reports `cancelled`.

If a session gets stuck because a terminal is closed unexpectedly, AgentChime treats stale
sessions conservatively:

- `waiting` clears after 10 minutes without updates.
- `running` clears after 30 minutes without updates.
- `failed` stays visible until cleared manually.
