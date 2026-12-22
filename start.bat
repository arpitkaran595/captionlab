@echo off
setlocal
cd /d "%~dp0"
title CaptionLab - Word-Level Subtitle Studio

:: 1. Find Python executable
set "PY_CMD=python"
where python >nul 2>&1
if %ERRORLEVEL% neq 0 (
    where py >nul 2>&1
    if %ERRORLEVEL% equ 0 (
        set "PY_CMD=py -3"
    ) else (
        if exist "%LocalAppData%\Programs\Python\Python311\python.exe" (
            set "PY_CMD=%LocalAppData%\Programs\Python\Python311\python.exe"
        ) else (
            echo [FAILED] Python is not found in PATH or standard folders. >> start_log.txt
            echo [FAILED] Python is not found in PATH or standard folders.
            echo Plain-language reason: Python 3.10+ is required to run CaptionLab.
            echo Please install Python from https://www.python.org or via 'winget install Python.Python.3.11'.
            echo.
            pause
            exit /b 1
        )
    )
)

:: 2. Run Python setup and launcher
"%PY_CMD%" "%~dp0setup.py"
set "EXIT_CODE=%ERRORLEVEL%"

:: 3. Never auto-close window on error
if %EXIT_CODE% neq 0 (
    echo.
    echo ==============================================================================
    echo [FAILED] CaptionLab setup exited with error code %EXIT_CODE%.
    echo Please review the messages above or check start_log.txt for details.
    echo ==============================================================================
    echo.
    pause
    exit /b %EXIT_CODE%
)

:: 4. Never auto-close window on clean exit
echo.
echo ==============================================================================
echo [INFO] CaptionLab server has stopped.
echo ==============================================================================
echo.
pause
