import os
import re
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from typing import List, Tuple
from models.schemas import CodeContext, CodeFile, BugReportInput, TriageResult
from services import bug_store
import config

SUPPORTED_EXTENSIONS = {".java", ".py", ".js", ".ts", ".go", ".kt", ".cs", ".cpp", ".c"}


def _walk_repo() -> List[dict]:
    repo = config.SAMPLE_REPO_PATH
    if not os.path.exists(repo):
        return []
    files = []
    for root, dirs, filenames in os.walk(repo):
        dirs[:] = [d for d in dirs if not d.startswith(".")]
        for fname in filenames:
            ext = os.path.splitext(fname)[1].lower()
            if ext not in SUPPORTED_EXTENSIONS:
                continue
            fpath = os.path.join(root, fname)
            relpath = os.path.relpath(fpath, repo)
            try:
                with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()
                files.append({"filename": fname, "filepath": relpath, "content": content, "ext": ext, "source": "repo"})
            except Exception:
                pass
    return files


def _uploaded_to_file_dicts(bug: BugReportInput) -> List[dict]:
    """Convert in-memory uploaded files into the same format as repo files. Zero disk I/O."""
    result = []
    if not bug.uploaded_files:
        return result
    for uf in bug.uploaded_files:
        if uf.file_type != "source":
            continue
        ext = os.path.splitext(uf.name)[1].lower()
        if ext not in SUPPORTED_EXTENSIONS:
            continue
        result.append({
            "filename": uf.name,
            "filepath": f"[uploaded]/{uf.name}",
            "content": uf.content,
            "ext": ext,
            "source": "upload",
        })
    return result


def _extract_functions(content: str, ext: str) -> List[str]:
    if ext == ".java":
        pattern = r"(?:public|private|protected|static|\s)+[\w<>\[\]]+\s+(\w+)\s*\("
        matches = re.findall(pattern, content)
        blacklist = {"if", "while", "for", "switch", "catch", "class", "interface"}
        return [m for m in dict.fromkeys(matches) if m not in blacklist][:8]
    elif ext == ".py":
        return re.findall(r"def\s+(\w+)\s*\(", content)[:8]
    elif ext in {".js", ".ts"}:
        matches = re.findall(r"(?:function\s+(\w+)|const\s+(\w+)\s*=\s*(?:async\s*)?\()", content)
        return [m[0] or m[1] for m in matches if m[0] or m[1]][:8]
    return []


def _find_best_snippet(content: str, terms: List[str], window: int = 6) -> str:
    lines = content.split("\n")
    best_i, best_score = 0, 0
    for i, line in enumerate(lines):
        score = sum(1 for t in terms if t.lower() in line.lower())
        if score > best_score:
            best_score, best_i = score, i
    start = max(0, best_i - window)
    end = min(len(lines), best_i + window + 1)
    return "\n".join(lines[start:end])


def _score_file(file_info: dict, terms: List[str], direct_filename: str | None) -> float:
    score = 0.0
    fname_lower = file_info["filename"].lower()
    content_lower = file_info["content"].lower()

    # Uploaded files get strong boost — user explicitly chose them
    if file_info.get("source") == "upload":
        score += 12.0

    if direct_filename and direct_filename.lower() == fname_lower:
        score += 15.0
    elif direct_filename and direct_filename.lower() in fname_lower:
        score += 8.0

    for term in terms:
        t = term.lower()
        if t in fname_lower:
            score += 3.0
        score += min(content_lower.count(t) * 0.4, 3.0)

    return score


def find_code_context(bug: BugReportInput, triage: TriageResult) -> CodeContext:
    repo_files = _walk_repo()
    uploaded_files = _uploaded_to_file_dicts(bug)
    all_files = uploaded_files + repo_files  # uploaded first = higher priority

    if not all_files:
        msg = "No source files available."
        if not uploaded_files:
            msg += f" Upload a .java/.py file, or add files to: {config.SAMPLE_REPO_PATH}"
        return CodeContext(affected_files=[], related_jira_refs=[], related_docs=[], analysis_notes=msg)

    title_words = [w for w in bug.title.lower().split() if len(w) > 3][:6]
    search_terms = list(dict.fromkeys(
        title_words + triage.affected_components + triage.keywords_detected[:4]
    ))

    scored: List[Tuple[float, dict]] = []
    for f in all_files:
        s = _score_file(f, search_terms, bug.filename)
        if s > 0:
            scored.append((s, f))

    scored.sort(key=lambda x: x[0], reverse=True)
    top_files = scored[:5]

    affected: List[CodeFile] = []
    for raw_score, f in top_files:
        functions = _extract_functions(f["content"], f["ext"])
        snippet = _find_best_snippet(f["content"], search_terms)
        norm_score = round(min(raw_score / 20, 1.0), 3)
        affected.append(CodeFile(
            filename=f["filename"],
            filepath=f["filepath"],
            relevance_score=norm_score,
            relevant_functions=functions,
            snippet=snippet[:600] if snippet else None,
        ))

    related_jira = [b["id"] for b in bug_store.get_resolved_bugs()[:4]]

    notes_parts = []
    if uploaded_files:
        names = ", ".join(f["filename"] for f in uploaded_files)
        notes_parts.append(f"✓ {len(uploaded_files)} uploaded file(s) analyzed in memory ({names}).")
    if repo_files:
        notes_parts.append(f"Scanned {len(repo_files)} repo file(s).")
    notes_parts.append(f"Found {len(affected)} relevant file(s).")
    if bug.filename:
        direct = any(f.filename.lower() == bug.filename.lower() for f in affected)
        notes_parts.append(
            f"Direct match for '{bug.filename}'." if direct
            else f"No exact match for '{bug.filename}' — showing semantically related files."
        )

    return CodeContext(
        affected_files=affected,
        related_jira_refs=related_jira,
        related_docs=["README.md", "API_DOCS.md"] if affected else [],
        analysis_notes=" ".join(notes_parts),
    )
