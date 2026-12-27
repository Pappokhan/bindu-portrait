@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  python -m venv .venv
  if errorlevel 1 goto failed
)
.venv\Scripts\python.exe -m pip install -q -r requirements.txt
if errorlevel 1 goto failed
.venv\Scripts\python.exe run.py
goto end
:failed
echo.
echo Setup did not finish. Read the message above.
:end
pause
