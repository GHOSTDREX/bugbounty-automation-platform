"""Finding read/update schemas."""
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.finding import FindingStatus, FindingType, Severity


class FindingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    job_id: uuid.UUID
    finding_type: FindingType
    severity: Severity
    status: FindingStatus
    title: str
    matched_at: str
    description: str | None
    tool: str
    metadata_json: dict
    is_new: bool
    notes: str | None
    created_at: datetime


class FindingStatusUpdate(BaseModel):
    status: FindingStatus | None = None
    notes: str | None = None
