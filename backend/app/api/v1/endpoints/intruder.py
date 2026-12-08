"""Intruder endpoints — Burp-style attack types against an in-scope target."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, get_target_repo
from app.models.user import User
from app.repositories.target_repository import TargetRepository
from app.schemas.intruder import AttackType, IntruderResultRead, IntruderRun, PositionPayloads
from app.services.intruder_service import IntruderService, estimate_request_count
from app.services.repeater_service import RepeaterError

router = APIRouter(prefix="/intruder", tags=["intruder"])


@router.post("/estimate", response_model=int)
def estimate_count(payload: IntruderRun, current_user: User = Depends(get_current_user)):
    """Returns how many requests this configuration would send, without sending any."""
    return estimate_request_count(payload.attack_type, payload.positions)


@router.post("/run", response_model=list[IntruderResultRead], status_code=status.HTTP_201_CREATED)
def run_intruder_batch(
    payload: IntruderRun,
    current_user: User = Depends(get_current_user),
    target_repo: TargetRepository = Depends(get_target_repo),
    db: Session = Depends(get_db),
):
    service = IntruderService(target_repo, db)
    try:
        return service.run(payload, current_user)
    except RepeaterError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/batch/{batch_id}", response_model=list[IntruderResultRead])
def get_intruder_batch(
    batch_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    target_repo: TargetRepository = Depends(get_target_repo),
    db: Session = Depends(get_db),
):
    service = IntruderService(target_repo, db)
    return service.list_batch(batch_id, current_user)
