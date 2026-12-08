"""Program data access."""
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.program import Program
from app.repositories.base import BaseRepository


class ProgramRepository(BaseRepository[Program]):
    def __init__(self, db: Session):
        super().__init__(Program, db)

    def list_for_owner(self, owner_id: uuid.UUID, skip: int = 0, limit: int = 100) -> list[Program]:
        stmt = select(Program).where(Program.owner_id == owner_id).offset(skip).limit(limit)
        return list(self.db.scalars(stmt).all())

    def get_for_owner(self, program_id: uuid.UUID, owner_id: uuid.UUID) -> Program | None:
        stmt = select(Program).where(Program.id == program_id, Program.owner_id == owner_id)
        return self.db.scalars(stmt).first()
