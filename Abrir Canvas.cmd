@echo off
setlocal
title Canvas local - mantenha esta janela aberta
cd /d "%~dp0" || exit /b 1
node scripts\serve-canvas.mjs --chrome
if errorlevel 1 pause
