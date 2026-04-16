# Tauri dev launcher for PowerShell.
# Loads MSVC build env (vcvars64.bat) into the current PS session, then runs tauri:dev.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\tauri-dev.ps1

$ErrorActionPreference = 'Stop'

$candidates = @(
  'C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat',
  'C:\Program Files\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat',
  'C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat',
  'C:\Program Files\Microsoft Visual Studio\2022\Professional\VC\Auxiliary\Build\vcvars64.bat',
  'C:\Program Files\Microsoft Visual Studio\2022\Enterprise\VC\Auxiliary\Build\vcvars64.bat'
)

$vcvars = $null
foreach ($p in $candidates) {
  if (Test-Path -LiteralPath $p) { $vcvars = $p; break }
}

if (-not $vcvars) {
  Write-Host "[tauri-dev] vcvars64.bat not found. Install VS 2022 Build Tools or edit this script." -ForegroundColor Red
  exit 1
}

Write-Host "[tauri-dev] using $vcvars" -ForegroundColor Cyan

# Run vcvars inside cmd.exe, dump the resulting env, and import it into this PS session.
$cmdLine = "`"$vcvars`" && set"
$envDump = & cmd.exe /s /c $cmdLine
foreach ($line in $envDump) {
  if ($line -match '^([^=]+)=(.*)$') {
    [System.Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process')
  }
}

Set-Location (Split-Path -Parent $PSScriptRoot)
& npm run tauri:dev
exit $LASTEXITCODE
