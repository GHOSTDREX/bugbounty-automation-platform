"""RepeaterRequest model — a manually-crafted HTTP request and its response.

Powers both Repeater (single request) and Intruder (a batch of requests
sharing a batch_id, each with a different payload substituted in).
"""
from __future__ import annotations

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import JSON, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSON as PG_JSON, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base, TimestampMixin, UUIDPrimaryKeyMixin

JSONType = PG_JSON().with_variant(JSON(), "sqlite")

if TYPE_CHECKING:
    from app.models.target import Target
    from app.models.user import User


class RepeaterRequest(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "repeater_requests"

    method: Mapped[str] = mapped_column(String(10), nullable=False)
    url: Mapped[str] = mapped_column(String(2000), nullable=False)
    request_headers: Mapped[dict] = mapped_column(JSONType, default=dict)
    request_body: Mapped[str | None] = mapped_column(Text, nullable=True)

    response_status: Mapped[int | None] = mapped_column(Integer, nullable=True)
    response_headers: Mapped[dict] = mapped_column(JSONType, default=dict)
    response_body: Mapped[str | None] = mapped_column(Text, nullable=True)
    response_time_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Set when this request was fired as part of an Intruder batch run.
    batch_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    payload_value: Mapped[str | None] = mapped_column(String(1000), nullable=True)

    target_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("targets.id"), nullable=False)
    target: Mapped["Target"] = relationship()

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    user: Mapped["User"] = relationship()
