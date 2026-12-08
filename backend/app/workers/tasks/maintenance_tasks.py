"""Scheduled maintenance tasks — keeping the Nuclei template library current."""
import subprocess

from app.core.config import settings
from app.core.logging import get_logger
from app.workers.celery_app import celery_app

logger = get_logger(__name__)


@celery_app.task(name="maintenance.update_nuclei_templates")
def update_nuclei_templates() -> None:
    """
    Runs `nuclei -update-templates` so newly disclosed vulnerability
    patterns get picked up automatically, without anyone needing to
    manually update the worker. Scheduled via Celery Beat (see
    celery_app.py's beat_schedule) to run periodically.
    """
    try:
        result = subprocess.run(
            [settings.NUCLEI_BIN, "-update-templates", "-silent"],
            capture_output=True, text=True, timeout=300,
        )
        if result.returncode == 0:
            logger.info("Nuclei templates updated successfully")
        else:
            logger.warning("Nuclei template update exited %s: %s", result.returncode, result.stderr[:500])
    except Exception as e:  # noqa: BLE001
        logger.error("Nuclei template update failed: %s", e)
