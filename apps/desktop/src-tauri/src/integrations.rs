use serde::Serialize;
use serde_json::{json, Value};
use std::{env, fs, path::PathBuf, process::Command};

const CLAUDE_HOOK_SCRIPT: &str = r#"
param(
  [ValidateSet("running", "waiting", "completed", "failed", "cancelled", "idle")]
  [string]$State = "",
  [string]$Title = "Claude Code",
  [string]$Detail = "",
  [string]$SessionId = "claude-code",
  [string]$ProjectPath = "",
  [string]$Endpoint = "http://127.0.0.1:37632"
)

$ErrorActionPreference = "SilentlyContinue"

function Get-StringValue {
  param($Value)
  if ($null -ne $Value -and -not [string]::IsNullOrWhiteSpace([string]$Value)) {
    return [string]$Value
  }
  return $null
}

function Get-InputJson {
  if ([Console]::IsInputRedirected) {
    $inputText = [Console]::In.ReadToEnd()
    if (-not [string]::IsNullOrWhiteSpace($inputText)) {
      try {
        return $inputText | ConvertFrom-Json
      } catch {
        return $null
      }
    }
  }
  return $null
}

function Get-MappedState {
  param([string]$HookEventName)
  switch ($HookEventName) {
    "Notification" { return "waiting" }
    "PermissionRequest" { return "waiting" }
    "PermissionDenied" { return "waiting" }
    "Elicitation" { return "waiting" }
    "Stop" { return "completed" }
    "StopFailure" { return "failed" }
    "SessionEnd" { return "completed" }
    default { return "running" }
  }
}

function Get-MappedDetail {
  param($HookInput, [string]$HookEventName)
  $toolName = Get-StringValue ($HookInput.tool_name)
  if (-not $toolName) { $toolName = Get-StringValue ($HookInput.toolName) }
  $message = Get-StringValue ($HookInput.message)
  if (-not $message) { $message = Get-StringValue ($HookInput.notification) }
  if (-not $message) { $message = Get-StringValue ($HookInput.reason) }

  switch ($HookEventName) {
    "SessionStart" { return "Claude Code session started" }
    "UserPromptSubmit" { return "User prompt submitted" }
    "PreToolUse" { if ($toolName) { return "Using $toolName" }; return "Tool use started" }
    "PostToolUse" { if ($toolName) { return "Finished $toolName" }; return "Tool use finished" }
    "PostToolUseFailure" { if ($toolName) { return "$toolName failed; Claude is recovering" }; return "Tool failed; Claude is recovering" }
    "PermissionRequest" { if ($toolName) { return "Waiting for permission: $toolName" }; return "Waiting for permission" }
    "Notification" { if ($message) { return $message }; return "Claude Code needs attention" }
    "Elicitation" { if ($message) { return $message }; return "Claude Code is asking for input" }
    "Stop" { return "Claude Code completed" }
    "StopFailure" { return "Claude Code failed" }
    "SessionEnd" { return "Claude Code session ended" }
    default { if ($HookEventName) { return "Claude hook: $HookEventName" }; return "Claude Code activity" }
  }
}

$hookInput = Get-InputJson
$hookEventName = $null
if ($hookInput) {
  $hookEventName = Get-StringValue ($hookInput.hook_event_name)
  if (-not $hookEventName) { $hookEventName = Get-StringValue ($hookInput.hookEventName) }
}

if ([string]::IsNullOrWhiteSpace($State)) {
  $State = Get-MappedState $hookEventName
}

if ([string]::IsNullOrWhiteSpace($Detail)) {
  $Detail = Get-MappedDetail $hookInput $hookEventName
}

if ($hookInput) {
  $rawSessionId = Get-StringValue ($hookInput.session_id)
  if (-not $rawSessionId) { $rawSessionId = Get-StringValue ($hookInput.sessionId) }
  if ($rawSessionId) {
    $safeSessionId = ($rawSessionId -replace '[^a-zA-Z0-9_.-]', '-')
    $SessionId = "claude-code-$safeSessionId"
  }

  if ([string]::IsNullOrWhiteSpace($ProjectPath)) {
    $ProjectPath = Get-StringValue ($hookInput.cwd)
    if (-not $ProjectPath) { $ProjectPath = Get-StringValue ($hookInput.project_dir) }
    if (-not $ProjectPath) { $ProjectPath = Get-StringValue ($hookInput.projectDir) }
  }
}

