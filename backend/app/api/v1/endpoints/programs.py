"""Program CRUD endpoints."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, get_job_repo, get_program_repo, get_target_repo
from app.models.user import User
from app.repositories.job_repository import JobRepository
from app.repositories.program_repository import ProgramRepository
from app.repositories.target_repository import TargetRepository
from app.schemas.job import JobRead
from app.schemas.program import ProgramCreate, ProgramRead, ProgramUpdate
from app.services.program_service import ProgramNotFoundError, ProgramService

router = APIRouter(prefix="/programs", tags=["programs"])


def _to_read(program) -> ProgramRead:
    data = ProgramRead.model_validate(program)
    data.target_count = len(program.targets)
    return data


@router.post("", response_model=ProgramRead, status_code=status.HTTP_201_CREATED)
def create_program(
    payload: ProgramCreate,
    current_user: User = Depends(get_current_user),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    service = ProgramService(program_repo)
    program = service.create(payload, current_user)
    return _to_read(program)


@router.get("", response_model=list[ProgramRead])
def list_programs(
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    service = ProgramService(program_repo)
    return [_to_read(p) for p in service.list_for_owner(current_user, skip, limit)]


@router.get("/{program_id}", response_model=ProgramRead)
def get_program(
    program_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    service = ProgramService(program_repo)
    try:
        return _to_read(service.get_owned(program_id, current_user))
    except ProgramNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.patch("/{program_id}", response_model=ProgramRead)
def update_program(
    program_id: uuid.UUID,
    payload: ProgramUpdate,
    current_user: User = Depends(get_current_user),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    service = ProgramService(program_repo)
    try:
        return _to_read(service.update(program_id, payload, current_user))
    except ProgramNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.delete("/{program_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_program(
    program_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    service = ProgramService(program_repo)
    try:
        service.delete(program_id, current_user)
    except ProgramNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/{program_id}/run-full-assessment", response_model=list[JobRead], status_code=status.HTTP_201_CREATED)
def run_full_assessment(
    program_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    program_repo: ProgramRepository = Depends(get_program_repo),
    target_repo: TargetRepository = Depends(get_target_repo),
    job_repo: JobRepository = Depends(get_job_repo),
):
    """Queues a full recon chain against every in-scope target in the program at once."""
    service = ProgramService(program_repo, target_repo, job_repo)
    try:
        return service.run_full_assessment(program_id, current_user)
    except ProgramNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
