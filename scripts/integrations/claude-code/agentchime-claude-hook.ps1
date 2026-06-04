param(
  [ValidateSet("running", "waiting", "completed", "failed", "cancelled", "idle")]
  [string]$State = "",

  [string]$Title = "Claude Code",
  [string]$Detail = "",
  [string]$SessionId = "claude-code",
  [string]$ProjectPath = "",
  [string]$AgentChimeRoot = ""
)

$ErrorActionPreference = "Stop"
$logPath = Join-Path $env:TEMP "agentchime-claude-hook.log"

function Write-AgentChimeHookLog {
  param([string]$Message)
  $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  try {
    Add-Content -Path $logPath -Value "[$timestamp] $Message"
  } catch {
    # Logging must never block Claude Code hooks.
  }
}

if ([string]::IsNullOrWhiteSpace($AgentChimeRoot)) {
  $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
  $AgentChimeRoot = Resolve-Path (Join-Path $scriptDir "..\..\..")
}

if ([string]::IsNullOrWhiteSpace($ProjectPath)) {
  if (-not [string]::IsNullOrWhiteSpace($env:CLAUDE_PROJECT_DIR)) {
    $ProjectPath = $env:CLAUDE_PROJECT_DIR
  } else {
    $ProjectPath = (Get-Location).Path
  }
}

$cliPath = Join-Path $AgentChimeRoot "apps\cli\bin\agentchime.mjs"
$argsList = @(
  $cliPath,
  "claude-hook",
  "--title", $Title,
  "--project-path", $ProjectPath
)

if (-not [string]::IsNullOrWhiteSpace($State)) {
  $argsList += @("--fallback-state", $State)
}

if (-not [string]::IsNullOrWhiteSpace($Detail)) {
  $argsList += @("--fallback-detail", $Detail)
}

if (-not [string]::IsNullOrWhiteSpace($SessionId) -and $SessionId -ne "claude-code") {
  $argsList += @("--id", $SessionId)
}

Push-Location $AgentChimeRoot
try {
  Write-AgentChimeHookLog "state=$State title=$Title detail=$Detail root=$AgentChimeRoot project=$ProjectPath"
  if ([Console]::IsInputRedirected) {
    $hookInput = [Console]::In.ReadToEnd()
    $hookInput | & node @argsList
  } else {
    & node @argsList
  }
  Write-AgentChimeHookLog "node exit=$LASTEXITCODE"
  exit $LASTEXITCODE
} catch {
  Write-AgentChimeHookLog "error=$($_.Exception.Message)"
  throw
} finally {
  Pop-Location
}
