import os
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from models.schemas import TriageResult, Priority, Severity, BugReportInput
from typing import List

# ---------------------------------------------------------------------------
# Keyword scoring matrices
# ---------------------------------------------------------------------------
PRIORITY_RULES = {
    "P0": {
        "keywords": [
            "crash", "critical", "outage", "data loss", "data corruption", "security breach",
            "production down", "system failure", "nullpointerexception", "null pointer",
            "outofmemoryerror", "out of memory", "oom", "deadlock", "exploit", "injection",
            "sql injection", "xss", "remote code execution", "down", "unavailable",
            "heap space", "gc overhead", "memory leak", "infinite loop", "hang"
        ],
        "weight": 10,
    },
    "P1": {
        "keywords": [
            "error", "exception", "failure", "broken", "not working", "incorrect",
            "fail", "stacktrace", "stack trace", "500", "403", "401", "timeout",
            "performance degradation", "slow", "blocked", "regression", "corrupt",
            "inconsistent", "wrong result", "data mismatch", "thread", "concurrent",
            "race condition",
        ],
        "weight": 5,
    },
    "P2": {
        "keywords": [
            "warning", "deprecated", "unexpected behavior", "minor issue", "display bug",
            "ui glitch", "wrong label", "incorrect format", "misaligned", "partial failure",
            "intermittent", "flaky", "sometimes", "occasionally",
        ],
        "weight": 2,
    },
    "P3": {
        "keywords": [
            "cosmetic", "typo", "enhancement", "improvement", "nice to have",
            "documentation", "comment", "whitespace", "low priority", "future",
            "suggestion", "cleanup",
        ],
        "weight": 1,
    },
}

COMPONENT_KEYWORDS = {
    "authentication": ["auth", "login", "logout", "session", "token", "jwt", "oauth", "password", "sso"],
    "database": ["database", "db", "sql", "query", "repository", "dao", "entity", "hibernate", "jpa", "mysql", "postgres"],
    "api-gateway": ["api", "endpoint", "rest", "http", "request", "response", "controller", "route", "swagger"],
    "payment": ["payment", "billing", "transaction", "stripe", "order", "checkout", "cart", "wallet", "invoice"],
    "file-storage": ["file", "upload", "download", "storage", "s3", "blob", "bucket", "path", "directory", "pdf"],
    "frontend": ["ui", "frontend", "css", "html", "button", "form", "page", "display", "render", "react", "angular"],
    "service-layer": ["service", "business logic", "manager", "handler", "processor", "workflow"],
    "messaging": ["kafka", "queue", "message", "event", "broker", "topic", "consumer", "publisher", "rabbitmq"],
    "cache": ["cache", "redis", "memcached", "invalidat", "ttl", "expir"],
    "network": ["network", "connection", "socket", "timeout", "latency", "ssl", "tls", "dns", "proxy"],
    "scheduler": ["scheduler", "cron", "job", "scheduled", "batch", "background", "async"],
    "security": ["security", "vulnerability", "exploit", "breach", "injection", "xss", "csrf", "sanitiz"],
    "websocket": ["websocket", "ws", "socket.io", "realtime", "live", "stream"],
    "user-management": ["user", "account", "profile", "registration", "signup", "role", "permission"],
}


def _calculate_scores(text: str) -> dict:
    text_lower = text.lower()
    scores = {p: 0 for p in ["P0", "P1", "P2", "P3"]}
    for priority, rule in PRIORITY_RULES.items():
        for kw in rule["keywords"]:
            if kw in text_lower:
                scores[priority] += rule["weight"]
    return scores


def _extract_keywords(text: str) -> List[str]:
    text_lower = text.lower()
    found = []
    for rule in PRIORITY_RULES.values():
        for kw in rule["keywords"]:
            if kw in text_lower:
                found.append(kw)
    return list(dict.fromkeys(found))  # deduplicated, preserving order


def _detect_components(text: str) -> List[str]:
    text_lower = text.lower()
    components = []
    for component, keywords in COMPONENT_KEYWORDS.items():
        if any(kw in text_lower for kw in keywords):
            components.append(component)
    return components


def _determine_priority(scores: dict, has_location: bool) -> Priority:
    if has_location:
        scores = scores.copy()
        scores["P1"] += 3  # Precise location = developer took time to identify it

    if scores["P0"] >= 10:
        return Priority.P0
    elif scores["P0"] > 0 or scores["P1"] >= 10:
        return Priority.P1
    elif scores["P1"] > 0 or scores["P2"] >= 4:
        return Priority.P2
    else:
        return Priority.P3


def _priority_to_severity(priority: Priority) -> Severity:
    return {
        Priority.P0: Severity.CRITICAL,
        Priority.P1: Severity.HIGH,
        Priority.P2: Severity.MEDIUM,
        Priority.P3: Severity.LOW,
    }[priority]


def _calc_impact(scores: dict, priority: Priority) -> float:
    base = {"P0": 8.5, "P1": 6.5, "P2": 4.0, "P3": 1.5}[priority.value]
    extra = min(sum(scores.values()) / 50, 1.4)
    return round(min(base + extra, 10.0), 1)


def _build_summary(bug: BugReportInput, priority: Priority, components: List[str]) -> str:
    label = {
        Priority.P0: "🔴 CRITICAL",
        Priority.P1: "🟠 High-Priority",
        Priority.P2: "🟡 Medium-Priority",
        Priority.P3: "🟢 Low-Priority",
    }[priority]

    comp_str = f" in {', '.join(components[:2])}" if components else ""
    title = bug.title[:70] + ("…" if len(bug.title) > 70 else "")
    location = ""
    if bug.filename:
        location = f" Located in {bug.filename}"
        if bug.line_number:
            location += f":{bug.line_number}."

    action = "Requires immediate escalation." if priority == Priority.P0 else \
             "Should be addressed within current sprint." if priority == Priority.P1 else \
             "Queue for upcoming sprint." if priority == Priority.P2 else \
             "Track in backlog."

    return f"{label} bug{comp_str}: {title}.{location} {action}"


def _build_reasoning(scores: dict, priority: Priority, bug: BugReportInput, components: List[str]) -> str:
    parts = []
    if scores["P0"] > 0:
        parts.append(f"Critical-severity keywords detected (score: {scores['P0']})")
    if scores["P1"] > 0:
        parts.append(f"Error-class keywords detected (score: {scores['P1']})")
    if bug.filename and bug.line_number:
        parts.append(f"Precise location provided ({bug.filename}:{bug.line_number})")
    elif bug.filename:
        parts.append(f"Source file identified ({bug.filename})")
    if components:
        parts.append(f"Affects system components: {', '.join(components[:3])}")
    if not parts:
        parts.append("General bug description — classified as low priority by default")
    return ". ".join(parts) + "."


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def analyze_bug(bug: BugReportInput) -> TriageResult:
    full_text = " ".join(filter(None, [
        bug.title,
        bug.description,
        bug.error_logs,
        bug.additional_context,
        bug.filename,
    ]))

    scores = _calculate_scores(full_text)
    keywords = _extract_keywords(full_text)
    components = _detect_components(full_text)
    has_location = bool(bug.filename and bug.line_number)
    priority = _determine_priority(scores, has_location)
    severity = _priority_to_severity(priority)
    impact = _calc_impact(scores, priority)
    summary = _build_summary(bug, priority, components)
    reasoning = _build_reasoning(scores, priority, bug, components)

    return TriageResult(
        priority=priority,
        severity=severity,
        impact_score=impact,
        summary=summary,
        affected_components=components,
        keywords_detected=keywords[:12],
        reasoning=reasoning,
    )
