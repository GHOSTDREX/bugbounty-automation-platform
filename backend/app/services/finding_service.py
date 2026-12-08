"""Finding read/query/update business logic."""
import uuid

from app.models.user import User
from app.repositories.finding_repository import FindingRepository
from app.repositories.job_repository import JobRepository
from app.repositories.program_repository import ProgramRepository
from app.schemas.finding import FindingStatusUpdate


class FindingError(Exception):
    pass


class FindingService:
    def __init__(
        self,
        finding_repo: FindingRepository,
        job_repo: JobRepository,
        program_repo: ProgramRepository | None = None,
    ):
        self.finding_repo = finding_repo
        self.job_repo = job_repo
        self.program_repo = program_repo

    def list_for_job(self, job_id: uuid.UUID, owner: User, skip: int = 0, limit: int = 500):
        job = self.job_repo.get(job_id)
        if not job or job.target.program.owner_id != owner.id:
            raise FindingError("Job not found or not owned by this user.")
        return self.finding_repo.list_for_job(job_id, skip, limit)

    def list_for_program(self, program_id: uuid.UUID, owner: User, skip: int = 0, limit: int = 1000):
        if not self.program_repo:
            raise FindingError("Program repository not configured.")
        program = self.program_repo.get_for_owner(program_id, owner.id)
        if not program:
            raise FindingError("Program not found or not owned by this user.")
        return self.finding_repo.list_for_program(program_id, skip, limit)

    def _get_owned(self, finding_id: uuid.UUID, owner: User):
        finding = self.finding_repo.get(finding_id)
        if not finding or finding.job.target.program.owner_id != owner.id:
            raise FindingError("Finding not found or not owned by this user.")
        return finding

    def update_status(self, finding_id: uuid.UUID, payload: FindingStatusUpdate, owner: User):
        finding = self._get_owned(finding_id, owner)
        if payload.status is not None:
            finding.status = payload.status
            finding.is_new = False  # any deliberate status change means it's been seen
        if payload.notes is not None:
            finding.notes = payload.notes
        self.finding_repo.db.commit()
        self.finding_repo.db.refresh(finding)
        return finding
