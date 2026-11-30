@echo off
setlocal
cd /d "%~dp0"

echo [1/2] checking local service (single-process, port 9234)...

netstat -ano | findstr /C:":9234" | findstr /C:"LISTENING" >nul 2>&1
if errorlevel 1 (
  echo     starting web acceptance server on 9234...
  start "web-9234" /min python "%~dp0web\serve.py"
  timeout /t 2 /nobreak >nul
) else (
  echo     9234 already running
)

echo [2/2] opening acceptance board...
start "" "http://127.0.0.1:9234/acceptance.html"

echo.
echo Done. Acceptance board: http://127.0.0.1:9234/acceptance.html
echo Game page:              http://127.0.0.1:9234/
echo.
echo Keep the minimized console window open while reviewing.
echo (Old dual-service 9234+9235 stack is retired; web\serve.py serves both.)
timeout /t 4 /nobreak >nul
endlocal
