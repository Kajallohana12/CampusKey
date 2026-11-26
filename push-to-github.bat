@echo off
echo ========================================================
echo   CampusKey (DUID) — Push to GitHub
echo ========================================================
echo.
set GIT="C:\Program Files\Microsoft Visual Studio\18\Community\Common7\IDE\CommonExtensions\Microsoft\TeamFoundation\Team Explorer\Git\cmd\git.exe"
echo [INFO] Pushing main branch to https://github.com/Kajallohana12/CampusKey.git...
%GIT% push -u origin main
echo.
echo ========================================================
echo   Done!
echo ========================================================
pause
