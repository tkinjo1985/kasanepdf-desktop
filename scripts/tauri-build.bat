@echo off
rem Tauri release build launcher with MSVC (vcvars64) env.
rem Usage: scripts\tauri-build.bat

setlocal
set "VCVARS=C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
if not exist "%VCVARS%" (
  echo [tauri-build] vcvars64.bat not found at: %VCVARS%
  exit /b 1
)

call "%VCVARS%" >nul 2>&1
cd /d "%~dp0.."
npm run tauri:build