if ([string]::IsNullOrWhiteSpace($ProjectPath)) {
  if (-not [string]::IsNullOrWhiteSpace($env:CLAUDE_PROJECT_DIR)) {
    $ProjectPath = $env:CLAUDE_PROJECT_DIR
  } else {
    $ProjectPath = (Get-Location).Path
  }
}

$body = @{
  id = $SessionId
  source = "claude-code"
  state = $State
  title = $Title
  detail = $Detail
  projectPath = $ProjectPath
} | ConvertTo-Json -Depth 4

try {
  Invoke-RestMethod -Uri "$Endpoint/events" -Method Post -ContentType "application/json" -Body $body -TimeoutSec 2 | Out-Null
} catch {
  # AgentChime may not be running. Claude Code hooks must never block the user.
}

exit 0
"#;

const CODEX_WRAPPER_PS1: &str = r#"
param([Parameter(ValueFromRemainingArguments=$true)][string[]]$Args)

$endpoint = "http://127.0.0.1:37632"
$projectPath = (Get-Location).Path
$codexCommand = if ([string]::IsNullOrWhiteSpace($env:AGENTCHIME_CODEX_COMMAND)) { "codex" } else { $env:AGENTCHIME_CODEX_COMMAND }

function Send-AgentChimeEvent {
  param([string]$State, [string]$Detail)
  $body = @{
    id = "codex-cli"
    source = "codex-cli"
    state = $State
    title = "Codex CLI"
    detail = $Detail
    projectPath = $projectPath
  } | ConvertTo-Json -Depth 4

  try {
    Invoke-RestMethod -Uri "$endpoint/events" -Method Post -ContentType "application/json" -Body $body -TimeoutSec 2 | Out-Null
  } catch {
    # AgentChime may not be running; the wrapped command should still work.
  }
}

Send-AgentChimeEvent "running" "Codex CLI started"
& $codexCommand @Args
$exitCode = $LASTEXITCODE

if ($exitCode -eq 0) {
  Send-AgentChimeEvent "completed" "Codex CLI completed"
} elseif ($exitCode -eq 130) {
  Send-AgentChimeEvent "cancelled" "Codex CLI cancelled"
} else {
  Send-AgentChimeEvent "failed" "Codex CLI exited with code $exitCode"
}

exit $exitCode
"#;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IntegrationStatus {
    pub id: String,
    pub name: String,
    pub state: String,
    pub detail: String,
}

#[tauri::command]
pub fn get_integration_statuses() -> Vec<IntegrationStatus> {
    vec![
        claude_code_status(),
        codex_cli_status(),
        IntegrationStatus {
            id: "gemini-cli".into(),
            name: "Gemini CLI".into(),
            state: "not-configured".into(),
            detail: "Not configured".into(),
        },
    ]
}

pub fn auto_configure_available_integrations() {
    if claude_code_may_be_available() {
        if let Err(error) = install_claude_code_integration() {
            eprintln!("AgentChime could not auto-configure Claude Code: {error}");
        }
    }

    if command_exists("codex") {
        if let Err(error) = install_codex_cli_integration() {
            eprintln!("AgentChime could not auto-configure Codex CLI: {error}");
        }
    }
}

#[tauri::command]
pub fn install_codex_cli_integration() -> Result<IntegrationStatus, String> {
    let bin_dir = agentchime_bin_dir()
        .ok_or_else(|| "AgentChime local bin directory was not found".to_string())?;
    fs::create_dir_all(&bin_dir).map_err(|error| error.to_string())?;

    let cmd_path = bin_dir.join("agentchime-codex.cmd");
    let ps1_path = bin_dir.join("agentchime-codex.ps1");

    let cmd_contents = format!(
        "@echo off\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File \"{}\" %*\r\nexit /b %ERRORLEVEL%\r\n",
        ps1_path.display()
    );
    fs::write(&cmd_path, cmd_contents).map_err(|error| error.to_string())?;

    fs::write(&ps1_path, CODEX_WRAPPER_PS1.trim_start()).map_err(|error| error.to_string())?;

    Ok(codex_cli_status())
}

