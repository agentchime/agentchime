#!/usr/bin/env node

import { spawn } from "node:child_process";

const DEFAULT_ENDPOINT = "http://127.0.0.1:37632";
const VALID_STATES = new Set(["running", "waiting", "completed", "failed", "cancelled", "idle"]);
const VALID_SOURCES = new Set([
  "claude-code",
  "codex-cli",
  "gemini-cli",
  "cursor-agent",
  "custom",
]);

const [command, ...args] = process.argv.slice(2);

try {
  if (!command || command === "help" || command === "--help" || command === "-h") {
    printHelp();
    process.exit(0);
  }

  if (command === "emit") {
    if (isHelp(args)) {
      printHelp();
      process.exit(0);
    }

    await emit(parseOptions(args));
    process.exit(0);
  }

  if (command === "sessions") {
    if (isHelp(args)) {
      printHelp();
      process.exit(0);
    }

    await sessions(parseOptions(args));
    process.exit(0);
  }

  if (command === "clear") {
    if (isHelp(args)) {
      printHelp();
      process.exit(0);
    }

    await clearSessions(parseOptions(args));
    process.exit(0);
  }

  if (command === "claude-hook") {
    if (isHelp(args)) {
      printHelp();
      process.exit(0);
    }

    await claudeHook(parseOptions(args));
    process.exit(0);
  }

  if (command === "doctor") {
    if (isHelp(args)) {
      printHelp();
      process.exit(0);
    }

    const ok = await doctor(parseOptions(args));
    process.exit(ok ? 0 : 1);
  }

  if (command === "codex") {
    if (isHelp(args)) {
      printHelp();
      process.exit(0);
    }

    const exitCode = await runCommand([
      "--id",
      "codex-cli",
      "--source",
      "codex-cli",
      "--title",
      "Codex CLI",
      "--",
      "codex",
      ...args,
    ]);
    process.exit(exitCode);
  }

  if (command === "run") {
    if (isHelp(args)) {
      printHelp();
      process.exit(0);
    }

    const exitCode = await runCommand(args);
    process.exit(exitCode);
  }

  throw new Error(`Unknown command: ${command}`);
} catch (error) {
  console.error(`AgentChime: ${error.message}`);
  process.exit(1);
}

