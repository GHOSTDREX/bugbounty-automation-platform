"""Program CRUD schemas."""
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ProgramBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    platform: str | None = None
    description: str | None = None
    policy_url: str | None = None
    is_active: bool = True


class ProgramCreate(ProgramBase):
    pass


class ProgramUpdate(BaseModel):
    name: str | None = None
    platform: str | None = None
    description: str | None = None
    policy_url: str | None = None
    is_active: bool | None = None


class ProgramRead(ProgramBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    target_count: int = 0
