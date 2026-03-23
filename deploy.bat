@echo off
setlocal
TITLE Deploy - Credit Center Platform
chcp 65001 >nul 2>nul

echo ===================================================
echo   Центр Кредитования - Сборка для Production
echo ===================================================
echo.

:: Check Node.js
WHERE node >nul 2>nul
IF %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] Node.js не установлен!
    pause
    exit /b 1
)

:: ─── Step 1: Install backend dependencies ───
echo [1/4] Установка зависимостей backend...
cd backend
call npm install --omit=dev
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] Не удалось установить зависимости backend
    pause
    exit /b 1
)

:: Generate Prisma client
echo [1.5/4] Генерация Prisma клиента...
call npx prisma generate
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] Prisma generate не удался
    pause
    exit /b 1
)
cd ..

:: ─── Step 2: Install frontend dependencies ───
echo [2/4] Установка зависимостей frontend...
cd frontend
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] Не удалось установить зависимости frontend
    pause
    exit /b 1
)

:: ─── Step 3: Build frontend ───
echo [3/4] Сборка frontend (production)...
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] Сборка frontend не удалась
    pause
    exit /b 1
)
cd ..

:: ─── Step 4: Copy .env if needed ───
if not exist "backend\.env" (
    echo [4/4] Копирую .env.production -> .env...
    copy "backend\.env.production" "backend\.env"
) else (
    echo [4/4] .env уже существует, пропускаю...
)

echo.
echo ===================================================
echo  ✅ Сборка завершена!
echo ===================================================
echo.
echo  Для запуска выполните:
echo    cd backend
echo    node server.js
echo.
echo  Или используйте start-server.bat
echo ===================================================

pause
endlocal
