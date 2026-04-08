import os
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from typing import List
from models.schemas import SimilarBug, BugReportInput
from services import embedding_service, bug_store


def find_similar_bugs(bug_input: BugReportInput, k: int = 5) -> List[SimilarBug]:
    """
    Perform semantic similarity search against the resolved bug knowledge base.
    Uses vector embeddings + FAISS for language-agnostic matching.
    """
    query_text = " ".join(filter(None, [
        bug_input.title,
        bug_input.description,
        bug_input.error_logs,
        bug_input.filename,
    ]))

    similar_ids = embedding_service.search_similar(query_text, k=k)
    all_bugs = {b["id"]: b for b in bug_store.load_bugs()}

    results: List[SimilarBug] = []
    for bug_id, score in similar_ids:
        bug = all_bugs.get(bug_id)
        if not bug:
            continue

        # Skip bugs that aren't useful for knowledge reuse
        if bug.get("status") not in ["resolved", "closed"]:
            continue

        results.append(SimilarBug(
            id=bug_id,
            title=bug.get("title", ""),
            similarity_score=round(score, 4),
            priority=bug.get("priority"),
            status=bug.get("status", "unknown"),
            resolution=bug.get("resolution"),
            resolution_code=bug.get("resolution_code"),
            tags=bug.get("tags", []),
        ))

    # Sort by similarity descending
    results.sort(key=lambda x: x.similarity_score, reverse=True)
    return results


def rebuild_index() -> int:
    """Rebuild the FAISS index from all resolved bugs in the store."""
    resolved = bug_store.get_resolved_bugs()
    return embedding_service.build_index(resolved)


def get_index_info() -> dict:
    return embedding_service.get_index_stats()
