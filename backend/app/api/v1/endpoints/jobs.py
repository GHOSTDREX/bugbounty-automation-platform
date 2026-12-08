"""Job (recon/scan) endpoints: queue jobs and inspect status/history."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, get_job_repo, get_target_repo
from app.models.user import User
from app.repositories.job_repository import JobRepository
from app.repositories.target_repository import TargetRepository
from app.schemas.job import JobCreate, JobRead
from app.services.job_service import JobError, JobService

router = APIRouter(prefix="/jobs", tags=["jobs"])


def _service(job_repo: JobRepository, target_repo: TargetRepository) -> JobService:
    return JobService(job_repo, target_repo)


@router.post("", response_model=JobRead, status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobCreate,
    current_user: User = Depends(get_current_user),
    job_repo: JobRepository = Depends(get_job_repo),
    target_repo: TargetRepository = Depends(get_target_repo),
):
    try:
        return _service(job_repo, target_repo).create(payload, current_user)
    except JobError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/target/{target_id}", response_model=list[JobRead])
def list_jobs_for_target(
    target_id: uuid.UUID,
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    job_repo: JobRepository = Depends(get_job_repo),
    target_repo: TargetRepository = Depends(get_target_repo),
):
    try:
        return _service(job_repo, target_repo).list_for_target(target_id, current_user, skip, limit)
    except JobError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get("/{job_id}", response_model=JobRead)
def get_job(
    job_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    job_repo: JobRepository = Depends(get_job_repo),
    target_repo: TargetRepository = Depends(get_target_repo),
):
    try:
        return _service(job_repo, target_repo).get_owned(job_id, current_user)
    except JobError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job(
    job_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    job_repo: JobRepository = Depends(get_job_repo),
    target_repo: TargetRepository = Depends(get_target_repo),
):
    try:
        _service(job_repo, target_repo).delete(job_id, current_user)
    except JobError as e:
        code = status.HTTP_409_CONFLICT if "running" in str(e).lower() else status.HTTP_404_NOT_FOUND
        raise HTTPException(status_code=code, detail=str(e))
