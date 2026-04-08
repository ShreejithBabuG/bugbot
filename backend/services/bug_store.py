import json
import os
import uuid
from datetime import datetime
from typing import List, Optional
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import config


def load_bugs() -> List[dict]:
    if not os.path.exists(config.BUGS_FILE):
        return []
    with open(config.BUGS_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def save_bugs(bugs: List[dict]):
    os.makedirs(config.DATA_DIR, exist_ok=True)
    with open(config.BUGS_FILE, "w", encoding="utf-8") as f:
        json.dump(bugs, f, indent=2, ensure_ascii=False)


def get_all_bugs() -> List[dict]:
    return load_bugs()


def get_bug_by_id(bug_id: str) -> Optional[dict]:
    for bug in load_bugs():
        if bug.get("id") == bug_id:
            return bug
    return None


def create_bug(bug_data: dict) -> dict:
    bugs = load_bugs()
    short_id = str(uuid.uuid4())[:8].upper()
    bug_data["id"] = f"BUG-{short_id}"
    bug_data["created_at"] = datetime.now().isoformat()
    bug_data.setdefault("status", "open")
    bug_data.setdefault("tags", [])
    bugs.append(bug_data)
    save_bugs(bugs)
    return bug_data


def update_bug(bug_id: str, updates: dict) -> Optional[dict]:
    bugs = load_bugs()
    for i, bug in enumerate(bugs):
        if bug.get("id") == bug_id:
            bugs[i].update(updates)
            save_bugs(bugs)
            return bugs[i]
    return None


def delete_bug(bug_id: str) -> bool:
    bugs = load_bugs()
    original_len = len(bugs)
    bugs = [b for b in bugs if b.get("id") != bug_id]
    if len(bugs) < original_len:
        save_bugs(bugs)
        return True
    return False


def get_resolved_bugs() -> List[dict]:
    return [b for b in load_bugs() if b.get("status") in ["resolved", "closed"]]


def get_stats() -> dict:
    bugs = load_bugs()
    total = len(bugs)
    by_priority = {}
    by_status = {}
    for bug in bugs:
        p = bug.get("priority", "Unknown")
        s = bug.get("status", "Unknown")
        by_priority[p] = by_priority.get(p, 0) + 1
        by_status[s] = by_status.get(s, 0) + 1
    return {
        "total": total,
        "by_priority": by_priority,
        "by_status": by_status,
        "resolved": by_status.get("resolved", 0) + by_status.get("closed", 0),
        "open": by_status.get("open", 0),
        "in_progress": by_status.get("in_progress", 0),
    }
