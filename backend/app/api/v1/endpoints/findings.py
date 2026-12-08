"""Finding read/update endpoints."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, get_finding_repo, get_job_repo, get_program_repo
from app.models.user import User
from app.repositories.finding_repository import FindingRepository
from app.repositories.job_repository import JobRepository
from app.repositories.program_repository import ProgramRepository
from app.schemas.finding import FindingRead, FindingStatusUpdate
from app.services.finding_service import FindingError, FindingService

router = APIRouter(prefix="/findings", tags=["findings"])


@router.get("/job/{job_id}", response_model=list[FindingRead])
def list_findings_for_job(
    job_id: uuid.UUID,
    skip: int = 0,
    limit: int = 500,
    current_user: User = Depends(get_current_user),
    finding_repo: FindingRepository = Depends(get_finding_repo),
    job_repo: JobRepository = Depends(get_job_repo),
):
    service = FindingService(finding_repo, job_repo)
    try:
        return service.list_for_job(job_id, current_user, skip, limit)
    except FindingError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get("/program/{program_id}", response_model=list[FindingRead])
def list_findings_for_program(
    program_id: uuid.UUID,
    skip: int = 0,
    limit: int = 1000,
    current_user: User = Depends(get_current_user),
    finding_repo: FindingRepository = Depends(get_finding_repo),
    job_repo: JobRepository = Depends(get_job_repo),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    service = FindingService(finding_repo, job_repo, program_repo)
    try:
        return service.list_for_program(program_id, current_user, skip, limit)
    except FindingError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.patch("/{finding_id}", response_model=FindingRead)
def update_finding(
    finding_id: uuid.UUID,
    payload: FindingStatusUpdate,
    current_user: User = Depends(get_current_user),
    finding_repo: FindingRepository = Depends(get_finding_repo),
    job_repo: JobRepository = Depends(get_job_repo),
):
    service = FindingService(finding_repo, job_repo)
    try:
        return service.update_status(finding_id, payload, current_user)
    except FindingError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
