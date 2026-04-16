@echo off
rem Tauri dev launcher that sets up MSVC (vcvars64) env before running.
rem Usage: scripts\tauri-dev.bat

setlocal
set "VCVARS=C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
if not exist "%VCVARS%" (
  echo [tauri-dev] vcvars64.bat not found at: %VCVARS%
  echo [tauri-dev] Install VS 2022 Build Tools or edit this script.
  exit /b 1
)

call "%VCVARS%" >nul 2>&1
if errorlevel 1 (
  echo [tauri-dev] failed to initialize MSVC env
  exit /b 1
)

cd /d "%~dp0.."
npm run tauri:dev
