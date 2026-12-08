"""Third-party integration endpoints — currently Bugcrowd."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, get_program_repo, get_target_repo
from app.models.user import User
from app.repositories.program_repository import ProgramRepository
from app.repositories.target_repository import TargetRepository
from app.schemas.integration import (
    BugcrowdConnectRequest,
    BugcrowdImportResult,
    BugcrowdStatus,
    BugcrowdSubmission,
)
from app.services.bugcrowd_service import BugcrowdError, BugcrowdService

router = APIRouter(prefix="/integrations/bugcrowd", tags=["integrations"])


@router.post("/connect", response_model=BugcrowdStatus, status_code=status.HTTP_201_CREATED)
def connect(
    payload: BugcrowdConnectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = BugcrowdService(db)
    try:
        connection = service.connect(payload.api_token, current_user)
        return BugcrowdStatus(connected=True, connected_at=connection.created_at)
    except BugcrowdError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/status", response_model=BugcrowdStatus)
def status_check(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service = BugcrowdService(db)
    connection = service.status(current_user)
    if not connection:
        return BugcrowdStatus(connected=False)
    return BugcrowdStatus(connected=True, connected_at=connection.created_at)


@router.delete("/disconnect", status_code=status.HTTP_204_NO_CONTENT)
def disconnect(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service = BugcrowdService(db)
    service.disconnect(current_user)


@router.post("/import", response_model=BugcrowdImportResult)
def import_scope(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    program_repo: ProgramRepository = Depends(get_program_repo),
    target_repo: TargetRepository = Depends(get_target_repo),
):
    service = BugcrowdService(db, program_repo, target_repo)
    try:
        return service.import_scope(current_user)
    except BugcrowdError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/submissions", response_model=list[BugcrowdSubmission])
def list_submissions(
    limit: int = 25,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = BugcrowdService(db)
    try:
        return service.list_submissions(current_user, limit)
    except BugcrowdError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
