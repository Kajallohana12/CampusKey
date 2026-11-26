# CampusKey Build & Run Runbook

## 1. Backend Build (.NET 11 Preview Host Constraint)
Because this environment runs .NET 11 Preview, MSBuild server multi-node compilation will throw MSB4276 error if invoked normally.
MANDATORY BUILD COMMAND:
$env:DOTNET_CLI_DO_NOT_USE_MSBUILD_SERVER="1"
$env:DOTNET_CLI_TELEMETRY_OPTOUT="1"
dotnet build src/CampusKey.Api/CampusKey.Api.csproj --no-restore -m:1 -nodereuse:false

## 2. Running the Backend API
The API must be started with working directory src/CampusKey.Api so that DotEnvConfiguration finds .env at parent repository root:
Set-Location -Path "c:\Users\Kajal\Downloads\DUID-main\DUID-main\src\CampusKey.Api"
dotnet bin\Debug\net8.0\CampusKey.Api.dll
- Listening port: http://0.0.0.0:5253
- Health probe: http://localhost:5253/health/ready

## 3. Running Mobile & Web Orchestration
From c:\Users\Kajal\Downloads\DUID-main\DUID-main:
node scripts/dev.mjs
Runs simultaneously:
- ASP.NET API on port 5253
- Vite Admin Web on port 5173
- React Native Metro Bundler on port 8081
- Reverse proxy forwards ports 8081 and 5253 to the Android emulator.

## 4. Emulator & ADB Commands
- Emulator AVD: CampusKey_Pixel_8_API_37 (1080x2400, Android 17 / API 37)
- ADB Location: %LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe
- Port Reverse Commands:
  adb reverse tcp:8081 tcp:8081
  adb reverse tcp:5253 tcp:5253
- Windows Screenshot Capture (prevents binary stdout corruption):
  cmd.exe /c "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe exec-out screencap -p > %TEMP%\screen.png && copy /Y %TEMP%\screen.png <path>"

## 5. Database Utilities
- Reset Demo Data: powershell -ExecutionPolicy Bypass -File scripts/reset-demo-data.ps1
- Configure SMTP: powershell -ExecutionPolicy Bypass -File scripts/configure-smtp.ps1
- Smoke Test API Cards: powershell -ExecutionPolicy Bypass -File scripts/smoke-cards.ps1
- Smoke Test Web: node scripts/web-smoke.mjs
