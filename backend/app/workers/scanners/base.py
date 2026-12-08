"""
Standardized scanner interface.

Every scanner wrapper (Subfinder, HTTPX, Katana, Nuclei) implements this
interface so the task layer can treat them uniformly: run the tool as a
subprocess against a single validated target, capture JSON-lines output,
and return a list of normalized ScanResultItem objects ready to persist
as Finding rows.

Design notes:
- Tools are invoked strictly against the target/value passed in by the
  caller (which has already been scope-validated in JobService before the
  task was dispatched). Wrappers never accept free-form shell input.
- subprocess.run is used with a list-form command (no shell=True) and an
  explicit timeout, so there is no shell-injection surface and no risk of
  a scan hanging a worker indefinitely.
- Each wrapper is intentionally narrow: it shells out to the already
  publicly-available, purpose-built tool (ProjectDiscovery's suite) and
  parses that tool's own structured JSON output. No exploit logic lives
  in this codebase.
"""
from __future__ import annotations

import json
import shutil
import subprocess
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class ScannerNotAvailableError(Exception):
    """Raised when the underlying tool binary isn't installed in this worker."""


class ScannerExecutionError(Exception):
    """Raised when the tool process fails or times out."""


@dataclass
class ScanResultItem:
    finding_type: str      # subdomain | live_host | endpoint | vulnerability
    severity: str           # info | low | medium | high | critical
    title: str
    matched_at: str
    tool: str
    description: str | None = None
    metadata: dict[str, Any] = field(default_factory=dict)


class BaseScanner(ABC):
    tool_name: str
    binary_setting: str

    def _binary_path(self) -> str:
        binary = getattr(settings, self.binary_setting)
        resolved = shutil.which(binary) or binary
        if not shutil.which(resolved):
            raise ScannerNotAvailableError(
                f"'{self.tool_name}' binary not found on PATH (expected '{binary}'). "
                "Is it installed in the worker image?"
            )
        return resolved

    def _run(self, command: list[str], timeout: int) -> str:
        logger.info("Running scanner command: %s", " ".join(command))
        try:
            proc = subprocess.run(
                command,
                capture_output=True,
                text=True,
                timeout=timeout,
                check=False,
            )
        except subprocess.TimeoutExpired as e:
            raise ScannerExecutionError(f"{self.tool_name} timed out after {timeout}s") from e

        if proc.returncode not in (0, 1):  # many of these tools use 1 for "ran fine, no matches"
            logger.warning("%s exited %s: %s", self.tool_name, proc.returncode, proc.stderr[:2000])

        return proc.stdout

    @staticmethod
    def _parse_jsonl(raw_output: str) -> list[dict]:
        records = []
        for line in raw_output.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                records.append(json.loads(line))
            except json.JSONDecodeError:
                continue
        return records

    @abstractmethod
    def run(self, target_value: str) -> list[ScanResultItem]:
        """Execute the scan against a single target and return normalized results."""
        raise NotImplementedError
