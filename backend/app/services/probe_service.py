"""
Bulk-probe business logic — takes a list of discovered subdomains (e.g.
from a prior Subdomain Enum job) and runs HTTPX against all of them in
one go, so you can immediately see which are actually live rather than
just knowing the DNS name exists.

Results are attached to a single new Job row (job_type=http_probe) on
the original target, same as any other scan, so they show up in normal
history/reporting.
"""
import uuid
from datetime import datetime, timezone

from app.core.logging import get_logger
from app.models.finding import Finding
from app.models.job import Job, JobStatus, JobType
from app.models.user import User
from app.repositories.job_repository import JobRepository
from app.repositories.target_repository import TargetRepository
from app.workers.scanners.httpx_scanner import HttpxScanner

logger = get_logger(__name__)

MAX_HOSTS_PER_BATCH = 200


class ProbeError(Exception):
    pass


class ProbeService:
    def __init__(self, job_repo: JobRepository, target_repo: TargetRepository, db):
        self.job_repo = job_repo
        self.target_repo = target_repo
        self.db = db

    def bulk_probe(self, target_id: uuid.UUID, hosts: list[str], owner: User) -> Job:
        target = self.target_repo.get(target_id)
        if not target or target.program.owner_id != owner.id:
            raise ProbeError("Target not found or not owned by this user.")
        if not target.in_scope:
            raise ProbeError("Target is marked out of scope; refusing to probe its subdomains.")

        cleaned_hosts = [h.strip().lower() for h in hosts if h.strip()]
        if not cleaned_hosts:
            raise ProbeError("No valid hosts provided.")
        if len(cleaned_hosts) > MAX_HOSTS_PER_BATCH:
            raise ProbeError(f"Too many hosts ({len(cleaned_hosts)}) — max {MAX_HOSTS_PER_BATCH} per batch.")

        # Only probe subdomains that actually belong to this target's domain,
        # so this can't be repurposed into a general "probe anything" tool.
        base_domain = target.value.split("://")[-1].split("/")[0].lstrip("*.")
        out_of_scope = [h for h in cleaned_hosts if not h.endswith(base_domain)]
        if out_of_scope:
            raise ProbeError(f"These hosts aren't subdomains of {base_domain}: {', '.join(out_of_scope[:5])}")

        job = Job(target_id=target.id, job_type=JobType.HTTP_PROBE, status=JobStatus.RUNNING)
        job.started_at = datetime.now(timezone.utc)
        self.job_repo.create(job)

        scanner = HttpxScanner()
        all_results = []
        for host in cleaned_hosts:
            try:
                results = scanner.run(host, auth_cookie=target.auth_cookie)
                all_results.extend(results)
            except Exception as e:  # noqa: BLE001 — one bad host shouldn't kill the whole batch
                logger.warning("Bulk probe: %s failed: %s", host, e)

        findings = [
            Finding(
                job_id=job.id,
                finding_type=r.finding_type,
                severity=r.severity,
                title=r.title[:500],
                matched_at=r.matched_at[:1000],
                description=r.description,
                tool=r.tool,
                metadata_json=r.metadata,
                is_new=True,
            )
            for r in all_results
        ]
        if findings:
            self.db.add_all(findings)

        job.status = JobStatus.SUCCESS
        job.finished_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(job)

        logger.info(
            "Bulk probe on %d host(s) for target %s: %d live", len(cleaned_hosts), target.value, len(all_results)
        )
        return job