async function emit(options) {
  const state = required(options, "state");
  const source = options.source ?? "custom";
  const title = required(options, "title");
  const id = options.id ?? `${source}-${Date.now()}`;

  if (!VALID_STATES.has(state)) {
    throw new Error(`Invalid state "${state}". Use one of: ${[...VALID_STATES].join(", ")}`);
  }

  if (!VALID_SOURCES.has(source)) {
    throw new Error(`Invalid source "${source}". Use one of: ${[...VALID_SOURCES].join(", ")}`);
  }

  const event = {
    id,
    source,
    state,
    title,
    detail: options.detail,
    projectPath: options.projectPath,
  };

  const response = await fetch(`${endpoint(options)}/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  });

  await assertOk(response);
  const body = await response.json();
  console.log(`sent ${source}/${state}: ${title}`);
  console.log(`sessions: ${Array.isArray(body) ? body.length : 0}`);
}

async function sessions(options) {
  const response = await fetch(`${endpoint(options)}/sessions`);
  await assertOk(response);
  console.log(JSON.stringify(await response.json(), null, 2));
}

async function clearSessions(options) {
  const response = await fetch(`${endpoint(options)}/sessions/clear`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id: options.id }),
  });

  await assertOk(response);
  const sessions = await response.json();
  console.log(options.id ? `cleared ${options.id}` : "cleared all sessions");
  console.log(`sessions: ${Array.isArray(sessions) ? sessions.length : 0}`);
}

async function claudeHook(options) {
  const input = parseJsonInput(await readStdin());
  const event = claudeHookEvent(input, options);

  if (!event) {
    console.log("AgentChime Claude hook skipped: no Claude hook JSON");
    return;
  }

  try {
    await sendEvent(options, event);
    console.log(`sent claude-code/${event.state}: ${event.detail ?? event.title}`);
  } catch (error) {
    console.error(`AgentChime Claude hook skipped: ${error.message}`);
  }
}

async function doctor(options) {
  const target = endpoint(options);
  console.log(`AgentChime doctor`);
  console.log(`endpoint: ${target}`);
  console.log(`node: ${process.version}`);
  console.log(`platform: ${process.platform} ${process.arch}`);

  try {
    const response = await fetch(`${target}/sessions`);
    if (!response.ok) {
      console.log(`event receiver: unhealthy (${response.status})`);
      console.log(await response.text());
      return false;
    }

    const sessions = await response.json();
    console.log(`event receiver: online`);
    console.log(`sessions: ${Array.isArray(sessions) ? sessions.length : 0}`);
    return true;
  } catch (error) {
    console.log(`event receiver: offline`);
    console.log(`reason: ${error.message}`);
    console.log(`hint: start AgentChime with "npm run desktop:dev"`);
    return false;
  }
}

async function runCommand(args) {
  const { commandArgs, options } = parseRunArgs(args);

  if (commandArgs.length === 0) {
    throw new Error("Missing command after --");
  }

  const source = options.source ?? "custom";
  if (!VALID_SOURCES.has(source)) {
    throw new Error(`Invalid source "${source}". Use one of: ${[...VALID_SOURCES].join(", ")}`);
  }

  const id = options.id ?? `run-${Date.now()}`;
  const commandText = commandArgs.join(" ");
  const title = options.title ?? commandText;
  const projectPath = options.projectPath ?? process.cwd();
  let child;
  let cancelled = false;

  await sendEvent(options, {
    id,
    source,
    state: "running",
    title,
    detail: options.detail ?? `Running: ${commandText}`,
    projectPath,
  });

  let exitCode;

  try {
    exitCode = await new Promise((resolve, reject) => {
      child = spawn(commandArgs[0], commandArgs.slice(1), {
        cwd: projectPath,
        shell: process.platform === "win32",
        stdio: "inherit",
      });

      const forwardSignal = (signal) => {
        cancelled = true;
        child?.kill(signal);
      };

      process.once("SIGINT", forwardSignal);
      process.once("SIGTERM", forwardSignal);

      child.once("error", reject);
      child.once("close", (code, signal) => {
        process.removeListener("SIGINT", forwardSignal);
        process.removeListener("SIGTERM", forwardSignal);

        if (cancelled || signal) {
          resolve(130);
          return;
        }

        resolve(code ?? 1);
      });
    });
  } catch (error) {
    await sendEvent(options, {
      id,
      source,
      state: "failed",
      title,
      detail: `Failed to start: ${error.message}`,
      projectPath,
    });
    throw error;
  }

  if (cancelled || exitCode === 130) {
    await sendEvent(options, {
      id,
      source,
      state: "cancelled",
      title,
      detail: `Cancelled: ${commandText}`,
      projectPath,
    });
    return 130;
  }

  if (exitCode === 0) {
    await sendEvent(options, {
      id,
      source,
      state: "completed",
      title,
      detail: `Completed: ${commandText}`,
      projectPath,
    });
    return 0;
  }

  await sendEvent(options, {
    id,
    source,
    state: "failed",
    title,
    detail: `Failed with exit code ${exitCode}: ${commandText}`,
    projectPath,
  });
  return exitCode;
}

function parseOptions(args) {
  const options = {};

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (!arg.startsWith("--")) {
      throw new Error(`Unexpected argument: ${arg}`);
    }

    const key = toCamelCase(arg.slice(2));
    const value = args[index + 1];

    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for ${arg}`);
    }

    options[key] = value;
    index += 1;
  }

  return options;
}

function isHelp(args) {
  return args.includes("--help") || args.includes("-h");
}

