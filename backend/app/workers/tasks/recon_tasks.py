"""
Celery tasks — the bridge between the job queue and the scanner wrappers.

Each task: marks the Job as RUNNING, executes the appropriate scanner,
persists results as Finding rows, and marks the Job SUCCESS/FAILED. All
DB access here uses a fresh session (SessionLocal) since Celery workers
are separate processes from the API.
"""
from datetime import datetime, timezone

from app.core.logging import get_logger
from app.db.session import SessionLocal
from app.models.finding import Finding
from app.models.job import Job, JobStatus, JobType
from app.models.target import Target
from app.workers.celery_app import celery_app
from app.workers.scanners.base import ScannerExecutionError, ScannerNotAvailableError, ScanResultItem
from app.workers.scanners.ffuf_scanner import FfufScanner
from app.workers.scanners.httpx_scanner import HttpxScanner
from app.workers.scanners.katana_scanner import KatanaScanner
from app.workers.scanners.naabu_scanner import NaabuScanner
from app.workers.scanners.nuclei_scanner import NucleiScanner
from app.workers.scanners.subfinder_scanner import SubfinderScanner

logger = get_logger(__name__)

_SCANNERS = {
    JobType.SUBDOMAIN_ENUM: SubfinderScanner(),
    JobType.HTTP_PROBE: HttpxScanner(),
    JobType.CRAWL: KatanaScanner(),
    JobType.VULN_SCAN: NucleiScanner(),
    JobType.PORT_SCAN: NaabuScanner(),
    JobType.CONTENT_DISCOVERY: FfufScanner(),
}


def _persist_results(db, job_id: str, results: list[ScanResultItem]) -> None:
    findings = [
        Finding(
            job_id=job_id,
            finding_type=r.finding_type,
            severity=r.severity,
            title=r.title[:500],
            matched_at=r.matched_at[:1000],
            description=r.description,
            tool=r.tool,
            metadata_json=r.metadata,
            is_new=True,
        )
        for r in results
    ]
    if findings:
        db.add_all(findings)
        db.commit()


def _run_single_scan(job_id: str, target_value: str, job_type: JobType) -> None:
    db = SessionLocal()
    try:
        job = db.get(Job, job_id)
        if not job:
            logger.error("Job %s not found; aborting task", job_id)
            return

        job.status = JobStatus.RUNNING
        job.started_at = datetime.now(timezone.utc)
        db.commit()

        target = db.get(Target, job.target_id)
        auth_cookie = target.auth_cookie if target else None

        scanner = _SCANNERS[job_type]
        try:
            if job_type == JobType.SUBDOMAIN_ENUM:
                results = scanner.run(target_value)  # Subfinder: passive DNS, no auth applies
            else:
                results = scanner.run(target_value, auth_cookie=auth_cookie)
            _persist_results(db, job_id, results)
            job.status = JobStatus.SUCCESS
            logger.info("Job %s (%s) completed: %d findings", job_id, job_type, len(results))
        except (ScannerNotAvailableError, ScannerExecutionError) as e:
            job.status = JobStatus.FAILED
            job.error_message = str(e)
            logger.error("Job %s (%s) failed: %s", job_id, job_type, e)
        except Exception as e:  # noqa: BLE001 — last-resort guard so the job row always resolves
            job.status = JobStatus.FAILED
            job.error_message = f"Unexpected error: {e}"
            logger.exception("Job %s (%s) failed unexpectedly", job_id, job_type)

        job.finished_at = datetime.now(timezone.utc)
        db.commit()
    finally:
        db.close()


@celery_app.task(name="recon.subdomain_enum", bind=False)
def run_subdomain_enum(job_id: str, target_value: str) -> None:
    _run_single_scan(job_id, target_value, JobType.SUBDOMAIN_ENUM)


@celery_app.task(name="recon.http_probe", bind=False)
def run_http_probe(job_id: str, target_value: str) -> None:
    _run_single_scan(job_id, target_value, JobType.HTTP_PROBE)


@celery_app.task(name="recon.crawl", bind=False)
def run_crawl(job_id: str, target_value: str) -> None:
    _run_single_scan(job_id, target_value, JobType.CRAWL)


@celery_app.task(name="recon.vuln_scan", bind=False)
def run_vuln_scan(job_id: str, target_value: str) -> None:
    _run_single_scan(job_id, target_value, JobType.VULN_SCAN)


@celery_app.task(name="recon.port_scan", bind=False)
def run_port_scan(job_id: str, target_value: str) -> None:
    _run_single_scan(job_id, target_value, JobType.PORT_SCAN)


@celery_app.task(name="recon.content_discovery", bind=False)
def run_content_discovery(job_id: str, target_value: str) -> None:
    _run_single_scan(job_id, target_value, JobType.CONTENT_DISCOVERY)


@celery_app.task(name="recon.full_recon", bind=False)
def run_full_recon(job_id: str, target_value: str) -> None:
    """
    Chained pipeline: subdomain enum -> http probe -> crawl -> vuln scan,
    all recorded against the same Job row for simplicity in this scaffold.
    Port scan and content discovery run separately (not part of the
    default chain) since they're noisier and better run deliberately.
    """
    for job_type in (JobType.SUBDOMAIN_ENUM, JobType.HTTP_PROBE, JobType.CRAWL, JobType.VULN_SCAN):
        _run_single_scan(job_id, target_value, job_type)


DISPATCH_MAP = {
    JobType.SUBDOMAIN_ENUM: run_subdomain_enum,
    JobType.HTTP_PROBE: run_http_probe,
    JobType.CRAWL: run_crawl,
    JobType.VULN_SCAN: run_vuln_scan,
    JobType.PORT_SCAN: run_port_scan,
    JobType.CONTENT_DISCOVERY: run_content_discovery,
    JobType.FULL_RECON: run_full_recon,
}
