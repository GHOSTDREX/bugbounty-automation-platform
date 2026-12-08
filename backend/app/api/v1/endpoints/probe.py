"""Bulk subdomain probing — check liveness of many discovered hosts at once."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, get_job_repo, get_target_repo
from app.models.user import User
from app.repositories.job_repository import JobRepository
from app.repositories.target_repository import TargetRepository
from app.schemas.job import JobRead
from app.schemas.probe import BulkProbeRequest
from app.services.probe_service import ProbeError, ProbeService

router = APIRouter(prefix="/probe", tags=["probe"])


@router.post("/bulk", response_model=JobRead, status_code=status.HTTP_201_CREATED)
def bulk_probe(
    payload: BulkProbeRequest,
    current_user: User = Depends(get_current_user),
    job_repo: JobRepository = Depends(get_job_repo),
    target_repo: TargetRepository = Depends(get_target_repo),
    db: Session = Depends(get_db),
):
    """
    Synchronous (not queued via Celery) since it's typically a quick,
    bounded batch — runs immediately and returns the completed job.
    """
    service = ProbeService(job_repo, target_repo, db)
    try:
        return service.bulk_probe(payload.target_id, payload.hosts, current_user)
    except ProbeError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