function parseRunArgs(args) {
  const separatorIndex = args.indexOf("--");

  if (separatorIndex === -1) {
    return {
      options: parseOptions(args),
      commandArgs: [],
    };
  }

  return {
    options: parseOptions(args.slice(0, separatorIndex)),
    commandArgs: args.slice(separatorIndex + 1),
  };
}

async function sendEvent(options, event) {
  const response = await fetch(`${endpoint(options)}/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  });

  await assertOk(response);
}

function claudeHookEvent(input, options) {
  const hookEventName = stringValue(input.hook_event_name ?? input.hookEventName);
  if (!hookEventName && !options.state && !options.fallbackState) {
    return null;
  }

  const sessionId = options.id ?? claudeSessionId(input);
  const projectPath =
    options.projectPath ??
    stringValue(input.cwd) ??
    stringValue(input.project_dir ?? input.projectDir) ??
    process.env.CLAUDE_PROJECT_DIR ??
    process.cwd();
  const title = options.title ?? "Claude Code";
  const mapped = mapClaudeHookState(hookEventName, input);
  const state = options.state ?? (hookEventName ? mapped.state : options.fallbackState ?? mapped.state);

  if (!VALID_STATES.has(state)) {
    throw new Error(`Invalid Claude hook state "${state}".`);
  }

  return {
    id: sessionId,
    source: "claude-code",
    state,
    title,
    detail: options.detail ?? options.fallbackDetail ?? mapped.detail,
    projectPath,
  };
}

function claudeSessionId(input) {
  const rawSessionId =
    stringValue(input.session_id ?? input.sessionId) ??
    process.env.CLAUDE_SESSION_ID ??
    "claude-code";

  if (rawSessionId === "claude-code") {
    return rawSessionId;
  }

  return `claude-code-${rawSessionId.replace(/[^a-zA-Z0-9_.-]/g, "-").slice(0, 80)}`;
}

function mapClaudeHookState(hookEventName, input) {
  const toolName = stringValue(input.tool_name ?? input.toolName);
  const message = stringValue(input.message ?? input.notification ?? input.reason);
  const stopReason = stringValue(input.reason ?? input.stop_reason ?? input.stopReason);

  switch (hookEventName) {
    case "SessionStart":
      return { state: "running", detail: "Claude Code session started" };
    case "UserPromptSubmit":
      return { state: "running", detail: "User prompt submitted" };
    case "PreToolUse":
      return { state: "running", detail: toolName ? `Using ${toolName}` : "Tool use started" };
    case "PostToolUse":
      return { state: "running", detail: toolName ? `Finished ${toolName}` : "Tool use finished" };
    case "PostToolUseFailure":
      return { state: "running", detail: toolName ? `${toolName} failed; Claude is recovering` : "Tool failed; Claude is recovering" };
    case "PostToolBatch":
      return { state: "running", detail: "Tool batch finished" };
    case "PermissionRequest":
      return { state: "waiting", detail: toolName ? `Waiting for permission: ${toolName}` : "Waiting for permission" };
    case "PermissionDenied":
      return { state: "waiting", detail: toolName ? `Permission denied: ${toolName}` : "Permission denied" };
    case "Notification":
      return { state: "waiting", detail: message ?? "Claude Code needs attention" };
    case "Elicitation":
      return { state: "waiting", detail: message ?? "Claude Code is asking for input" };
    case "ElicitationResult":
      return { state: "running", detail: "User input received" };
    case "SubagentStart":
    case "TaskCreated":
      return { state: "running", detail: "Subagent task started" };
    case "SubagentStop":
    case "TaskCompleted":
      return { state: "running", detail: "Subagent task completed" };
    case "Stop":
      return { state: "completed", detail: stopReason ? `Completed: ${stopReason}` : "Claude Code completed" };
    case "StopFailure":
      return { state: "failed", detail: stopReason ? `Failed: ${stopReason}` : "Claude Code failed" };
    case "SessionEnd":
      if (stopReason && /cancel|interrupt|abort/i.test(stopReason)) {
        return { state: "cancelled", detail: `Session ended: ${stopReason}` };
      }
      return { state: "completed", detail: stopReason ? `Session ended: ${stopReason}` : "Session ended" };
    case "TeammateIdle":
      return { state: "idle", detail: "Claude Code is idle" };
    default:
      return { state: "running", detail: hookEventName ? `Claude hook: ${hookEventName}` : "Claude Code activity" };
  }
}

function parseJsonInput(input) {
  if (!input.trim()) {
    return {};
  }

  try {
    const parsed = JSON.parse(input);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function readStdin() {
  if (process.stdin.isTTY) {
    return "";
  }

  let data = "";
  process.stdin.setEncoding("utf8");

  for await (const chunk of process.stdin) {
    data += chunk;
  }

  return data;
}

function stringValue(value) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function endpoint(options) {
  return options.endpoint ?? DEFAULT_ENDPOINT;
}

function required(options, key) {
  const value = options[key];

  if (!value) {
    throw new Error(`Missing required option --${toKebabCase(key)}`);
  }

  return value;
}

async function assertOk(response) {
  if (response.ok) {
    return;
  }

  const text = await response.text();
  throw new Error(`request failed (${response.status}): ${text}`);
}

function toCamelCase(value) {
  return value.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
}

function toKebabCase(value) {
  return value.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
}

function printHelp() {
  console.log(`AgentChime CLI

Usage:
  agentchime emit --state <state> --title <title> [options]
  agentchime claude-hook [options]
  agentchime codex [codex args...]
  agentchime run [options] -- <command> [args...]
  agentchime sessions
  agentchime clear [--id <id>]
  agentchime doctor

Commands:
  emit       Send a local status event to the running AgentChime desktop app
  claude-hook Read Claude Code hook JSON from stdin and report an inferred status
  codex      Start Codex CLI through AgentChime tracking
  run        Run a command and report running/completed/failed/cancelled states
  sessions   Print current sessions from the local AgentChime event receiver
  clear      Clear all sessions or a single session by id
  doctor     Check whether the local AgentChime event receiver is reachable

Emit options:
  --id <id>                    Stable session id. Defaults to <source>-<timestamp>
  --source <source>            claude-code | codex-cli | gemini-cli | cursor-agent | custom
  --state <state>              running | waiting | completed | failed | cancelled | idle
  --title <title>              Display title
  --detail <detail>            Display detail
  --project-path <path>        Local project path
  --endpoint <url>             Defaults to ${DEFAULT_ENDPOINT}

Clear options:
  --id <id>                    Clear a single session. Omit to clear all sessions
  --endpoint <url>             Defaults to ${DEFAULT_ENDPOINT}

Doctor options:
  --endpoint <url>             Defaults to ${DEFAULT_ENDPOINT}

Claude hook options:
  --id <id>                    Override the session id inferred from Claude Code input
  --title <title>              Display title. Defaults to Claude Code
  --state <state>              Override inferred state
  --detail <detail>            Override inferred detail
  --fallback-state <state>     State used when no hook JSON is provided
  --fallback-detail <detail>   Detail used when no hook JSON is provided
  --project-path <path>        Override project path
  --endpoint <url>             Defaults to ${DEFAULT_ENDPOINT}

Run options:
  --id <id>                    Stable session id. Defaults to run-<timestamp>
  --source <source>            Defaults to custom
  --title <title>              Display title. Defaults to the command text
  --detail <detail>            Detail used for the running event
  --project-path <path>        Local project path. Defaults to current directory
  --endpoint <url>             Defaults to ${DEFAULT_ENDPOINT}

Examples:
  agentchime emit --source codex-cli --state waiting --title "Codex CLI" --detail "Waiting for approval"
  agentchime claude-hook
  agentchime codex
  agentchime emit --id build-1 --source custom --state completed --title "npm run build"
  agentchime run -- npm test
  agentchime run --source codex-cli --title "Codex CLI" -- codex
  agentchime sessions
  agentchime clear
  agentchime clear --id run-1
  agentchime doctor
`);
}
