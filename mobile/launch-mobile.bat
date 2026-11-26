@echo off
setlocal
echo ========================================================
echo   CampusKey (DUID) - Android Emulator & App Launcher
echo ========================================================
echo.

set SDK=%LOCALAPPDATA%\Android\Sdk
set ADB=%SDK%\platform-tools\adb.exe
set EMU=%SDK%\emulator\emulator.exe
set AVD=CampusKey_Pixel_8_API_37
set PKG=com.campuskeymobile

if not exist "%ADB%" (
    echo [ERROR] Android SDK platform-tools not found at %ADB%
    pause
    exit /b 1
)

echo [1/4] Checking Android Emulator...
"%ADB%" devices | findstr /R "emulator-[0-9]*.*device" >nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] Emulator is already running and connected.
) else (
    echo [INFO] Starting Pixel 8 emulator with fresh cold boot...
    start "" "%EMU%" -avd %AVD% -no-snapshot-load -camera-front webcam0 -camera-back webcam0
    echo [INFO] Waiting for emulator to connect...
    :wait_emu
    timeout /t 3 /nobreak >nul
    "%ADB%" devices | findstr /R "emulator-[0-9]*.*device" >nul
    if %ERRORLEVEL% NEQ 0 goto wait_emu
    echo [OK] Emulator connected!
)

echo.
echo [2/4] Waiting for Android OS to finish booting...
:wait_boot
timeout /t 2 /nobreak >nul
for /f "tokens=*" %%a in ('"%ADB%" shell getprop sys.boot_completed 2^>nul') do set BOOTED=%%a
if not "%BOOTED%"=="1" goto wait_boot
echo [OK] Android OS is fully booted!

echo.
echo [3/4] Configuring network reverse ports (8081 Metro, 5253 API)...
"%ADB%" reverse tcp:8081 tcp:8081
"%ADB%" reverse tcp:5253 tcp:5253
echo [OK] Network ports reversed.

echo.
echo [4/4] Launching CampusKey mobile application...
"%ADB%" shell am force-stop %PKG%
timeout /t 1 /nobreak >nul
"%ADB%" shell am start -n %PKG%/.MainActivity
echo.
echo ========================================================
echo   CampusKey mobile app successfully launched!
echo   Tip: Ensure Metro is running in your terminal (npm start)
echo ========================================================
