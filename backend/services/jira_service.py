import base64
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import requests
from typing import List, Optional
import config


def _headers() -> dict:
    creds = f"{config.JIRA_EMAIL}:{config.JIRA_API_TOKEN}"
    encoded = base64.b64encode(creds.encode()).decode()
    return {
        "Authorization": f"Basic {encoded}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }


def is_configured() -> bool:
    return all([config.JIRA_BASE_URL, config.JIRA_EMAIL, config.JIRA_API_TOKEN])


def test_connection() -> dict:
    if not is_configured():
        return {"connected": False, "error": "Jira credentials not configured in .env"}
    try:
        url = f"{config.JIRA_BASE_URL}/rest/api/3/myself"
        r = requests.get(url, headers=_headers(), timeout=8)
        r.raise_for_status()
        data = r.json()
        return {
            "connected": True,
            "user": data.get("displayName"),
            "email": data.get("emailAddress"),
            "project_key": config.JIRA_PROJECT_KEY,
            "base_url": config.JIRA_BASE_URL,
        }
    except requests.exceptions.HTTPError as e:
        return {"connected": False, "error": f"HTTP {e.response.status_code}: {e.response.text[:200]}"}
    except Exception as e:
        return {"connected": False, "error": str(e)}


def _extract_adf_text(node) -> str:
    """Recursively extract plain text from Atlassian Document Format."""
    if not node:
        return ""
    if isinstance(node, str):
        return node
    if isinstance(node, dict):
        if node.get("type") == "text":
            return node.get("text", "")
        parts = [_extract_adf_text(child) for child in node.get("content", [])]
        return " ".join(p for p in parts if p)
    if isinstance(node, list):
        return " ".join(_extract_adf_text(item) for item in node if item)
    return ""


def _jira_priority_to_bugbot(jira_priority: str) -> str:
    mapping = {
        "Highest": "P0", "Critical": "P0",
        "High": "P1",
        "Medium": "P2",
        "Low": "P3", "Lowest": "P3",
    }
    return mapping.get(jira_priority, "P2")


def _bugbot_priority_to_jira(bugbot_priority: str) -> str:
    mapping = {"P0": "Highest", "P1": "High", "P2": "Medium", "P3": "Low"}
    return mapping.get(bugbot_priority, "Medium")


def _parse_issue(issue: dict) -> dict:
    """Convert raw Jira issue to BugBot-friendly format."""
    fields = issue.get("fields", {})
    desc_raw = fields.get("description")
    description = _extract_adf_text(desc_raw) if desc_raw else ""

    priority_name = (fields.get("priority") or {}).get("name", "Medium")

    return {
        "jira_key": issue.get("key"),
        "id": issue.get("key"),
        "title": fields.get("summary", ""),
        "description": description,
        "status": (fields.get("status") or {}).get("name", "To Do"),
        "priority": _jira_priority_to_bugbot(priority_name),
        "jira_priority": priority_name,
        "assignee": ((fields.get("assignee") or {}).get("displayName")),
        "reporter": ((fields.get("reporter") or {}).get("displayName")),
        "created_at": fields.get("created", "")[:10] if fields.get("created") else "",
        "updated_at": fields.get("updated", "")[:10] if fields.get("updated") else "",
        "labels": fields.get("labels") or [],
        "issue_type": (fields.get("issuetype") or {}).get("name", "") if fields.get("issuetype") else "",
        "url": f"{config.JIRA_BASE_URL}/browse/{issue.get('key')}",
    }


def get_bugs(max_results: int = 50) -> List[dict]:
    """Fetch Bug-type issues from the configured Jira project."""
    url = f"{config.JIRA_BASE_URL}/rest/api/3/search/jql"
    params = {
        "jql": f"project={config.JIRA_PROJECT_KEY} ORDER BY created DESC",
        "maxResults": max_results,
        "fields": "summary,description,status,priority,assignee,reporter,created,updated",
    }
    r = requests.get(url, headers=_headers(), params=params, timeout=15)
    r.raise_for_status()
    issues = r.json().get("issues", [])
    return [_parse_issue(i) for i in issues]


def get_all_issues(max_results: int = 100) -> List[dict]:
    """Fetch ALL issue types from the project (for general sync)."""
    url = f"{config.JIRA_BASE_URL}/rest/api/3/search/jql"
    params = {
        "jql": f"project={config.JIRA_PROJECT_KEY} ORDER BY created DESC",
        "maxResults": max_results,
        "fields": "summary,description,status,priority,assignee,reporter,created,updated",
    }
    r = requests.get(url, headers=_headers(), params=params, timeout=15)
    r.raise_for_status()
    issues = r.json().get("issues", [])
    return [_parse_issue(i) for i in issues]


def get_issue(issue_key: str) -> dict:
    url = f"{config.JIRA_BASE_URL}/rest/api/3/issue/{issue_key}"
    r = requests.get(url, headers=_headers(), timeout=10)
    r.raise_for_status()
    return _parse_issue(r.json())


def create_bug(summary: str, description: str, bugbot_priority: str = "P2") -> dict:
    """Create a new Bug issue in Jira."""
    url = f"{config.JIRA_BASE_URL}/rest/api/3/issue"
    payload = {
        "fields": {
            "project": {"key": config.JIRA_PROJECT_KEY},
            "summary": summary,
            "description": {
                "type": "doc",
                "version": 1,
                "content": [{
                    "type": "paragraph",
                    "content": [{"type": "text", "text": description}]
                }]
            },
            "issuetype": {"name": "Bug"},
            "priority": {"name": _bugbot_priority_to_jira(bugbot_priority)},
        }
    }
    r = requests.post(url, headers=_headers(), json=payload, timeout=10)
    r.raise_for_status()
    data = r.json()
    return {
        "key": data.get("key"),
        "url": f"{config.JIRA_BASE_URL}/browse/{data.get('key')}",
        "id": data.get("id"),
    }


def add_comment(issue_key: str, comment_text: str) -> dict:
    """Post a plain-text comment to a Jira issue."""
    url = f"{config.JIRA_BASE_URL}/rest/api/3/issue/{issue_key}/comment"
    payload = {
        "body": {
            "type": "doc",
            "version": 1,
            "content": [
                {
                    "type": "paragraph",
                    "content": [{"type": "text", "text": comment_text}]
                }
            ]
        }
    }
    r = requests.post(url, headers=_headers(), json=payload, timeout=10)
    r.raise_for_status()
    return {"comment_id": r.json().get("id"), "posted": True}


def update_priority(issue_key: str, bugbot_priority: str) -> dict:
    """Update the priority of a Jira issue based on BugBot's triage."""
    url = f"{config.JIRA_BASE_URL}/rest/api/3/issue/{issue_key}"
    payload = {"fields": {"priority": {"name": _bugbot_priority_to_jira(bugbot_priority)}}}
    r = requests.put(url, headers=_headers(), json=payload, timeout=10)
    r.raise_for_status()
    return {"updated": True, "priority": bugbot_priority}


def add_label(issue_key: str, label: str) -> dict:
    """Add a label to an existing Jira issue."""
    issue_raw_url = f"{config.JIRA_BASE_URL}/rest/api/3/issue/{issue_key}"
    issue_r = requests.get(issue_raw_url, headers=_headers(), timeout=10)
    issue_r.raise_for_status()
    current_labels = issue_r.json().get("fields", {}).get("labels", [])
    if label not in current_labels:
        current_labels.append(label)
    payload = {"fields": {"labels": current_labels}}
    r = requests.put(issue_raw_url, headers=_headers(), json=payload, timeout=10)
    r.raise_for_status()
    return {"updated": True, "labels": current_labels}


def format_bugbot_comment(analysis) -> str:
    """Format a BugBot BugAnalysisResult as a readable Jira comment."""
    t = analysis.triage
    f = analysis.fix_recommendation
    similar = analysis.similar_bugs[:3]
    context = analysis.code_context

    lines = [
        "🤖 BugBot Automated Analysis",
        "=" * 40,
        "",
        f"Analysis ID: {analysis.bug_id}",
        f"Priority: {t.priority}  |  Severity: {t.severity}  |  Impact Score: {t.impact_score}/10",
        "",
        "SUMMARY",
        "-" * 30,
        t.summary,
        "",
        f"Affected Components: {', '.join(t.affected_components) if t.affected_components else 'Unknown'}",
        f"Keywords Detected: {', '.join(t.keywords_detected[:6]) if t.keywords_detected else 'None'}",
        "",
        "REASONING",
        "-" * 30,
        t.reasoning,
        "",
    ]

    if similar:
        lines += [
            "SIMILAR HISTORICAL BUGS",
            "-" * 30,
        ]
        for s in similar:
            lines.append(f"• {s.id} ({round(s.similarity_score * 100)}% match) — {s.title}")
            if s.resolution:
                lines.append(f"  Resolution: {s.resolution[:150]}")
        lines.append("")

    if context.affected_files:
        lines += ["POTENTIALLY AFFECTED FILES", "-" * 30]
        for file in context.affected_files[:3]:
            lines.append(f"• {file.filename} (relevance: {round(file.relevance_score * 100)}%)")
        lines.append("")

    lines += [
        "SUGGESTED FIX",
        "-" * 30,
        f"Type: {f.fix_type}  |  Confidence: {round(f.confidence * 100)}%  |  {'AI-Powered (Ollama)' if f.llm_powered else 'Pattern-Based'}",
        "",
        f.suggested_fix,
        "",
        f.explanation,
        "",
    ]

    if f.code_snippet:
        lines += [
            "CODE FIX:",
            "```",
            f.code_snippet[:600],
            "```",
            "",
        ]

    if f.steps:
        lines += ["IMPLEMENTATION STEPS", "-" * 30]
        for i, step in enumerate(f.steps, 1):
            lines.append(f"{i}. {step}")
        lines.append("")

    lines.append("_Generated by BugBot v1.0.0 — AI-powered bug fixing co-pilot_")
    return "\n".join(lines)