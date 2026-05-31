param(
  [ValidateSet("running", "waiting", "completed", "failed", "cancelled", "idle")]
  [string]$State = "",

  [string]$Title = "Claude Code",
  [string]$Detail = "",
  [string]$SessionId = "claude-code",
  [string]$ProjectPath = "",
  [string]$StateCueRoot = ""
)

$ErrorActionPreference = "Stop"
$logPath = Join-Path $env:TEMP "statecue-claude-hook.log"

function Write-StateCueHookLog {
  param([string]$Message)
  $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  try {
    Add-Content -Path $logPath -Value "[$timestamp] $Message"
  } catch {
    # Logging must never block Claude Code hooks.
  }
}

if ([string]::IsNullOrWhiteSpace($StateCueRoot)) {
  $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
  $StateCueRoot = Resolve-Path (Join-Path $scriptDir "..\..\..")
}

if ([string]::IsNullOrWhiteSpace($ProjectPath)) {
  if (-not [string]::IsNullOrWhiteSpace($env:CLAUDE_PROJECT_DIR)) {
    $ProjectPath = $env:CLAUDE_PROJECT_DIR
  } else {
    $ProjectPath = (Get-Location).Path
  }
}

$cliPath = Join-Path $StateCueRoot "apps\cli\bin\statecue.mjs"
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

Push-Location $StateCueRoot
try {
  Write-StateCueHookLog "state=$State title=$Title detail=$Detail root=$StateCueRoot project=$ProjectPath"
  if ([Console]::IsInputRedirected) {
    $hookInput = [Console]::In.ReadToEnd()
    $hookInput | & node @argsList
  } else {
    & node @argsList
  }
  Write-StateCueHookLog "node exit=$LASTEXITCODE"
  exit $LASTEXITCODE
} catch {
  Write-StateCueHookLog "error=$($_.Exception.Message)"
  throw
} finally {
  Pop-Location
}
