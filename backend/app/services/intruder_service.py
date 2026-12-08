"""
Intruder business logic — Burp-style attack types (Sniper, Battering Ram,
Pitchfork, Cluster Bomb) against numbered {{N}} positions in a request
template.

Hard safety limits, enforced server-side regardless of what the client
requests or how many payloads/positions are combined:
- MAX_TOTAL_REQUESTS requests per run, computed and checked BEFORE any
  request is sent (this is what stops Cluster Bomb from exploding —
  5 positions x 10 payloads each would be 100,000 requests uncapped).
- MIN_DELAY_MS minimum delay between requests.
These exist specifically to prevent this tool from being usable as an
accidental denial-of-service against a live target.
"""
import itertools
import time
import uuid

from app.core.logging import get_logger
from app.models.repeater import RepeaterRequest
from app.models.user import User
from app.repositories.target_repository import TargetRepository
from app.schemas.intruder import MAX_TOTAL_REQUESTS, AttackType, IntruderRun, PositionPayloads
from app.services.repeater_service import RepeaterError, build_target_url, execute_http_request

logger = get_logger(__name__)


def _substitute(template: str, values: dict[int, str]) -> str:
    result = template
    for pos, val in values.items():
        result = result.replace(f"{{{{{pos}}}}}", val)
    return result


def _plan_sniper(positions: list[PositionPayloads]) -> list[dict[int, str]]:
    plans: list[dict[int, str]] = []
    base = {p.position: p.base_value for p in positions}
    for target_pos in positions:
        for payload in target_pos.payloads:
            values = dict(base)
            values[target_pos.position] = payload
            plans.append(values)
    return plans


def _plan_battering_ram(positions: list[PositionPayloads]) -> list[dict[int, str]]:
    # Same payload string inserted into every marked position, each iteration.
    payloads = positions[0].payloads
    return [{p.position: payload for p in positions} for payload in payloads]


def _plan_pitchfork(positions: list[PositionPayloads]) -> list[dict[int, str]]:
    n = min(len(p.payloads) for p in positions)
    return [{p.position: p.payloads[i] for p in positions} for i in range(n)]


def _plan_cluster_bomb(positions: list[PositionPayloads]) -> list[dict[int, str]]:
    combos = itertools.product(*[p.payloads for p in positions])
    return [{positions[i].position: combo[i] for i in range(len(positions))} for combo in combos]


_PLANNERS = {
    AttackType.SNIPER: _plan_sniper,
    AttackType.BATTERING_RAM: _plan_battering_ram,
    AttackType.PITCHFORK: _plan_pitchfork,
    AttackType.CLUSTER_BOMB: _plan_cluster_bomb,
}


def estimate_request_count(attack_type: AttackType, positions: list[PositionPayloads]) -> int:
    return len(_PLANNERS[attack_type](positions))


class IntruderService:
    def __init__(self, target_repo: TargetRepository, db):
        self.target_repo = target_repo
        self.db = db

    def _resolve_target(self, target_id: uuid.UUID, owner: User):
        target = self.target_repo.get(target_id)
        if not target or target.program.owner_id != owner.id:
            raise RepeaterError("Target not found or not owned by this user.")
        if not target.in_scope:
            raise RepeaterError("Target is marked out of scope; refusing to send requests.")
        return target

    def run(self, payload: IntruderRun, owner: User) -> list[RepeaterRequest]:
        target = self._resolve_target(payload.target_id, owner)

        plan = _PLANNERS[payload.attack_type](payload.positions)
        if len(plan) > MAX_TOTAL_REQUESTS:
            raise RepeaterError(
                f"This {payload.attack_type.value} run would send {len(plan)} requests, "
                f"which exceeds the {MAX_TOTAL_REQUESTS}-request cap. Reduce your payload list(s)."
            )
        if not plan:
            raise RepeaterError("This configuration produces zero requests — check your payload lists.")

        batch_id = uuid.uuid4()
        results: list[RepeaterRequest] = []

        logger.info(
            "Intruder batch %s starting: %s attack, %d request(s) against %s, %dms delay",
            batch_id, payload.attack_type.value, len(plan), target.value, payload.delay_ms,
        )

        for i, values in enumerate(plan):
            path = _substitute(payload.path_template, values)
            headers = {k: _substitute(v, values) for k, v in payload.headers.items()}
            body = _substitute(payload.body_template, values) if payload.body_template else None
            full_url = build_target_url(target.value, path)
            payload_label = ", ".join(f"{{{{{k}}}}}={v}" for k, v in sorted(values.items()))

            record = RepeaterRequest(
                method=payload.method,
                url=full_url,
                request_headers=headers,
                request_body=body,
                batch_id=batch_id,
                payload_value=payload_label[:1000],
                target_id=target.id,
                user_id=owner.id,
            )
            result = execute_http_request(payload.method, full_url, headers, body)
            for k, v in result.items():
                setattr(record, k, v)

            self.db.add(record)
            results.append(record)

            if i < len(plan) - 1:
                time.sleep(payload.delay_ms / 1000)

        self.db.commit()
        for r in results:
            self.db.refresh(r)

        logger.info("Intruder batch %s complete: %d request(s) sent", batch_id, len(results))
        return results

    def list_batch(self, batch_id: uuid.UUID, owner: User) -> list[RepeaterRequest]:
        from sqlalchemy import select

        stmt = (
            select(RepeaterRequest)
            .where(RepeaterRequest.batch_id == batch_id, RepeaterRequest.user_id == owner.id)
            .order_by(RepeaterRequest.created_at.asc())
        )
        return list(self.db.scalars(stmt).all())
