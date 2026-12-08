"""Target model — an in-scope asset (domain/IP/URL) belonging to a program."""
from __future__ import annotations

import enum
import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Enum, ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.program import Program
    from app.models.job import Job


class TargetType(str, enum.Enum):
    DOMAIN = "domain"
    WILDCARD = "wildcard"
    IP = "ip"
    URL = "url"


class Target(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "targets"

    value: Mapped[str] = mapped_column(String(500), nullable=False, index=True)
    type: Mapped[TargetType] = mapped_column(Enum(TargetType, values_callable=lambda obj: [e.value for e in obj]), nullable=False, default=TargetType.DOMAIN)
    in_scope: Mapped[bool] = mapped_column(Boolean, default=True)
    notes: Mapped[str | None] = mapped_column(String(1000), nullable=True)

    # Optional session cookie for a legitimate test account the user owns on
    # this target, so authenticated pages can be crawled/scanned instead of
    # stopping at a login wall. Never used to attempt unauthorized access —
    # it's purely "carry this cookie I already have" on outgoing requests.
    auth_cookie: Mapped[str | None] = mapped_column(String(2000), nullable=True)

    program_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("programs.id"), nullable=False)
    program: Mapped["Program"] = relationship(back_populates="targets")

    jobs: Mapped[list["Job"]] = relationship(back_populates="target", cascade="all, delete-orphan")
