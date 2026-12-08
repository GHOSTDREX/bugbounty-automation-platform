"""
Nuclei wrapper — runs community/public vulnerability detection templates
against a live host and normalizes results into findings.

Only the publicly maintained ProjectDiscovery template set is used
(settings.NUCLEI_TEMPLATES_DIR), kept current via a scheduled Celery Beat
task (see app.workers.tasks.maintenance_tasks). This module does not
author or embed any custom exploit payloads — it drives an existing,
well-known scanner.
"""
from app.core.config import settings
from app.workers.scanners.base import BaseScanner, ScanResultItem

_SEVERITY_MAP = {
    "info": "info",
    "low": "low",
    "medium": "medium",
    "high": "high",
    "critical": "critical",
}


class NucleiScanner(BaseScanner):
    tool_name = "nuclei"
    binary_setting = "NUCLEI_BIN"

    def run(self, target_value: str, auth_cookie: str | None = None) -> list[ScanResultItem]:
        binary = self._binary_path()
        url = target_value if target_value.startswith("http") else f"https://{target_value}"
        command = [
            binary, "-u", url, "-silent", "-jsonl",
            "-t", settings.NUCLEI_TEMPLATES_DIR,
            "-severity", "info,low,medium,high,critical",
            "-rate-limit", "50",
        ]
        if auth_cookie:
            command += ["-H", f"Cookie: {auth_cookie}"]
        raw_output = self._run(command, timeout=settings.SCAN_TIMEOUT_SECONDS)

        results: list[ScanResultItem] = []
        for record in self._parse_jsonl(raw_output):
            info = record.get("info", {})
            matched = record.get("matched-at") or record.get("host") or url
            severity = _SEVERITY_MAP.get(info.get("severity", "info"), "info")
            results.append(
                ScanResultItem(
                    finding_type="vulnerability",
                    severity=severity,
                    title=info.get("name", record.get("template-id", "Unknown finding")),
                    matched_at=matched,
                    tool=self.tool_name,
                    description=info.get("description"),
                    metadata=record,
                )
            )
        return results
