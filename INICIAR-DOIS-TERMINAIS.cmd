@echo off
setlocal
cd /d "%~dp0"
title Poker Royale - Inicializador Atualizado
echo ===============================================
echo  POKER ROYALE - SERVIDOR + CLOUDFLARE
echo ===============================================
echo.
echo Este inicializador foi atualizado.
echo Nao e mais necessario abrir Vite e servidor em janelas separadas.
echo O script verifica o servidor e mostra o erro REAL caso ele nao inicie.
echo.
call "%~dp0scripts\INICIAR-POKER-ROYALE.cmd"
exit /b %ERRORLEVEL%
