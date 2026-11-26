@echo off
start "" "%LOCALAPPDATA%\Android\Sdk\emulator\emulator.exe" -avd CampusKey_Pixel_8_API_37 -no-snapshot-load -camera-front webcam0 -camera-back webcam0
