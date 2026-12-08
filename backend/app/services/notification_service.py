"""Notification business logic — tracks unread (is_new) findings per user."""
from sqlalchemy import func, select

from app.models.finding import Finding
from app.models.job import Job
from app.models.program import Program
from app.models.target import Target
from app.models.user import User


class NotificationService:
    def __init__(self, db):
        self.db = db

    def unread_count(self, owner: User) -> int:
        program_ids = select(Program.id).where(Program.owner_id == owner.id).scalar_subquery()
        target_ids = select(Target.id).where(Target.program_id.in_(program_ids)).scalar_subquery()
        job_ids = select(Job.id).where(Job.target_id.in_(target_ids)).scalar_subquery()
        count = self.db.scalar(
            select(func.count(Finding.id)).where(Finding.job_id.in_(job_ids), Finding.is_new.is_(True))
        )
        return count or 0

    def mark_all_read(self, owner: User) -> None:
        program_ids = select(Program.id).where(Program.owner_id == owner.id).scalar_subquery()
        target_ids = select(Target.id).where(Target.program_id.in_(program_ids)).scalar_subquery()
        job_ids = select(Job.id).where(Job.target_id.in_(target_ids)).scalar_subquery()
        findings = self.db.scalars(
            select(Finding).where(Finding.job_id.in_(job_ids), Finding.is_new.is_(True))
        ).all()
        for f in findings:
            f.is_new = False
        self.db.commit()
