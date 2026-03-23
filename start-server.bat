@echo off
setlocal
TITLE Credit Center Platform - Server
chcp 65001 >nul 2>nul

echo ===================================================
echo   Центр Кредитования - Production Server
echo ===================================================

:: Check that frontend is built
if not exist "frontend\dist\index.html" (
    echo [ОШИБКА] Frontend не собран! Сначала запустите deploy.bat
    pause
    exit /b 1
)

:: Check .env
if not exist "backend\.env" (
    echo [INFO] Копирую .env.production -> .env...
    copy "backend\.env.production" "backend\.env"
)

cd backend
echo [INFO] Запускаю сервер...
echo [INFO] Нажмите Ctrl+C для остановки
echo.
node server.js

endlocal
