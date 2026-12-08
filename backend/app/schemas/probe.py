"""Bulk-probe schemas — check liveness of multiple discovered subdomains at once."""
import uuid

from pydantic import BaseModel, Field


class BulkProbeRequest(BaseModel):
    target_id: uuid.UUID
    hosts: list[str] = Field(min_length=1, max_length=200)
