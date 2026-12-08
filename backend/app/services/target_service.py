"""Target business logic, including scope validation and bulk import."""
import uuid

from app.core.logging import get_logger
from app.models.target import Target, TargetType
from app.models.user import User
from app.repositories.program_repository import ProgramRepository
from app.repositories.target_repository import TargetRepository
from app.schemas.target import TargetBulkImport, TargetCreate, TargetUpdate

logger = get_logger(__name__)


class TargetError(Exception):
    pass


def _infer_type(value: str, default: TargetType) -> TargetType:
    if value.startswith("*."):
        return TargetType.WILDCARD
    if value.startswith("http://") or value.startswith("https://"):
        return TargetType.URL
    parts = value.split(".")
    if all(p.isdigit() for p in parts) and len(parts) == 4:
        return TargetType.IP
    return default


class TargetService:
    def __init__(self, target_repo: TargetRepository, program_repo: ProgramRepository):
        self.target_repo = target_repo
        self.program_repo = program_repo

    def _get_owned_program(self, program_id: uuid.UUID, owner: User):
        program = self.program_repo.get_for_owner(program_id, owner.id)
        if not program:
            raise TargetError("Program not found or not owned by this user.")
        return program

    def create(self, program_id: uuid.UUID, payload: TargetCreate, owner: User) -> Target:
        self._get_owned_program(program_id, owner)
        if self.target_repo.exists_in_program(payload.value, program_id):
            raise TargetError(f"Target '{payload.value}' already exists in this program.")
        target = Target(**payload.model_dump(), program_id=program_id)
        target = self.target_repo.create(target)
        logger.info("Target '%s' added to program %s", target.value, program_id)
        return target

    def bulk_import(self, program_id: uuid.UUID, payload: TargetBulkImport, owner: User) -> list[Target]:
        self._get_owned_program(program_id, owner)
        created: list[Target] = []
        skipped: list[str] = []
        for raw_line in payload.raw_lines.splitlines():
            value = raw_line.strip().lower()
            if not value or value.startswith("#"):
                continue
            if self.target_repo.exists_in_program(value, program_id):
                skipped.append(value)
                continue
            target = Target(
                value=value,
                type=_infer_type(value, payload.default_type),
                in_scope=True,
                program_id=program_id,
            )
            created.append(self.target_repo.create(target))
        logger.info(
            "Bulk import for program %s: %d created, %d skipped (duplicates)",
            program_id, len(created), len(skipped),
        )
        return created

    def list_for_program(self, program_id: uuid.UUID, owner: User, skip: int = 0, limit: int = 100) -> list[Target]:
        self._get_owned_program(program_id, owner)
        return self.target_repo.list_for_program(program_id, skip, limit)

    def get_owned(self, target_id: uuid.UUID, program_id: uuid.UUID, owner: User) -> Target:
        self._get_owned_program(program_id, owner)
        target = self.target_repo.get_for_program(target_id, program_id)
        if not target:
            raise TargetError("Target not found in this program.")
        return target

    def update(self, target_id: uuid.UUID, program_id: uuid.UUID, payload: TargetUpdate, owner: User) -> Target:
        target = self.get_owned(target_id, program_id, owner)
        return self.target_repo.update(target, payload.model_dump(exclude_unset=True))

    def delete(self, target_id: uuid.UUID, program_id: uuid.UUID, owner: User) -> None:
        target = self.get_owned(target_id, program_id, owner)
        self.target_repo.delete(target)
