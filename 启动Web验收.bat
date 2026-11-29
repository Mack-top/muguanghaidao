@echo off
setlocal
cd /d "%~dp0"

echo [1/3] checking local services...

netstat -ano | findstr /C:"127.0.0.1:9234" | findstr /C:"LISTENING" >nul 2>&1
if errorlevel 1 (
  echo     starting CDN mirror on 9234...
  start "cdn-9234" /min python "%~dp0serve_cdn.py"
  timeout /t 2 /nobreak >nul
) else (
  echo     9234 already running
)

netstat -ano | findstr /C:"127.0.0.1:9235" | findstr /C:"LISTENING" >nul 2>&1
if errorlevel 1 (
  echo     starting web harness on 9235...
  start "web-9235" /min python "%~dp0web_run\serve_web.py"
  timeout /t 2 /nobreak >nul
) else (
  echo     9235 already running
)

echo [2/3] waiting for services...
timeout /t 2 /nobreak >nul

echo [3/3] opening acceptance board...
start "" "http://127.0.0.1:9235/acceptance.html"

echo.
echo Done. Acceptance board: http://127.0.0.1:9235/acceptance.html
echo Game page:        http://127.0.0.1:9235/
echo.
echo Keep the two minimized console windows open while reviewing.
timeout /t 4 /nobreak >nul
endlocal
