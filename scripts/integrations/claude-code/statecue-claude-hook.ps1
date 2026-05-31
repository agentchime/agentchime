param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("running", "waiting", "completed", "failed", "cancelled", "idle")]
  [string]$State,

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
  Add-Content -Path $logPath -Value "[$timestamp] $Message"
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
  "emit",
  "--id", $SessionId,
  "--source", "claude-code",
  "--state", $State,
  "--title", $Title,
  "--project-path", $ProjectPath
)

if (-not [string]::IsNullOrWhiteSpace($Detail)) {
  $argsList += @("--detail", $Detail)
}

Push-Location $StateCueRoot
try {
  Write-StateCueHookLog "state=$State title=$Title detail=$Detail root=$StateCueRoot project=$ProjectPath"
  & node @argsList
  Write-StateCueHookLog "node exit=$LASTEXITCODE"
  exit $LASTEXITCODE
} catch {
  Write-StateCueHookLog "error=$($_.Exception.Message)"
  throw
} finally {
  Pop-Location
}
