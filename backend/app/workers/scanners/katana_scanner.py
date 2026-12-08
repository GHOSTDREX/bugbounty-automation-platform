"""Katana wrapper — crawls a live host to discover in-scope endpoints."""
from app.core.config import settings
from app.workers.scanners.base import BaseScanner, ScanResultItem


class KatanaScanner(BaseScanner):
    tool_name = "katana"
    binary_setting = "KATANA_BIN"

    def run(self, target_value: str, auth_cookie: str | None = None) -> list[ScanResultItem]:
        binary = self._binary_path()
        url = target_value if target_value.startswith("http") else f"https://{target_value}"
        command = [binary, "-u", url, "-silent", "-jsonl", "-depth", "2"]
        if auth_cookie:
            command += ["-H", f"Cookie: {auth_cookie}"]
        raw_output = self._run(command, timeout=settings.SCAN_TIMEOUT_SECONDS)

        results: list[ScanResultItem] = []
        for record in self._parse_jsonl(raw_output):
            endpoint = record.get("endpoint") or record.get("url")
            if not endpoint:
                continue
            results.append(
                ScanResultItem(
                    finding_type="endpoint",
                    severity="info",
                    title=f"Endpoint discovered: {endpoint}",
                    matched_at=endpoint,
                    tool=self.tool_name,
                    metadata=record,
                )
            )
        return results
