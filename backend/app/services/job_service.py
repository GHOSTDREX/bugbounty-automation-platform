"""
Job orchestration business logic.

Responsible for validating job creation against per-program concurrency
limits, persisting the Job row, and dispatching the corresponding Celery
task. The actual scanning happens in app.workers — this service never
runs a scanner itself.
"""
import uuid

from app.core.config import settings
from app.core.logging import get_logger
from app.models.job import Job, JobStatus, JobType
from app.models.user import User
from app.repositories.job_repository import JobRepository
from app.repositories.target_repository import TargetRepository
from app.schemas.job import JobCreate

logger = get_logger(__name__)


class JobError(Exception):
    pass


class JobService:
    def __init__(self, job_repo: JobRepository, target_repo: TargetRepository):
        self.job_repo = job_repo
        self.target_repo = target_repo

    def _resolve_target(self, target_id: uuid.UUID, owner: User):
        target = self.target_repo.get(target_id)
        if not target or target.program.owner_id != owner.id:
            raise JobError("Target not found or not owned by this user.")
        if not target.in_scope:
            raise JobError("Target is marked out of scope; refusing to queue a job.")
        return target

    def create(self, payload: JobCreate, owner: User) -> Job:
        target = self._resolve_target(payload.target_id, owner)

        running = self.job_repo.count_running_for_program(target.program_id)
        if running >= settings.MAX_CONCURRENT_JOBS_PER_PROGRAM:
            raise JobError(
                f"Concurrency limit reached ({settings.MAX_CONCURRENT_JOBS_PER_PROGRAM} "
                "concurrent jobs per program). Wait for a job to finish."
            )

        job = Job(target_id=target.id, job_type=payload.job_type, status=JobStatus.QUEUED)
        job = self.job_repo.create(job)

        # Deferred import avoids pulling Celery/worker deps into API-only code paths.
        from app.workers.tasks.recon_tasks import DISPATCH_MAP

        task_fn = DISPATCH_MAP.get(payload.job_type)
        if not task_fn:
            raise JobError(f"Unsupported job type: {payload.job_type}")

        async_result = task_fn.delay(job_id=str(job.id), target_value=target.value)
        job.celery_task_id = async_result.id
        self.job_repo.db.commit()
        self.job_repo.db.refresh(job)

        logger.info("Job %s (%s) queued for target %s", job.id, job.job_type, target.value)
        return job

    def list_for_target(self, target_id: uuid.UUID, owner: User, skip: int = 0, limit: int = 100) -> list[Job]:
        self._resolve_target(target_id, owner)
        return self.job_repo.list_for_target(target_id, skip, limit)

    def get_owned(self, job_id: uuid.UUID, owner: User) -> Job:
        job = self.job_repo.get(job_id)
        if not job or job.target.program.owner_id != owner.id:
            raise JobError("Job not found or not owned by this user.")
        return job

    def delete(self, job_id: uuid.UUID, owner: User) -> None:
        job = self.get_owned(job_id, owner)
        if job.status == JobStatus.RUNNING:
            raise JobError("Can't delete a job that's currently running. Wait for it to finish, or try again shortly.")
        self.job_repo.delete(job)
        logger.info("Job %s deleted by user %s", job_id, owner.email)
