"""Job data access."""
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.job import Job, JobStatus
from app.repositories.base import BaseRepository


class JobRepository(BaseRepository[Job]):
    def __init__(self, db: Session):
        super().__init__(Job, db)

    def list_for_target(self, target_id: uuid.UUID, skip: int = 0, limit: int = 100) -> list[Job]:
        stmt = (
            select(Job)
            .where(Job.target_id == target_id)
            .order_by(Job.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def count_running_for_program(self, program_id: uuid.UUID) -> int:
        from app.models.target import Target

        stmt = (
            select(func.count(Job.id))
            .join(Target, Job.target_id == Target.id)
            .where(Target.program_id == program_id, Job.status.in_([JobStatus.QUEUED, JobStatus.RUNNING]))
        )
        return self.db.scalar(stmt) or 0

    def get_by_celery_task_id(self, task_id: str) -> Job | None:
        stmt = select(Job).where(Job.celery_task_id == task_id)
        return self.db.scalars(stmt).first()
