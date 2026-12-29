@echo off
cd /d "%~dp0"
node -e "require('node:sqlite')" >nul 2>nul || (echo Install Node.js 24 LTS from https://nodejs.org and try again. & pause & exit /b 1)
set "HOST=127.0.0.1"
set "PORT=3000"
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:3000"
node server.js
pause
