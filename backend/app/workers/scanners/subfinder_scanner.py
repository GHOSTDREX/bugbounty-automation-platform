"""Subfinder wrapper — passive subdomain enumeration."""
from app.core.config import settings
from app.workers.scanners.base import BaseScanner, ScanResultItem


class SubfinderScanner(BaseScanner):
    tool_name = "subfinder"
    binary_setting = "SUBFINDER_BIN"

    def run(self, target_value: str) -> list[ScanResultItem]:
        binary = self._binary_path()
        command = [binary, "-d", target_value, "-silent", "-json"]
        raw_output = self._run(command, timeout=settings.SCAN_TIMEOUT_SECONDS)

        results: list[ScanResultItem] = []
        for record in self._parse_jsonl(raw_output):
            host = record.get("host")
            if not host:
                continue
            results.append(
                ScanResultItem(
                    finding_type="subdomain",
                    severity="info",
                    title=f"Subdomain discovered: {host}",
                    matched_at=host,
                    tool=self.tool_name,
                    description=f"Discovered via source(s): {record.get('source', 'unknown')}",
                    metadata=record,
                )
            )
        return results
