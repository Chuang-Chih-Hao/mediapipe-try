@echo off
setlocal
set VENV_PY=%~dp0.venv311\Scripts\python.exe
if exist "%VENV_PY%" (
  "%VENV_PY%" "%~dp0app.py"
) else (
  echo .venv311 not found. Create it with Python 3.11 and install dependencies.
  exit /b 1
)
