import os
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from typing import List
from models.schemas import (
    FixRecommendation, BugReportInput, TriageResult,
    SimilarBug, CodeContext, Priority,
)
from services import ollama_service

# ---------------------------------------------------------------------------
# Rule-based fallback patterns
# ---------------------------------------------------------------------------
RULE_PATTERNS = [
    {
        "keywords": ["nullpointerexception", "null pointer", "npe", ".get()", "null"],
        "fix": "Add null safety check using Optional or explicit null guard",
        "code": (
            "// Option A: Use Optional (recommended)\n"
            "Optional<User> user = repository.findById(id);\n"
            "return user.orElseThrow(() -> new EntityNotFoundException(\"Not found: \" + id));\n\n"
            "// Option B: Manual null guard\n"
            "if (object == null) {\n"
            "    throw new IllegalStateException(\"Expected object was null\");\n"
            "}"
        ),
        "type": "code_change",
        "steps": [
            "Identify the exact null dereference location in the stack trace",
            "Wrap with Optional.ofNullable() or add null guard",
            "Throw a descriptive exception (not generic NPE)",
            "Add unit test for the null path",
        ],
    },
    {
        "keywords": ["outofmemoryerror", "out of memory", "heap space", "oom", "gc overhead"],
        "fix": "Fix memory usage — switch to streaming or increase JVM heap",
        "code": (
            "// Stream large data instead of loading into memory:\n"
            "try (BufferedInputStream bis = new BufferedInputStream(inputStream, 8192)) {\n"
            "    byte[] buffer = new byte[8192];\n"
            "    int read;\n"
            "    while ((read = bis.read(buffer)) != -1) {\n"
            "        processChunk(buffer, read);\n"
            "    }\n"
            "}\n\n"
            "# Or increase heap in JVM args:\n"
            "-Xms512m -Xmx2048m"
        ),
        "type": "code_change",
        "steps": [
            "Profile heap usage with VisualVM or Java Flight Recorder",
            "Identify the object causing heap growth",
            "Replace bulk loading with streaming/pagination",
            "Increase heap only as a temporary measure",
        ],
    },
    {
        "keywords": ["timeout", "connection timeout", "request timeout", "hikari"],
        "fix": "Increase timeout or fix the slow operation causing it",
        "code": (
            "# application.properties\n"
            "spring.datasource.hikari.maximum-pool-size=50\n"
            "spring.datasource.hikari.connection-timeout=30000\n"
            "spring.datasource.hikari.idle-timeout=600000\n"
            "spring.mvc.async.request-timeout=60000"
        ),
        "type": "config_change",
        "steps": [
            "Identify what is slow (DB query? external API? lock contention?)",
            "Optimize the slow operation first (add index, cache result)",
            "Adjust timeout only if the operation legitimately takes time",
            "Add monitoring/alerting to catch recurrence",
        ],
    },
    {
        "keywords": ["deadlock", "lock", "transaction rollback", "concurrent"],
        "fix": "Enforce consistent lock ordering and add retry logic",
        "code": (
            "@Transactional\n"
            "public Result execute() {\n"
            "    // Always acquire locks in the same order everywhere\n"
            "    ResourceA a = repoA.findByIdForUpdate(idA); // lock A first\n"
            "    ResourceB b = repoB.findByIdForUpdate(idB); // then B\n"
            "    // ... perform operations\n"
            "}"
        ),
        "type": "code_change",
        "steps": [
            "Identify all code paths that acquire multiple locks",
            "Enforce a global, consistent lock acquisition order",
            "Add @Retryable(value = DeadlockException.class, maxAttempts = 3)",
            "Add deadlock monitoring to DB slow query log",
        ],
    },
    {
        "keywords": ["sql injection", "injection", "exploit", "security", "vulnerability"],
        "fix": "Use parameterized queries — never concatenate user input into SQL",
        "code": (
            "// WRONG:\n"
            "String q = \"SELECT * FROM users WHERE name = '\" + input + \"'\";\n\n"
            "// CORRECT — Spring Data JPA:\n"
            "@Query(\"SELECT u FROM User u WHERE u.name = :name\")\n"
            "List<User> findByName(@Param(\"name\") String name);\n\n"
            "// Or plain PreparedStatement:\n"
            "PreparedStatement ps = conn.prepareStatement(\"SELECT * FROM users WHERE name = ?\");\n"
            "ps.setString(1, sanitize(input));"
        ),
        "type": "code_change",
        "steps": [
            "Audit all SQL-building code for string concatenation",
            "Replace with parameterized queries or JPA named parameters",
            "Add input validation/sanitization layer at controller",
            "Run OWASP ZAP scan to verify fix",
        ],
    },
    {
        "keywords": ["jwt", "token", "logout", "session", "auth"],
        "fix": "Blacklist JWT tokens on logout using Redis with TTL",
        "code": (
            "public void logout(String token) {\n"
            "    long ttlMs = jwtUtil.getExpiration(token);\n"
            "    redisTemplate.opsForValue().set(\n"
            "        \"blacklist:\" + token,\n"
            "        \"invalidated\",\n"
            "        ttlMs,\n"
            "        TimeUnit.MILLISECONDS\n"
            "    );\n"
            "}\n\n"
            "public boolean isValid(String token) {\n"
            "    return !redisTemplate.hasKey(\"blacklist:\" + token)\n"
            "        && jwtUtil.validateToken(token);\n"
            "}"
        ),
        "type": "code_change",
        "steps": [
            "Add Redis dependency if not present",
            "Store token in blacklist on logout with expiry = token TTL",
            "Check blacklist in every authentication filter",
            "Test: verify token is rejected after logout",
        ],
    },
    {
        "keywords": ["race condition", "balance", "wallet", "inventory", "stock", "oversell"],
        "fix": "Use pessimistic locking (SELECT FOR UPDATE) for financial operations",
        "code": (
            "@Transactional\n"
            "public void deduct(Long entityId, BigDecimal amount) {\n"
            "    // SELECT FOR UPDATE — acquires row lock\n"
            "    Entity entity = repo.findByIdForUpdate(entityId);\n"
            "    if (entity.getBalance().compareTo(amount) < 0) {\n"
            "        throw new InsufficientResourceException();\n"
            "    }\n"
            "    entity.setBalance(entity.getBalance().subtract(amount));\n"
            "    repo.save(entity);\n"
            "}"
        ),
        "type": "code_change",
        "steps": [
            "Add @Lock(LockModeType.PESSIMISTIC_WRITE) or raw FOR UPDATE",
            "Ensure the entire check-then-act is inside one @Transactional",
            "Test with concurrent load: JMeter or Gatling with 100+ VUs",
            "Monitor for lock wait timeouts under high concurrency",
        ],
    },
]


