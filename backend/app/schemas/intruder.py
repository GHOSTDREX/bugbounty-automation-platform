"""Intruder request/response schemas — supports Burp-style attack types."""
import enum
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_TOTAL_REQUESTS = 50
MIN_DELAY_MS = 200
MAX_PAYLOADS_PER_POSITION = 50


class AttackType(str, enum.Enum):
    SNIPER = "sniper"
    BATTERING_RAM = "battering_ram"
    PITCHFORK = "pitchfork"
    CLUSTER_BOMB = "cluster_bomb"


class PositionPayloads(BaseModel):
    position: int = Field(ge=1, le=8, description="Matches {{N}} in the template.")
    base_value: str = Field(default="", max_length=1000, description="Value used when this position isn't being fuzzed.")
    payloads: list[str] = Field(min_length=1, max_length=MAX_PAYLOADS_PER_POSITION)

    @field_validator("payloads")
    @classmethod
    def strip_and_filter(cls, v: list[str]) -> list[str]:
        cleaned = [p.strip() for p in v if p.strip() != ""]
        if not cleaned:
            raise ValueError("At least one non-empty payload is required per position.")
        return cleaned


class IntruderRun(BaseModel):
    target_id: uuid.UUID
    method: str = Field(default="GET", pattern="^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$")
    path_template: str = Field(default="/{{1}}", max_length=2000)
    headers: dict[str, str] = Field(default_factory=dict)
    body_template: str | None = None
    attack_type: AttackType = AttackType.SNIPER
    positions: list[PositionPayloads] = Field(min_length=1, max_length=8)
    delay_ms: int = Field(default=MIN_DELAY_MS, ge=MIN_DELAY_MS, le=10_000)

    @model_validator(mode="after")
    def check_positions_referenced(self) -> "IntruderRun":
        combined = f"{self.path_template}\n{self.body_template or ''}\n{' '.join(self.headers.values())}"
        for p in self.positions:
            if f"{{{{{p.position}}}}}" not in combined:
                raise ValueError(f"Position {{{{{p.position}}}}} is defined but not used anywhere in the template.")
        if self.attack_type == AttackType.PITCHFORK and len(self.positions) < 2:
            raise ValueError("Pitchfork requires at least 2 positions.")
        return self


class IntruderResultRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    batch_id: uuid.UUID | None
    payload_value: str | None
    method: str
    url: str
    response_status: int | None
    response_body: str | None
    response_time_ms: int | None
    error_message: str | None
    created_at: datetime
