"""Finding model — a structured result produced by a scanner (subdomain, live host, endpoint, or vuln)."""
from __future__ import annotations

import enum
import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Enum, ForeignKey, JSON, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

# Use JSONB on Postgres, but fall back to generic JSON elsewhere (e.g. SQLite
# in unit tests), so the model stays portable across test/dev environments.
JSONType = JSONB().with_variant(JSON(), "sqlite")

from app.db.base_class import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.job import Job


class FindingType(str, enum.Enum):
    SUBDOMAIN = "subdomain"
    LIVE_HOST = "live_host"
    ENDPOINT = "endpoint"
    VULNERABILITY = "vulnerability"


class Severity(str, enum.Enum):
    INFO = "info"
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class FindingStatus(str, enum.Enum):
    NEW = "new"
    TRIAGED = "triaged"
    REPORTED = "reported"
    RESOLVED = "resolved"
    FALSE_POSITIVE = "false_positive"


class Finding(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "findings"

    finding_type: Mapped[FindingType] = mapped_column(
        Enum(FindingType, values_callable=lambda obj: [e.value for e in obj]), nullable=False
    )
    severity: Mapped[Severity] = mapped_column(
        Enum(Severity, values_callable=lambda obj: [e.value for e in obj]), default=Severity.INFO, nullable=False
    )
    status: Mapped[FindingStatus] = mapped_column(
        Enum(FindingStatus, values_callable=lambda obj: [e.value for e in obj]),
        default=FindingStatus.NEW,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    matched_at: Mapped[str] = mapped_column(String(1000), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    tool: Mapped[str] = mapped_column(String(100), nullable=False)
    metadata_json: Mapped[dict] = mapped_column(JSONType, default=dict)
    is_new: Mapped[bool] = mapped_column(default=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    job_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("jobs.id"), nullable=False)
    job: Mapped["Job"] = relationship(back_populates="findings")