def _match_rule(text: str) -> dict | None:
    text_lower = text.lower()
    for rule in RULE_PATTERNS:
        if any(kw in text_lower for kw in rule["keywords"]):
            return rule
    return None


def _fallback_fix(
    bug: BugReportInput,
    triage: TriageResult,
    similar: List[SimilarBug],
) -> FixRecommendation:
    full_text = " ".join(filter(None, [bug.title, bug.description, bug.error_logs]))

    rule = _match_rule(full_text)
    if rule:
        return FixRecommendation(
            suggested_fix=rule["fix"],
            code_snippet=rule["code"],
            explanation=(
                "Fix generated from BugBot's built-in pattern library. "
                "Ollama LLM is offline — start it with `ollama serve` for AI-powered fixes."
            ),
            confidence=0.70,
            fix_type=rule["type"],
            steps=rule["steps"],
            llm_powered=False,
        )

    # Use best similar bug resolution
    for s in similar:
        if s.resolution:
            return FixRecommendation(
                suggested_fix=f"Apply resolution from similar bug {s.id}: {s.resolution}",
                code_snippet=s.resolution_code,
                explanation=(
                    f"Derived from historically similar bug '{s.title}' "
                    f"(similarity: {s.similarity_score:.0%}). Adapt to your specific context."
                ),
                confidence=round(s.similarity_score * 0.85, 2),
                fix_type="code_change",
                steps=[
                    f"Review resolved bug {s.id} for full context",
                    "Understand the root cause described there",
                    "Apply the same pattern to the current codebase",
                    "Write a regression test to prevent recurrence",
                ],
                llm_powered=False,
            )

    # Generic fallback
    comps = triage.affected_components
    return FixRecommendation(
        suggested_fix=f"Investigate root cause in: {', '.join(comps[:2]) if comps else 'affected component'}",
        code_snippet=None,
        explanation=(
            "No pattern match found and Ollama is offline. "
            "Start Ollama: `ollama serve` then pull a model: `ollama pull codellama`"
        ),
        confidence=0.20,
        fix_type="code_change",
        steps=[
            "Read the full stack trace / error logs",
            "Reproduce the issue in a local environment",
            "Write a failing unit test",
            "Implement fix and verify the test passes",
            "Add to regression suite",
        ],
        llm_powered=False,
    )


