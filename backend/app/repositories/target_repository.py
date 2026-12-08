"""Target data access."""
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.target import Target
from app.repositories.base import BaseRepository


class TargetRepository(BaseRepository[Target]):
    def __init__(self, db: Session):
        super().__init__(Target, db)

    def list_for_program(self, program_id: uuid.UUID, skip: int = 0, limit: int = 100) -> list[Target]:
        stmt = select(Target).where(Target.program_id == program_id).offset(skip).limit(limit)
        return list(self.db.scalars(stmt).all())

    def get_for_program(self, target_id: uuid.UUID, program_id: uuid.UUID) -> Target | None:
        stmt = select(Target).where(Target.id == target_id, Target.program_id == program_id)
        return self.db.scalars(stmt).first()

    def exists_in_program(self, value: str, program_id: uuid.UUID) -> bool:
        stmt = select(Target.id).where(Target.value == value, Target.program_id == program_id)
        return self.db.scalars(stmt).first() is not None
