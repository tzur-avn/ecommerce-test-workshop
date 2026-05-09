@echo off
cd /d "%~dp0backend"

if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)

call venv\Scripts\activate

echo Installing dependencies...
pip install -r requirements.txt --quiet

echo.
echo Starting FastAPI backend at http://localhost:8000
echo API docs at http://localhost:8000/docs
echo.
uvicorn main:app --reload
