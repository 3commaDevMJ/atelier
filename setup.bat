@echo off
echo.
echo   * Atelier - Agent Studio Setup
echo   -----------------------------------
echo.

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo   X Node.js not found. Install from https://nodejs.org
    exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do echo   OK Node.js %%i

where claude >nul 2>&1
if %errorlevel% neq 0 (
    echo   X Claude CLI not found.
    echo     npm install -g @anthropic-ai/claude-code
    exit /b 1
)
echo   OK Claude CLI found

if not exist data mkdir data
echo   OK Data directory ready

echo.
echo   Installing dependencies...
call npm install --no-fund --no-audit
echo   OK Dependencies installed

echo.
echo   -----------------------------------
echo   * Setup complete!
echo.
echo   Start Atelier:
echo     cd %~dp0 ^&^& npm start
echo.
