@echo off
cd /d "%~dp0portal"
powershell -NoProfile -Command "try { $page=Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4173/' -TimeoutSec 2; if ($page.Content -notmatch 'Pitang Skills') { throw 'Port in use' } } catch { Start-Process node -ArgumentList 'server.mjs' -WindowStyle Hidden; Start-Sleep -Seconds 1 }; $page=Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4173/'; if ($page.Content -match 'Pitang Skills') { Start-Process 'http://127.0.0.1:4173/' } else { Write-Error 'Porta 4173 indisponivel'; exit 1 }"
if errorlevel 1 pause
