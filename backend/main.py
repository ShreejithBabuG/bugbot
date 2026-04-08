import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

import sys, os
sys.path.insert(0, os.path.dirname(__file__))

from models.schemas import BugReportInput, BugAnalysisResult
from agents import triage_agent, knowledge_agent, context_agent, fix_agent
from services import bug_store, embedding_service, ollama_service
import config


@asynccontextmanager
async def lifespan(app: FastAPI):
    # ── Startup ──────────────────────────────────────────────────────────
    os.makedirs(config.DATA_DIR, exist_ok=True)
    bugs = bug_store.get_resolved_bugs()
    if bugs:
        print(f"[BugBot] Building FAISS index for {len(bugs)} resolved bugs…")
        embedding_service.build_index(bugs)
        print("[BugBot] Index ready ✓")
    else:
        print("[BugBot] No resolved bugs found — index will be empty until bugs are resolved.")
    yield
    # ── Shutdown (nothing needed) ─────────────────────────────────────────


app = FastAPI(
    title="BugBot API",
    description="AI-powered bug triage, knowledge retrieval, context linking & code fix co-pilot",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Health ────────────────────────────────────────────────────────────────────

@app.get("/api/health", tags=["System"])
def health():
    return {"status": "ok", "version": "1.0.0"}


@app.get("/api/ollama/status", tags=["System"])
def ollama_status():
    return ollama_service.check_availability()


@app.get("/api/index/stats", tags=["System"])
def index_stats():
    return embedding_service.get_index_stats()


# ── Core Analysis Pipeline ────────────────────────────────────────────────────

@app.post("/api/bugs/analyze", response_model=BugAnalysisResult, tags=["Analysis"])
def analyze_bug(bug_input: BugReportInput):
    """
    Run the full BugBot pipeline:
    1. Triage & Prioritization
    2. Knowledge Retrieval (FAISS similarity)
    3. Code & Contextual Linking
    4. Code Fix Recommendation (Ollama / fallback)
    """
    start = time.time()
    bug_id = "BUG-" + str(uuid.uuid4())[:8].upper()

    triage = triage_agent.analyze_bug(bug_input)
    similar = knowledge_agent.find_similar_bugs(bug_input, k=5)
    context = context_agent.find_code_context(bug_input, triage)
    fix = fix_agent.generate_fix(bug_input, triage, similar, context)

    elapsed_ms = int((time.time() - start) * 1000)

    return BugAnalysisResult(
        bug_id=bug_id,
        input=bug_input,
        triage=triage,
        similar_bugs=similar,
        code_context=context,
        fix_recommendation=fix,
        analysis_time_ms=elapsed_ms,
    )


# ── Bug CRUD ──────────────────────────────────────────────────────────────────

@app.get("/api/bugs", tags=["Bugs"])
def list_bugs(
    status: str | None = Query(None),
    priority: str | None = Query(None),
    limit: int = Query(50, ge=1, le=200),
):
    bugs = bug_store.get_all_bugs()
    if status:
        bugs = [b for b in bugs if b.get("status") == status]
    if priority:
        bugs = [b for b in bugs if b.get("priority") == priority]
    return bugs[:limit]


@app.get("/api/bugs/stats", tags=["Bugs"])
def bug_stats():
    return bug_store.get_stats()


@app.get("/api/bugs/{bug_id}", tags=["Bugs"])
def get_bug(bug_id: str):
    bug = bug_store.get_bug_by_id(bug_id)
    if not bug:
        raise HTTPException(status_code=404, detail=f"Bug {bug_id} not found")
    return bug


@app.post("/api/bugs", tags=["Bugs"])
def create_bug(bug_data: dict):
    return bug_store.create_bug(bug_data)


@app.patch("/api/bugs/{bug_id}", tags=["Bugs"])
def update_bug(bug_id: str, updates: dict):
    bug = bug_store.update_bug(bug_id, updates)
    if not bug:
        raise HTTPException(status_code=404, detail=f"Bug {bug_id} not found")
    return bug


@app.delete("/api/bugs/{bug_id}", tags=["Bugs"])
def delete_bug(bug_id: str):
    ok = bug_store.delete_bug(bug_id)
    if not ok:
        raise HTTPException(status_code=404, detail=f"Bug {bug_id} not found")
    return {"deleted": bug_id}


# ── Index Management ──────────────────────────────────────────────────────────

@app.post("/api/index/rebuild", tags=["System"])
def rebuild_index():
    count = knowledge_agent.rebuild_index()
    return {"message": f"Index rebuilt successfully", "vectors_indexed": count}


# ── Jira Integration ──────────────────────────────────────────────────────────

from services import jira_service

@app.get("/api/jira/status", tags=["Jira"])
def jira_status():
    return jira_service.test_connection()

@app.get("/api/jira/issues", tags=["Jira"])
def jira_issues(max_results: int = Query(50, ge=1, le=200)):
    try:
        return jira_service.get_all_issues(max_results)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Jira error: {str(e)}")

@app.get("/api/jira/bugs", tags=["Jira"])
def jira_bugs(max_results: int = Query(50, ge=1, le=200)):
    try:
        return jira_service.get_bugs(max_results)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Jira error: {str(e)}")

@app.get("/api/jira/issues/{issue_key}", tags=["Jira"])
def jira_get_issue(issue_key: str):
    try:
        return jira_service.get_issue(issue_key)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Jira error: {str(e)}")

@app.post("/api/jira/issues", tags=["Jira"])
def jira_create_issue(data: dict):
    try:
        return jira_service.create_bug(
            summary=data.get("summary", ""),
            description=data.get("description", ""),
            bugbot_priority=data.get("priority", "P2"),
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Jira error: {str(e)}")

@app.post("/api/jira/issues/{issue_key}/analyze", tags=["Jira"])
def jira_analyze_and_comment(issue_key: str, post_comment: bool = True):
    """
    Fetch a Jira issue, run full BugBot analysis, then post results back as comment.
    """
    try:
        issue = jira_service.get_issue(issue_key)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Could not fetch Jira issue: {str(e)}")

    bug_input = BugReportInput(
        title=issue.get("title", ""),
        description=issue.get("description", "") or issue.get("title", ""),
        filename=None,
        error_logs=None,
    )

    start = time.time()
    bug_id = f"JIRA-{issue_key}"

    triage = triage_agent.analyze_bug(bug_input)
    similar = knowledge_agent.find_similar_bugs(bug_input, k=5)
    context = context_agent.find_code_context(bug_input, triage)
    fix = fix_agent.generate_fix(bug_input, triage, similar, context)
    elapsed_ms = int((time.time() - start) * 1000)

    from models.schemas import BugAnalysisResult
    analysis = BugAnalysisResult(
        bug_id=bug_id,
        input=bug_input,
        triage=triage,
        similar_bugs=similar,
        code_context=context,
        fix_recommendation=fix,
        analysis_time_ms=elapsed_ms,
    )

    comment_posted = False
    comment_error = None
    if post_comment:
        try:
            comment_text = jira_service.format_bugbot_comment(analysis)
            jira_service.add_comment(issue_key, comment_text)
            # Also update priority in Jira
            jira_service.update_priority(issue_key, triage.priority.value)
            # Add bugbot label
            jira_service.add_label(issue_key, "bugbot-analyzed")
            comment_posted = True
        except Exception as e:
            comment_error = str(e)

    return {
        "analysis": analysis,
        "jira_key": issue_key,
        "jira_url": issue.get("url"),
        "comment_posted": comment_posted,
        "comment_error": comment_error,
    }

@app.post("/api/jira/issues/{issue_key}/comment", tags=["Jira"])
def jira_post_comment(issue_key: str, data: dict):
    try:
        return jira_service.add_comment(issue_key, data.get("comment", ""))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Jira error: {str(e)}")
