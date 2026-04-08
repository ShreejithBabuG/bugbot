@echo off
echo.
echo BugBot Startup
echo ==============
echo.

echo Starting backend...
cd backend
if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)
call venv\Scripts\activate
pip install -r requirements.txt -q
start "BugBot Backend" cmd /k "venv\Scripts\activate && uvicorn main:app --reload --port 8000"
cd ..

timeout /t 3 /nobreak > nul

echo Starting frontend...
cd frontend
if not exist node_modules (
    echo Installing npm packages...
    npm install
)
start "BugBot Frontend" cmd /k "npm run dev"
cd ..

echo.
echo BugBot is starting up!
echo   App:  http://localhost:5173
echo   API:  http://localhost:8000/docs
echo.
pause
