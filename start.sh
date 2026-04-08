#!/bin/bash
set -e

echo ""
echo "🐛 BugBot Startup"
echo "━━━━━━━━━━━━━━━━━"
echo ""

# Backend
echo "→ Starting backend..."
cd backend
if [ ! -d "venv" ]; then
  echo "  Creating virtual environment..."
  python3 -m venv venv
fi
source venv/bin/activate
pip install -r requirements.txt -q
uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
cd ..

# Wait for backend
sleep 2
echo "  Backend running on http://localhost:8000"

# Frontend
echo "→ Starting frontend..."
cd frontend
if [ ! -d "node_modules" ]; then
  echo "  Installing npm packages..."
  npm install
fi
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "✓ BugBot is running!"
echo "  → App:  http://localhost:5173"
echo "  → API:  http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both servers."
echo ""

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo 'Stopped.'; exit 0" INT
wait
