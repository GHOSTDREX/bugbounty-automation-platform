"""Bugcrowd integration schemas."""
from datetime import datetime

from pydantic import BaseModel, Field


class BugcrowdConnectRequest(BaseModel):
    api_token: str = Field(min_length=10, max_length=500)


class BugcrowdStatus(BaseModel):
    connected: bool
    connected_at: datetime | None = None


class BugcrowdImportResult(BaseModel):
    programs_found: int
    programs_imported: int
    targets_imported: int
    skipped_existing: int


class BugcrowdSubmission(BaseModel):
    id: str
    title: str
    status: str
    severity: str | None = None
    program_name: str | None = None
    submitted_at: str | None = None
