"""Program model — a bug bounty program owned by a user, containing targets."""
from __future__ import annotations

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.target import Target
    from app.models.user import User


class Program(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "programs"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    platform: Mapped[str | None] = mapped_column(String(100), nullable=True)  # e.g. HackerOne, Bugcrowd, self-hosted
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    policy_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)

    owner_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    owner: Mapped["User"] = relationship(back_populates="programs")

    targets: Mapped[list["Target"]] = relationship(back_populates="program", cascade="all, delete-orphan")
