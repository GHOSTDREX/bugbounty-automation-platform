"""
Celery application definition.

Workers run in an isolated container (see backend/Dockerfile.worker) that
has the recon tool binaries (subfinder, httpx, katana, nuclei) installed.
The API container never executes these binaries directly — jobs are only
ever dispatched onto the queue and picked up by workers.
"""
from celery import Celery
from celery.schedules import crontab

from app.core.config import settings
from app import models  # noqa: F401  — registers all models before any task runs

celery_app = Celery(
    "bugbounty_platform",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.workers.tasks.recon_tasks", "app.workers.tasks.maintenance_tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=settings.SCAN_TIMEOUT_SECONDS + 60,
    task_soft_time_limit=settings.SCAN_TIMEOUT_SECONDS,
    worker_prefetch_multiplier=1,
    task_acks_late=True,
)

# Runs on a schedule via a separate `celery beat` process (see README).
celery_app.conf.beat_schedule = {
    "update-nuclei-templates-every-6-hours": {
        "task": "maintenance.update_nuclei_templates",
        "schedule": crontab(minute=0, hour="*/6"),
    },
}
