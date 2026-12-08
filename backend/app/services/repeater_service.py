"""
Repeater business logic.

Sends a single, user-crafted HTTP request against a target the user has
already added to one of their programs, and records the request/response
for later review — the core of a Burp-style "Repeater" tool.

Safety boundary: this only ever sends to a host that matches an existing
Target row owned by the current user. It does not accept an arbitrary
URL — the host is derived from the stored Target, and the caller only
supplies the path, method, headers, and body.

_execute_http_request is shared with IntruderService so both tools use
identical transport logic.
"""
import time
import uuid

import httpx as httpx_client

from app.core.logging import get_logger
from app.models.repeater import RepeaterRequest
from app.models.user import User
from app.repositories.target_repository import TargetRepository
from app.schemas.repeater import RepeaterSend

logger = get_logger(__name__)

REQUEST_TIMEOUT_SECONDS = 15
MAX_BODY_CHARS = 200_000  # guard against storing huge/binary responses


class RepeaterError(Exception):
    pass


def build_target_url(target_value: str, path: str) -> str:
    base = target_value
    if not base.startswith("http://") and not base.startswith("https://"):
        base = f"https://{base}"
    base = base.rstrip("/")
    path = path if path.startswith("/") else f"/{path}"
    return f"{base}{path}"


def execute_http_request(
    method: str, url: str, headers: dict[str, str] | None, body: str | None
) -> dict:
    """Sends one HTTP request and returns a dict of result fields ready to attach to a RepeaterRequest."""
    result: dict = {}
    start = time.monotonic()
    try:
        with httpx_client.Client(timeout=REQUEST_TIMEOUT_SECONDS, follow_redirects=True) as client:
            response = client.request(
                method,
                url,
                headers=headers or None,
                content=body.encode() if body else None,
            )
        elapsed_ms = int((time.monotonic() - start) * 1000)
        result["response_status"] = response.status_code
        result["response_headers"] = dict(response.headers)
        result["response_body"] = response.text[:MAX_BODY_CHARS]
        result["response_time_ms"] = elapsed_ms
    except Exception as e:  # noqa: BLE001 — surface any transport error rather than crash
        result["error_message"] = str(e)
    return result


class RepeaterService:
    def __init__(self, target_repo: TargetRepository, db):
        self.target_repo = target_repo
        self.db = db

    def resolve_target(self, target_id: uuid.UUID, owner: User):
        target = self.target_repo.get(target_id)
        if not target or target.program.owner_id != owner.id:
            raise RepeaterError("Target not found or not owned by this user.")
        if not target.in_scope:
            raise RepeaterError("Target is marked out of scope; refusing to send a request.")
        return target

    def send(self, payload: RepeaterSend, owner: User) -> RepeaterRequest:
        target = self.resolve_target(payload.target_id, owner)
        full_url = build_target_url(target.value, payload.path)

        record = RepeaterRequest(
            method=payload.method,
            url=full_url,
            request_headers=payload.headers,
            request_body=payload.body,
            target_id=target.id,
            user_id=owner.id,
        )
        result = execute_http_request(payload.method, full_url, payload.headers, payload.body)
        for k, v in result.items():
            setattr(record, k, v)

        if record.error_message:
            logger.warning("Repeater request failed: %s %s -> %s", payload.method, full_url, record.error_message)
        else:
            logger.info(
                "Repeater: %s %s -> %s in %dms",
                payload.method, full_url, record.response_status, record.response_time_ms,
            )

        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def list_for_target(self, target_id: uuid.UUID, owner: User, limit: int = 50) -> list[RepeaterRequest]:
        self.resolve_target(target_id, owner)
        from sqlalchemy import select

        stmt = (
            select(RepeaterRequest)
            .where(RepeaterRequest.target_id == target_id, RepeaterRequest.user_id == owner.id)
            .order_by(RepeaterRequest.created_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())
