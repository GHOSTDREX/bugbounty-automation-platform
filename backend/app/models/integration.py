"""BugcrowdConnection model — one encrypted API token per user, linking their Bugcrowd account."""
from __future__ import annotations

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.user import User


class BugcrowdConnection(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "bugcrowd_connections"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), unique=True, nullable=False
    )
    encrypted_token: Mapped[str] = mapped_column(String(1000), nullable=False)
    bugcrowd_username: Mapped[str | None] = mapped_column(String(255), nullable=True)

    user: Mapped["User"] = relationship()
