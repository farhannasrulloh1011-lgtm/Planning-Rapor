@echo off
title Planning Rapor 26/27 — Diagnostik & Auto-Start
cd /d "%~dp0"

echo ========================================
echo   Diagnostik Planning Rapor 26/27
echo ========================================
echo.

:: ── 1. Cek Node.js ──
echo [1/5] Cek Node.js...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js tidak ditemukan. Install dari https://nodejs.org
    pause
    exit /b 1
)
node -v
echo [OK]
echo.

:: ── 2. Cek node_modules ──
echo [2/5] Cek node_modules...
if not exist "node_modules\" (
    echo [INFO] node_modules tidak ditemukan. Menjalankan npm install...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] npm install gagal. Cek koneksi internet.
        pause
        exit /b 1
    )
    echo [OK] Dependencies terinstall.
) else (
    echo [OK] node_modules ada.
)
echo.

:: ── 3. Cek syntax code ──
echo [3/5] Cek syntax error...
node -c server.js
if %errorlevel% neq 0 (
    echo [ERROR] Syntax error di server.js
    pause
    exit /b 1
)
node -c app/routes/createRouter.js
node -c app/routes/auth.js
node -c app/routes/data.js
node -c app/routes/management.js
node -c app/routes/index.js
node -c app/db.js
node -c app/middleware.js
echo [OK] Semua file valid.
echo.

:: ── 4. Cek port ──
echo [4/5] Cek port...
set PORT=5000
:checkport
netstat -ano | findstr ":%PORT% " >nul 2>nul
if %errorlevel% equ 0 (
    echo [WARN] Port %PORT% sedang dipakai. Mencoba port %PORT%+1...
    set /a PORT=PORT+1
    if %PORT% gtr 5010 (
        echo [ERROR] Port 5000-5010 semua sibuk.
        pause
        exit /b 1
    )
    goto checkport
)
echo [OK] Port %PORT% tersedia.
echo.

:: ── 5. Start server ──
echo [5/5] Menjalankan server di port %PORT%...
echo.
set PORT=%PORT%
echo ========================================
echo  Buka http://localhost:%PORT%
echo  Press Ctrl+C untuk stop
echo ========================================
echo.

node server.js
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Server gagal start.
    echo  Cek error di atas. Screenshot lalu kirim ke developer.
    pause
)

pause
