@echo off
setlocal
title CampusKey (DUID) — Master System Orchestrator
echo ========================================================
echo   CampusKey (DUID) — Starting Entire Platform
echo ========================================================
echo.
echo [1/2] Setting environment...
set DOTNET_CLI_DO_NOT_USE_MSBUILD_SERVER=1
set DOTNET_CLI_TELEMETRY_OPTOUT=1
cd /d "%~dp0"

echo [2/2] Launching Master Orchestrator (API + Web + Metro + Mobile)...
echo       - Backend API: http://localhost:5253
echo       - Web Admin:   http://localhost:5173
echo       - Metro:       http://localhost:8081
echo       - Mobile App:  Pixel 8 API 37 (with hardware GPU ^& webcam)
echo.
node scripts/dev.mjs
pause