def _build_llm_prompt(
    bug: BugReportInput,
    triage: TriageResult,
    similar: List[SimilarBug],
    context: CodeContext,
) -> str:
    similar_section = ""
    for s in similar[:2]:
        if s.resolution:
            similar_section += f"\n  - Bug '{s.title}' ({s.similarity_score:.0%} match): {s.resolution}"
            if s.resolution_code:
                similar_section += f"\n    Code: {s.resolution_code[:200]}"

    files_section = ""
    for f in context.affected_files[:3]:
        tag = " [UPLOADED]" if "[uploaded]" in f.filepath else ""
        files_section += f"\n  - {f.filename}{tag} (relevance: {f.relevance_score:.0%})"
        if f.snippet:
            files_section += f"\n```\n{f.snippet[:300]}\n```"
    # Append full content of uploaded source files for deep LLM analysis
    for uf in (bug.uploaded_files or []):
        if uf.file_type == "source":
            files_section += f"\n\n## Uploaded File: {uf.name}\n```\n{uf.content[:1500]}\n```"

    return f"""You are BugBot, an expert software debugger. Analyze this bug and return a JSON fix recommendation.

## Bug Report
Title: {bug.title}
Description: {bug.description}
Error Logs: {bug.error_logs or 'Not provided'}
File: {bug.filename or 'Unknown'}{f':{bug.line_number}' if bug.line_number else ''}

## Triage
Priority: {triage.priority} | Severity: {triage.severity} | Impact: {triage.impact_score}/10
Components: {', '.join(triage.affected_components) or 'Unknown'}
Summary: {triage.summary}

## Similar Historical Bugs{similar_section or ' None found'}

## Potentially Affected Code{files_section or ' No code context available'}

## Required JSON Response
Return ONLY this JSON, no other text:
{{
  "suggested_fix": "Clear, actionable fix description",
  "code_snippet": "Working code example or null",
  "explanation": "Why this fix resolves the root cause",
  "confidence": 0.85,
  "fix_type": "code_change",
  "steps": ["Step 1", "Step 2", "Step 3", "Step 4"]
}}

fix_type options: code_change | config_change | dependency_update | architectural_change
confidence: float 0.0-1.0"""


def generate_fix(
    bug: BugReportInput,
    triage: TriageResult,
    similar: List[SimilarBug],
    context: CodeContext,
) -> FixRecommendation:
    status = ollama_service.check_availability()

    if not status["available"]:
        return _fallback_fix(bug, triage, similar)

    prompt = _build_llm_prompt(bug, triage, similar, context)
    system = (
        "You are BugBot, an expert software engineer. "
        "Respond ONLY with valid JSON. No markdown, no explanation outside JSON."
    )

    result = ollama_service.generate_structured(prompt, system_prompt=system)

    if not result or "raw_response" in result:
        return _fallback_fix(bug, triage, similar)

    try:
        return FixRecommendation(
            suggested_fix=result.get("suggested_fix", "Review error and apply fix"),
            code_snippet=result.get("code_snippet"),
            explanation=result.get("explanation", ""),
            confidence=float(result.get("confidence", 0.7)),
            fix_type=result.get("fix_type", "code_change"),
            steps=result.get("steps", []),
            llm_powered=True,
        )
    except Exception:
        return _fallback_fix(bug, triage, similar)
