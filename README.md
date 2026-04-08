# 🐛 BugBot — Bug Fixing Co-Pilot

> **Detect. Diagnose. Fix Fast.**

BugBot is a production-ready, multi-agent AI system that automates the end-to-end bug lifecycle — from triage to code fix suggestion.

---

## Architecture

```
bug report → [Triage Agent] → [Knowledge Agent] → [Context Agent] → [Fix Agent] → result
                P0-P3 score    FAISS similarity    code file linking   Ollama LLM fix
```

**Tech Stack:**
- **Backend:** Python 3.11+ · FastAPI · FAISS · sentence-transformers
- **Frontend:** React 18 · Vite · Tailwind CSS
- **LLM:** Ollama (local) with intelligent rule-based fallback

---

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Python | 3.11+ | https://python.org |
| Node.js | 18+ | https://nodejs.org |
| Ollama | latest | https://ollama.com |

---

## Setup

### 1. Clone / unzip the project

```bash
cd bugbot
```

### 2. Backend

```bash
cd backend
python -m venv venv

# macOS/Linux:
source venv/bin/activate

# Windows:
venv\Scripts\activate

pip install -r requirements.txt
```

### 3. Frontend

```bash
cd ../frontend
npm install
```

### 4. Ollama (optional but recommended)

```bash
# Install Ollama from https://ollama.com, then:
ollama serve                    # Start the Ollama server
ollama pull codellama           # Pull the code model (4.1GB)

# Alternatives (smaller/faster):
# ollama pull llama3.2          # 2GB, great for general fixes
# ollama pull deepseek-coder    # Excellent for code tasks
```

> **BugBot works without Ollama** — it uses a built-in pattern library + historical bug knowledge as fallback.

---

## Running

Open **two terminals**:

**Terminal 1 — Backend:**
```bash
cd backend
source venv/bin/activate        # or venv\Scripts\activate on Windows
uvicorn main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

API docs: **http://localhost:8000/docs**

---

## Features

### 🎯 Bug Analyzer (`/analyze`)
Submit a bug report and run all 4 agents:
1. **Triage Agent** — keyword scoring → P0/P1/P2/P3 priority, severity, impact score
2. **Knowledge Agent** — FAISS semantic search → finds similar resolved bugs
3. **Context Agent** — code embedding → maps bug to affected source files + functions
4. **Fix Agent** — Ollama LLM or rule-based fallback → fix suggestion + code snippet + steps

Use **Quick Fill** to load sample bugs instantly.

### 📊 Dashboard (`/`)
- Bug stats: total, open, resolved, resolution rate
- Priority distribution bar chart
- FAISS index status + rebuild button
- Recent bugs table

### 📋 Bug Registry (`/bugs`)
- Full bug database with filtering by status & priority
- Search by title or ID
- Click any row to open detail drawer
- Update status (open → in_progress → resolved → closed)

---

## Project Structure

```
bugbot/
├── backend/
│   ├── main.py                  ← FastAPI app, all routes
│   ├── config.py                ← Configuration (URLs, paths, model names)
│   ├── requirements.txt
│   ├── agents/
│   │   ├── triage_agent.py      ← P0-P3 keyword scoring
│   │   ├── knowledge_agent.py   ← FAISS similarity search
│   │   ├── context_agent.py     ← Source file relevance scoring
│   │   └── fix_agent.py         ← Ollama LLM + rule fallback
│   ├── models/
│   │   └── schemas.py           ← All Pydantic data models
│   ├── services/
│   │   ├── bug_store.py         ← JSON CRUD operations
│   │   ├── embedding_service.py ← sentence-transformers + FAISS
│   │   └── ollama_service.py    ← Ollama REST client
│   └── data/
│       ├── bugs.json            ← 15 sample bugs (historical knowledge base)
│       └── sample_repo/         ← Sample Java source files
│           ├── UserService.java
│           ├── PaymentService.java
│           └── AuthService.java
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── components/
    │   │   ├── Sidebar.jsx
    │   │   ├── Dashboard.jsx
    │   │   ├── BugAnalyzer.jsx  ← Main analysis UI with all 4 agent cards
    │   │   └── BugRegistry.jsx  ← Bug list + detail drawer
    │   ├── hooks/useData.js
    │   └── services/api.js
    └── ...config files
```

---

## Configuration

Edit `backend/config.py` to customize:

```python
OLLAMA_BASE_URL = "http://localhost:11434"
OLLAMA_MODEL    = "codellama"        # change to llama3.2, deepseek-coder, etc.
EMBEDDING_MODEL = "all-MiniLM-L6-v2" # smaller=faster, larger=more accurate
SAMPLE_REPO_PATH = "data/sample_repo" # point to your real Java/Python repo
```

### Using your real codebase
Drop your `.java`, `.py`, `.js`, `.ts` source files into `backend/data/sample_repo/` (or change `SAMPLE_REPO_PATH` in config). The context agent will automatically scan and index them.

### Adding real Jira integration
The architecture is ready — swap `services/bug_store.py` methods to use the Jira REST API instead of JSON files.

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/bugs/analyze` | Run full 4-agent pipeline |
| GET | `/api/bugs` | List all bugs (filterable) |
| GET | `/api/bugs/stats` | Priority/status statistics |
| GET | `/api/bugs/{id}` | Get single bug |
| POST | `/api/bugs` | Create bug record |
| PATCH | `/api/bugs/{id}` | Update bug (e.g. status) |
| POST | `/api/index/rebuild` | Rebuild FAISS vector index |
| GET | `/api/ollama/status` | Check Ollama availability |
| GET | `/api/index/stats` | FAISS index statistics |

Full Swagger UI: http://localhost:8000/docs

---

## Troubleshooting

**Backend won't start:**
```bash
# Make sure venv is activated
pip install -r requirements.txt
```

**FAISS index empty:**
Go to Dashboard → click "Rebuild Index". This scans all resolved bugs and builds the vector index.

**Ollama not connecting:**
```bash
ollama serve                # in a separate terminal
ollama list                 # check what models are available
ollama pull codellama       # pull if missing
```

**Frontend can't reach backend:**
Verify backend is on port 8000. The Vite dev server proxies `/api/*` to `http://localhost:8000`.

---

## Next Steps (Roadmap)

- [ ] Real Jira API integration (replace JSON store)
- [ ] Git/Gerrit repo scanning (replace sample_repo)
- [ ] Java AST parser for precise code chunk extraction
- [ ] Webhook listener for auto-analysis on new Jira tickets
- [ ] PR auto-creation in GitHub/Gerrit with suggested fix
- [ ] Auth (JWT) for multi-user environments
- [ ] Metrics dashboard (MTTR trends, resolution rates over time)
