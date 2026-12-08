"""Job schemas — recon/scan job lifecycle."""
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.job import JobStatus, JobType


class JobCreate(BaseModel):
    target_id: uuid.UUID
    job_type: JobType


class JobRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    target_id: uuid.UUID
    job_type: JobType
    status: JobStatus
    celery_task_id: str | None
    started_at: datetime | None
    finished_at: datetime | None
    error_message: str | None
    created_at: datetime
