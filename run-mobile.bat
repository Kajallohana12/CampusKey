@echo off
setlocal
set ADB="%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
echo [1/2] Reversing network ports (8081 Metro, 5253 API)...
%ADB% reverse tcp:8081 tcp:8081
%ADB% reverse tcp:5253 tcp:5253
echo [2/2] Launching CampusKey mobile app...
%ADB% shell am start -n com.campuskeymobile/.MainActivity
echo Done!
