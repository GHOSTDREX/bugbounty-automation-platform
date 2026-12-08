"""Repeater endpoints — send a manual HTTP request against an in-scope target."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, get_target_repo
from app.models.user import User
from app.repositories.target_repository import TargetRepository
from app.schemas.repeater import RepeaterRequestRead, RepeaterSend
from app.services.repeater_service import RepeaterError, RepeaterService

router = APIRouter(prefix="/repeater", tags=["repeater"])


@router.post("/send", response_model=RepeaterRequestRead, status_code=status.HTTP_201_CREATED)
def send_repeater_request(
    payload: RepeaterSend,
    current_user: User = Depends(get_current_user),
    target_repo: TargetRepository = Depends(get_target_repo),
    db: Session = Depends(get_db),
):
    service = RepeaterService(target_repo, db)
    try:
        return service.send(payload, current_user)
    except RepeaterError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/target/{target_id}", response_model=list[RepeaterRequestRead])
def list_repeater_history(
    target_id: uuid.UUID,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    target_repo: TargetRepository = Depends(get_target_repo),
    db: Session = Depends(get_db),
):
    service = RepeaterService(target_repo, db)
    try:
        return service.list_for_target(target_id, current_user, limit)
    except RepeaterError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
