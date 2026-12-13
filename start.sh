#!/bin/zsh
# Starts the Marka API (port 8765) and web app (port 5173). Control-C stops both.
set -e
cd -- "$(dirname "$0")"
if [[ ! -x backend/.venv/bin/python ]]; then
  print "Setting up the Python backend (first run only)…"
  python3 -m venv backend/.venv
  backend/.venv/bin/pip install -q -r backend/requirements.txt
fi
if [[ ! -f backend/data/marka.db ]]; then
  print "Creating the sample course and processing six sample scripts…"
  (cd backend && .venv/bin/python -m marka.seed)
fi
if [[ ! -d node_modules ]]; then
  npm install
fi
# Optional local AI model (no API key): start Ollama if it is installed.
if command -v ollama >/dev/null 2>&1 && ! curl -s -o /dev/null http://127.0.0.1:11434/api/tags; then
  OLLAMA_FLASH_ATTENTION=1 OLLAMA_KV_CACHE_TYPE=q8_0 ollama serve >/dev/null 2>&1 &
  OLLAMA_PID=$!
  sleep 2
fi
API_PID=""
if curl -s -m 2 http://127.0.0.1:8765/api/health >/dev/null; then
  print "Marka backend already running on port 8765; using it."
else
  backend/.venv/bin/uvicorn marka.main:app --app-dir backend --host 127.0.0.1 --port 8765 &
  API_PID=$!
fi
trap "kill ${API_PID:-} ${OLLAMA_PID:-} 2>/dev/null" EXIT INT TERM
print "\nMarka is starting. Open http://127.0.0.1:5173 and sign in as teacher@marka.test (password in backend/data/teacher-password.txt)\n"
npm run dev -- --host 127.0.0.1 --port 5173
