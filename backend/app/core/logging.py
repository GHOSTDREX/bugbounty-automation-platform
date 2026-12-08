"""
Centralized logging configuration.

Uses structured, JSON-friendly log records so logs are easy to ship to
ELK/Datadog/CloudWatch in production, while staying human-readable in dev.
"""
import logging
import sys
from app.core.config import settings


class RequestFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        record.environment = settings.ENVIRONMENT
        return super().format(record)


def configure_logging() -> None:
    log_level = logging.DEBUG if settings.DEBUG else logging.INFO

    handler = logging.StreamHandler(sys.stdout)
    formatter = RequestFormatter(
        fmt="%(asctime)s | %(levelname)-8s | env=%(environment)s | %(name)s | %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S%z",
    )
    handler.setFormatter(formatter)

    root_logger = logging.getLogger()
    root_logger.setLevel(log_level)
    root_logger.handlers = [handler]

    # Quiet noisy third-party loggers
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING if not settings.DEBUG else logging.INFO)


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
