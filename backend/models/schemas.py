from pydantic import BaseModel, Field
from typing import Optional, List
from enum import Enum


class Priority(str, Enum):
    P0 = "P0"
    P1 = "P1"
    P2 = "P2"
    P3 = "P3"


class Severity(str, Enum):
    CRITICAL = "Critical"
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"


class BugStatus(str, Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    CLOSED = "closed"


class UploadedFile(BaseModel):
    name: str = Field(..., description="Filename e.g. UserService.java")
    content: str = Field(..., description="Full file content as text")
    file_type: str = Field("source", description="log | source | context")


class BugReportInput(BaseModel):
    title: str = Field(..., description="Bug title")
    description: str = Field(..., description="Detailed bug description")
    error_logs: Optional[str] = Field(None, description="Error logs or stack trace")
    filename: Optional[str] = Field(None, description="Source file where error occurred")
    line_number: Optional[int] = Field(None, description="Line number of error")
    additional_context: Optional[str] = Field(None, description="Any additional context")
    uploaded_files: Optional[List[UploadedFile]] = Field(
        default=[], description="Files uploaded by user - analyzed in memory, never stored on disk"
    )


class TriageResult(BaseModel):
    priority: Priority
    severity: Severity
    impact_score: float = Field(..., ge=0, le=10)
    summary: str
    affected_components: List[str] = []
    keywords_detected: List[str] = []
    reasoning: str


class SimilarBug(BaseModel):
    id: str
    title: str
    similarity_score: float
    priority: Optional[str] = None
    status: str
    resolution: Optional[str] = None
    resolution_code: Optional[str] = None
    tags: List[str] = []


class CodeFile(BaseModel):
    filename: str
    filepath: str
    relevance_score: float
    relevant_functions: List[str] = []
    snippet: Optional[str] = None


class CodeContext(BaseModel):
    affected_files: List[CodeFile] = []
    related_jira_refs: List[str] = []
    related_docs: List[str] = []
    analysis_notes: str


class FixRecommendation(BaseModel):
    suggested_fix: str
    code_snippet: Optional[str] = None
    explanation: str
    confidence: float = Field(..., ge=0, le=1)
    fix_type: str
    steps: List[str] = []
    llm_powered: bool = False


class BugAnalysisResult(BaseModel):
    bug_id: str
    input: BugReportInput
    triage: TriageResult
    similar_bugs: List[SimilarBug] = []
    code_context: CodeContext
    fix_recommendation: FixRecommendation
    analysis_time_ms: int


class BugRecord(BaseModel):
    id: str
    title: str
    description: str
    error_logs: Optional[str] = None
    filename: Optional[str] = None
    line_number: Optional[int] = None
    severity: Optional[str] = None
    priority: Optional[str] = None
    status: str = "open"
    resolution: Optional[str] = None
    resolution_code: Optional[str] = None
    created_at: Optional[str] = None
    resolved_at: Optional[str] = None
    tags: List[str] = []
    summary: Optional[str] = None
    impact_score: Optional[float] = None


BugReportInput.model_rebuild()
