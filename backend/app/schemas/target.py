"""Target CRUD + bulk import schemas."""
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.target import TargetType


class TargetBase(BaseModel):
    value: str = Field(min_length=1, max_length=500)
    type: TargetType = TargetType.DOMAIN
    in_scope: bool = True
    notes: str | None = None
    auth_cookie: str | None = Field(default=None, max_length=2000)

    @field_validator("value")
    @classmethod
    def strip_value(cls, v: str) -> str:
        v = v.strip().lower()
        if not v:
            raise ValueError("Target value cannot be empty")
        return v


class TargetCreate(TargetBase):
    pass


class TargetBulkImport(BaseModel):
    raw_lines: str
    default_type: TargetType = TargetType.DOMAIN


class TargetUpdate(BaseModel):
    in_scope: bool | None = None
    notes: str | None = None
    auth_cookie: str | None = None


class TargetRead(TargetBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    program_id: uuid.UUID
    created_at: datetime
