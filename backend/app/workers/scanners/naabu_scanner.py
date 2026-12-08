"""Naabu wrapper — fast port scanning to discover open TCP ports on a target."""
from app.core.config import settings
from app.workers.scanners.base import BaseScanner, ScanResultItem


class NaabuScanner(BaseScanner):
    tool_name = "naabu"
    binary_setting = "NAABU_BIN"

    def run(self, target_value: str, auth_cookie: str | None = None) -> list[ScanResultItem]:
        binary = self._binary_path()
        # naabu takes a bare host, not a URL — strip scheme/path if present.
        host = target_value.split("://")[-1].split("/")[0]
        command = [binary, "-host", host, "-silent", "-json", "-top-ports", "100"]
        raw_output = self._run(command, timeout=settings.SCAN_TIMEOUT_SECONDS)

        results: list[ScanResultItem] = []
        for record in self._parse_jsonl(raw_output):
            port = record.get("port")
            ip = record.get("ip", host)
            if port is None:
                continue
            results.append(
                ScanResultItem(
                    finding_type="endpoint",
                    severity="info",
                    title=f"Open port: {ip}:{port}",
                    matched_at=f"{ip}:{port}",
                    tool=self.tool_name,
                    metadata=record,
                )
            )
        return results
