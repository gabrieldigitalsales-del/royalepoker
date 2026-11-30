@echo off
setlocal
cd /d "%~dp0"
title POKER ROYALE - INICIAR TUDO
echo ========================================
echo      POKER ROYALE - INICIALIZADOR
echo ========================================
echo.
where powershell.exe >nul 2>nul
if errorlevel 1 (
 echo [ERRO] PowerShell nao encontrado no Windows.
 pause
 exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\poker-royale-windows.ps1" %*
set "ERRO=%ERRORLEVEL%"
if not "%ERRO%"=="0" (
 echo.
 echo [ERRO] Falha ao iniciar Poker Royale. Veja a mensagem acima.
 pause
)
exit /b %ERRO%
