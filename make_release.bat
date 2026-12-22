@echo off
setlocal
cd /d "%~dp0"
title CaptionLab - Build Release Archive

echo ==============================================================================
echo Building CaptionLab Standalone Release Package (CaptionLab_release.zip)...
echo ==============================================================================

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
            echo [FAILED] Python was not found in PATH or standard locations.
            pause
            exit /b 1
        )
    )
)

"%PY_CMD%" "%~dp0scripts\make_release.py"
set "EXIT_CODE=%ERRORLEVEL%"

if %EXIT_CODE% neq 0 (
    echo [FAILED] Release build failed with error code %EXIT_CODE%.
) else (
    echo [SUCCESS] Release build complete! See CaptionLab_release.zip.
)
pause
exit /b %EXIT_CODE%
