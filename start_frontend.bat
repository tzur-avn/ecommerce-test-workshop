@echo off
cd /d "%~dp0frontend"

echo Installing dependencies...
call npm install

echo.
echo Starting React frontend at http://localhost:5173
echo.
call npm run dev
