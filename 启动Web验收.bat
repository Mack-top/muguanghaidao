@echo off
setlocal
cd /d "%~dp0"
title Twilight Isle - Web acceptance server
echo Checking Python 3.8+...
py -3 -c "import sys; sys.exit(0 if sys.version_info >= (3,8) else 1)" >nul 2>&1
if not errorlevel 1 goto use_py
python -c "import sys; sys.exit(0 if sys.version_info >= (3,8) else 1)" >nul 2>&1
if not errorlevel 1 goto use_python
echo.
echo ERROR: Python 3.8+ was not found. Install Python 3 with PATH enabled.
echo Then run this file again. No server has been started.
pause
exit /b 1

:use_py
py -3 -u "%~dp0web\start.py"
goto finished

:use_python
python -u "%~dp0web\start.py"

:finished
set "RESULT=%ERRORLEVEL%"
echo.
if not "%RESULT%"=="0" echo Startup failed. Copy the error above for diagnosis.
echo This window may be closed after the service has stopped.
pause
exit /b %RESULT%
