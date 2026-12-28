@echo off
setlocal
cd /d "%~dp0"
set "RUNTIME=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if exist "%RUNTIME%" (
  "%RUNTIME%" build.py
) else (
  python build.py
)
if errorlevel 1 (
  echo Build failed. Check README.md and the message above.
  pause
  exit /b 1
)
echo Resume ready. Check the PDF before uploading.
pause
