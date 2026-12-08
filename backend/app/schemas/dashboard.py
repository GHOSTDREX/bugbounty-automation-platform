"""Dashboard aggregate schema."""
from pydantic import BaseModel


class SeverityBreakdown(BaseModel):
    info: int = 0
    low: int = 0
    medium: int = 0
    high: int = 0
    critical: int = 0


class DashboardStats(BaseModel):
    total_programs: int
    total_targets: int
    total_jobs: int
    jobs_running: int
    total_findings: int
    severity_breakdown: SeverityBreakdown
    recent_findings: list["FindingRead"] = []


from app.schemas.finding import FindingRead  # noqa: E402
DashboardStats.model_rebuild()
