"""Job model — a queued/running/completed recon or scan job against a target."""
from __future__ import annotations

import enum
import uuid
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.target import Target
    from app.models.finding import Finding


class JobType(str, enum.Enum):
    SUBDOMAIN_ENUM = "subdomain_enum"       # subfinder
    HTTP_PROBE = "http_probe"               # httpx
    CRAWL = "crawl"                         # katana
    VULN_SCAN = "vuln_scan"                 # nuclei
    PORT_SCAN = "port_scan"                 # naabu
    CONTENT_DISCOVERY = "content_discovery" # ffuf
    FULL_RECON = "full_recon"               # chained pipeline


class JobStatus(str, enum.Enum):
    QUEUED = "queued"
    RUNNING = "running"
    SUCCESS = "success"
    FAILED = "failed"
    CANCELLED = "cancelled"


class Job(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "jobs"

    job_type: Mapped[JobType] = mapped_column(
        Enum(JobType, values_callable=lambda obj: [e.value for e in obj]), nullable=False
    )
    status: Mapped[JobStatus] = mapped_column(
        Enum(JobStatus, values_callable=lambda obj: [e.value for e in obj]),
        default=JobStatus.QUEUED,
        nullable=False,
    )
    celery_task_id: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)

    started_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    raw_output_path: Mapped[str | None] = mapped_column(String(500), nullable=True)

    target_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("targets.id"), nullable=False)
    target: Mapped["Target"] = relationship(back_populates="jobs")

    findings: Mapped[list["Finding"]] = relationship(back_populates="job", cascade="all, delete-orphan")
