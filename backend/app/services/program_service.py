"""Program business logic."""
import uuid

from app.core.logging import get_logger
from app.models.job import Job, JobStatus, JobType
from app.models.program import Program
from app.models.user import User
from app.repositories.program_repository import ProgramRepository
from app.repositories.target_repository import TargetRepository
from app.repositories.job_repository import JobRepository
from app.schemas.program import ProgramCreate, ProgramUpdate

logger = get_logger(__name__)


class ProgramNotFoundError(Exception):
    pass


class ProgramService:
    def __init__(
        self,
        program_repo: ProgramRepository,
        target_repo: TargetRepository | None = None,
        job_repo: JobRepository | None = None,
    ):
        self.program_repo = program_repo
        self.target_repo = target_repo
        self.job_repo = job_repo

    def create(self, payload: ProgramCreate, owner: User) -> Program:
        program = Program(**payload.model_dump(), owner_id=owner.id)
        program = self.program_repo.create(program)
        logger.info("Program '%s' created by user %s", program.name, owner.email)
        return program

    def list_for_owner(self, owner: User, skip: int = 0, limit: int = 100) -> list[Program]:
        return self.program_repo.list_for_owner(owner.id, skip, limit)

    def get_owned(self, program_id: uuid.UUID, owner: User) -> Program:
        program = self.program_repo.get_for_owner(program_id, owner.id)
        if not program:
            raise ProgramNotFoundError("Program not found or not owned by this user.")
        return program

    def update(self, program_id: uuid.UUID, payload: ProgramUpdate, owner: User) -> Program:
        program = self.get_owned(program_id, owner)
        return self.program_repo.update(program, payload.model_dump(exclude_unset=True))

    def delete(self, program_id: uuid.UUID, owner: User) -> None:
        program = self.get_owned(program_id, owner)
        self.program_repo.delete(program)
        logger.info("Program %s deleted by user %s", program_id, owner.email)

    def run_full_assessment(self, program_id: uuid.UUID, owner: User) -> list[Job]:
        """
        Queues a full_recon job (subdomain enum -> http probe -> crawl ->
        vuln scan) against every in-scope target in the program, in one
        call. Skips targets that already have a queued/running job, so
        this is safe to click repeatedly without duplicating work.
        """
        program = self.get_owned(program_id, owner)
        if not self.target_repo or not self.job_repo:
            raise ProgramNotFoundError("Service not configured for job dispatch.")

        from app.workers.tasks.recon_tasks import DISPATCH_MAP

        targets = self.target_repo.list_for_program(program_id, skip=0, limit=1000)
        queued_jobs: list[Job] = []

        for target in targets:
            if not target.in_scope:
                continue
            existing = self.job_repo.list_for_target(target.id, skip=0, limit=5)
            if any(j.status in (JobStatus.QUEUED, JobStatus.RUNNING) for j in existing):
                continue

            job = Job(target_id=target.id, job_type=JobType.FULL_RECON, status=JobStatus.QUEUED)
            job = self.job_repo.create(job)
            async_result = DISPATCH_MAP[JobType.FULL_RECON].delay(job_id=str(job.id), target_value=target.value)
            job.celery_task_id = async_result.id
            self.job_repo.db.commit()
            self.job_repo.db.refresh(job)
            queued_jobs.append(job)

        logger.info(
            "Full assessment queued for program %s: %d job(s) across %d target(s)",
            program_id, len(queued_jobs), len(targets),
        )
        return queued_jobs