#[tauri::command]
pub fn install_claude_code_integration() -> Result<IntegrationStatus, String> {
    let settings_path = claude_settings_path()
        .ok_or_else(|| "Claude Code settings path was not found".to_string())?;
    let settings_dir = settings_path
        .parent()
        .ok_or_else(|| "Claude Code settings directory was not found".to_string())?;
    fs::create_dir_all(settings_dir).map_err(|error| error.to_string())?;

    let hook_path = ensure_agentchime_claude_hook()?;
    let hook_path = hook_path.to_string_lossy().replace('\\', "\\\\");
    let base_command =
        format!("powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"{hook_path}\"");

    let mut settings = if settings_path.exists() {
        let existing = fs::read_to_string(&settings_path).map_err(|error| error.to_string())?;
        parse_claude_settings(&existing)?
    } else {
        json!({})
    };

    if !settings.is_object() {
        return Err("Claude Code settings.json must be a JSON object".into());
    }

    if settings_path.exists() {
        let backup_path =
            settings_path.with_extension(format!("json.agentchime-backup-{}", current_timestamp()));
        fs::copy(&settings_path, backup_path).map_err(|error| error.to_string())?;
    }

    let events = [
        ("SessionStart", base_command.clone()),
        ("UserPromptSubmit", base_command.clone()),
        ("PreToolUse", base_command.clone()),
        ("PostToolUse", base_command.clone()),
        ("PostToolUseFailure", base_command.clone()),
        ("PermissionRequest", base_command.clone()),
        ("Notification", base_command.clone()),
        (
            "Stop",
            format!("{base_command} -State completed -Detail \"Claude Code completed\""),
        ),
        (
            "StopFailure",
            format!("{base_command} -State failed -Detail \"Claude Code failed\""),
        ),
        (
            "SessionEnd",
            format!("{base_command} -State completed -Detail \"Claude Code session ended\""),
        ),
    ];

    let hooks = settings
        .as_object_mut()
        .expect("settings was checked as object")
        .entry("hooks")
        .or_insert_with(|| json!({}));

    if !hooks.is_object() {
        *hooks = json!({});
    }

    let hooks_object = hooks.as_object_mut().expect("hooks was normalized");

    for (event_name, command) in events {
        let event_hooks = hooks_object.entry(event_name).or_insert_with(|| json!([]));

        if !event_hooks.is_array() {
            *event_hooks = json!([]);
        }

        let event_array = event_hooks
            .as_array_mut()
            .expect("event hooks was normalized");
        let already_installed = event_array.iter().any(|entry| {
            entry
                .get("hooks")
                .and_then(Value::as_array)
                .map(|hooks| {
                    hooks.iter().any(|hook| {
                        hook.get("command")
                            .and_then(Value::as_str)
                            .is_some_and(|command| command.contains("agentchime-claude-hook"))
                    })
                })
                .unwrap_or(false)
        });

        if !already_installed {
            event_array.push(json!({
                "hooks": [
                    {
                        "type": "command",
                        "command": command
                    }
                ]
            }));
        }
    }

    let next_settings =
        serde_json::to_string_pretty(&settings).map_err(|error| error.to_string())?;
    fs::write(&settings_path, next_settings).map_err(|error| error.to_string())?;

    Ok(claude_code_status())
}

