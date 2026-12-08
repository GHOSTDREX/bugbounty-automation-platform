"""Aggregate dashboard statistics for the authenticated user's programs."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.finding import Finding, Severity
from app.models.job import Job, JobStatus
from app.models.program import Program
from app.models.target import Target
from app.models.user import User
from app.schemas.dashboard import DashboardStats, SeverityBreakdown
from app.schemas.finding import FindingRead


class DashboardService:
    def __init__(self, db: Session):
        self.db = db

    def get_stats(self, owner: User) -> DashboardStats:
        program_ids = select(Program.id).where(Program.owner_id == owner.id).scalar_subquery()
        target_ids = select(Target.id).where(Target.program_id.in_(program_ids)).scalar_subquery()
        job_ids = select(Job.id).where(Job.target_id.in_(target_ids)).scalar_subquery()

        total_programs = self.db.scalar(select(func.count(Program.id)).where(Program.owner_id == owner.id)) or 0
        total_targets = self.db.scalar(select(func.count(Target.id)).where(Target.program_id.in_(program_ids))) or 0
        total_jobs = self.db.scalar(select(func.count(Job.id)).where(Job.target_id.in_(target_ids))) or 0
        jobs_running = self.db.scalar(
            select(func.count(Job.id)).where(
                Job.target_id.in_(target_ids), Job.status.in_([JobStatus.QUEUED, JobStatus.RUNNING])
            )
        ) or 0
        total_findings = self.db.scalar(select(func.count(Finding.id)).where(Finding.job_id.in_(job_ids))) or 0

        breakdown = SeverityBreakdown()
        rows = self.db.execute(
            select(Finding.severity, func.count(Finding.id))
            .where(Finding.job_id.in_(job_ids))
            .group_by(Finding.severity)
        ).all()
        for severity, count in rows:
            setattr(breakdown, severity.value, count)

        recent = self.db.scalars(
            select(Finding).where(Finding.job_id.in_(job_ids)).order_by(Finding.created_at.desc()).limit(10)
        ).all()

        return DashboardStats(
            total_programs=total_programs,
            total_targets=total_targets,
            total_jobs=total_jobs,
            jobs_running=jobs_running,
            total_findings=total_findings,
            severity_breakdown=breakdown,
            recent_findings=[FindingRead.model_validate(f) for f in recent],
        )
