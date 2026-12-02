@echo off
title Nexora AI - Decision Support System
cd /d "%~dp0"

if not exist "dist\index.html" (
  echo Building Nexora AI frontend...
  call npm.cmd run build
)

echo.
echo Starting Nexora AI at http://localhost:3001 ...
echo Close this window or press Ctrl+C to stop the server.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3001"
node server/index.js
pause