fn claude_code_status() -> IntegrationStatus {
    let Some(settings_path) = claude_settings_path() else {
        return IntegrationStatus {
            id: "claude-code".into(),
            name: "Claude Code".into(),
            state: "unknown".into(),
            detail: "Settings path not found".into(),
        };
    };

    let Ok(settings) = fs::read_to_string(&settings_path) else {
        return IntegrationStatus {
            id: "claude-code".into(),
            name: "Claude Code".into(),
            state: "not-configured".into(),
            detail: "settings.json not found".into(),
        };
    };

    if settings.trim_start_matches('\u{feff}').trim().is_empty() {
        return IntegrationStatus {
            id: "claude-code".into(),
            name: "Claude Code".into(),
            state: "not-configured".into(),
            detail: "settings.json is empty".into(),
        };
    }

    if let Err(error) = parse_claude_settings(&settings) {
        return IntegrationStatus {
            id: "claude-code".into(),
            name: "Claude Code".into(),
            state: "invalid".into(),
            detail: error,
        };
    }

    if settings.contains("agentchime-claude-hook") || settings.contains("agentchime claude-hook") {
        IntegrationStatus {
            id: "claude-code".into(),
            name: "Claude Code".into(),
            state: "configured".into(),
            detail: "AgentChime hook configured".into(),
        }
    } else {
        IntegrationStatus {
            id: "claude-code".into(),
            name: "Claude Code".into(),
            state: "not-configured".into(),
            detail: "Hook not configured".into(),
        }
    }
}

fn codex_cli_status() -> IntegrationStatus {
    let wrapper_path = agentchime_bin_dir().map(|path| path.join("agentchime-codex.cmd"));
    if wrapper_path.as_ref().is_some_and(|path| path.exists()) {
        return IntegrationStatus {
            id: "codex-cli".into(),
            name: "Codex CLI".into(),
            state: "configured".into(),
            detail: wrapper_path
                .expect("wrapper path checked above")
                .display()
                .to_string(),
        };
    }

    if command_exists("codex") {
        IntegrationStatus {
            id: "codex-cli".into(),
            name: "Codex CLI".into(),
            state: "not-configured".into(),
            detail: "Codex command found; wrapper not installed".into(),
        }
    } else {
        IntegrationStatus {
            id: "codex-cli".into(),
            name: "Codex CLI".into(),
            state: "not-configured".into(),
            detail: "Codex command was not found on PATH".into(),
        }
    }
}

fn claude_code_may_be_available() -> bool {
    claude_settings_path().is_some_and(|path| path.exists())
        || command_exists("claude")
        || command_exists("claude-code")
}

fn claude_settings_path() -> Option<PathBuf> {
    let home = env::var_os("USERPROFILE").or_else(|| env::var_os("HOME"))?;
    Some(PathBuf::from(home).join(".claude").join("settings.json"))
}

fn parse_claude_settings(contents: &str) -> Result<Value, String> {
    let normalized = contents.trim_start_matches('\u{feff}').trim();

    if normalized.is_empty() {
        return Ok(json!({}));
    }

    serde_json::from_str::<Value>(normalized)
        .map_err(|error| format!("settings.json is not valid JSON: {error}"))
}

fn ensure_agentchime_claude_hook() -> Result<PathBuf, String> {
    let hook_dir = agentchime_data_dir()
        .ok_or_else(|| "AgentChime data directory was not found".to_string())?
        .join("integrations")
        .join("claude-code");
    fs::create_dir_all(&hook_dir).map_err(|error| error.to_string())?;

    let hook_path = hook_dir.join("agentchime-claude-hook.ps1");
    fs::write(&hook_path, CLAUDE_HOOK_SCRIPT.trim_start()).map_err(|error| error.to_string())?;
    Ok(hook_path)
}

fn agentchime_bin_dir() -> Option<PathBuf> {
    Some(agentchime_data_dir()?.join("bin"))
}

fn agentchime_data_dir() -> Option<PathBuf> {
    let home = env::var_os("USERPROFILE").or_else(|| env::var_os("HOME"))?;
    Some(PathBuf::from(home).join(".agentchime"))
}

fn command_exists(command: &str) -> bool {
    #[cfg(windows)]
    {
        Command::new("where")
            .arg(command)
            .output()
            .is_ok_and(|output| output.status.success())
    }

    #[cfg(not(windows))]
    {
        Command::new("sh")
            .arg("-c")
            .arg(format!("command -v {command}"))
            .output()
            .is_ok_and(|output| output.status.success())
    }
}

fn current_timestamp() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};

    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".into())
}
