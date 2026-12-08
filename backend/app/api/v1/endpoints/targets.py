"""Target CRUD + bulk import endpoints (nested under a program)."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, get_program_repo, get_target_repo
from app.models.user import User
from app.repositories.program_repository import ProgramRepository
from app.repositories.target_repository import TargetRepository
from app.schemas.target import TargetBulkImport, TargetCreate, TargetRead, TargetUpdate
from app.services.target_service import TargetError, TargetService

router = APIRouter(prefix="/programs/{program_id}/targets", tags=["targets"])


def _service(target_repo: TargetRepository, program_repo: ProgramRepository) -> TargetService:
    return TargetService(target_repo, program_repo)


@router.post("", response_model=TargetRead, status_code=status.HTTP_201_CREATED)
def create_target(
    program_id: uuid.UUID,
    payload: TargetCreate,
    current_user: User = Depends(get_current_user),
    target_repo: TargetRepository = Depends(get_target_repo),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    try:
        return _service(target_repo, program_repo).create(program_id, payload, current_user)
    except TargetError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/bulk-import", response_model=list[TargetRead], status_code=status.HTTP_201_CREATED)
def bulk_import_targets(
    program_id: uuid.UUID,
    payload: TargetBulkImport,
    current_user: User = Depends(get_current_user),
    target_repo: TargetRepository = Depends(get_target_repo),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    try:
        return _service(target_repo, program_repo).bulk_import(program_id, payload, current_user)
    except TargetError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("", response_model=list[TargetRead])
def list_targets(
    program_id: uuid.UUID,
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    target_repo: TargetRepository = Depends(get_target_repo),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    try:
        return _service(target_repo, program_repo).list_for_program(program_id, current_user, skip, limit)
    except TargetError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.patch("/{target_id}", response_model=TargetRead)
def update_target(
    program_id: uuid.UUID,
    target_id: uuid.UUID,
    payload: TargetUpdate,
    current_user: User = Depends(get_current_user),
    target_repo: TargetRepository = Depends(get_target_repo),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    try:
        return _service(target_repo, program_repo).update(target_id, program_id, payload, current_user)
    except TargetError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.delete("/{target_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_target(
    program_id: uuid.UUID,
    target_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    target_repo: TargetRepository = Depends(get_target_repo),
    program_repo: ProgramRepository = Depends(get_program_repo),
):
    try:
        _service(target_repo, program_repo).delete(target_id, program_id, current_user)
    except TargetError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
