"""Finding data access."""
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.finding import Finding
from app.repositories.base import BaseRepository


class FindingRepository(BaseRepository[Finding]):
    def __init__(self, db: Session):
        super().__init__(Finding, db)

    def list_for_job(self, job_id: uuid.UUID, skip: int = 0, limit: int = 500) -> list[Finding]:
        stmt = select(Finding).where(Finding.job_id == job_id).offset(skip).limit(limit)
        return list(self.db.scalars(stmt).all())

    def list_for_program(self, program_id: uuid.UUID, skip: int = 0, limit: int = 1000) -> list[Finding]:
        from app.models.job import Job
        from app.models.target import Target

        stmt = (
            select(Finding)
            .join(Job, Finding.job_id == Job.id)
            .join(Target, Job.target_id == Target.id)
            .where(Target.program_id == program_id)
            .order_by(Finding.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def bulk_create(self, findings: list[Finding]) -> list[Finding]:
        self.db.add_all(findings)
        self.db.commit()
        for f in findings:
            self.db.refresh(f)
        return findings

    def exists_for_target_value(self, matched_at: str, title: str, job_id: uuid.UUID) -> bool:
        stmt = select(Finding.id).where(
            Finding.matched_at == matched_at, Finding.title == title, Finding.job_id == job_id
        )
        return self.db.scalars(stmt).first() is not None
