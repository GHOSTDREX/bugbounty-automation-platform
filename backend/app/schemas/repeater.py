"""Repeater request/response schemas."""
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class RepeaterSend(BaseModel):
    target_id: uuid.UUID
    method: str = Field(default="GET", pattern="^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$")
    path: str = Field(default="/", max_length=2000)
    headers: dict[str, str] = Field(default_factory=dict)
    body: str | None = None


class RepeaterRequestRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    target_id: uuid.UUID
    method: str
    url: str
    request_headers: dict
    request_body: str | None
    response_status: int | None
    response_headers: dict
    response_body: str | None
    response_time_ms: int | None
    error_message: str | None
    created_at: datetime
