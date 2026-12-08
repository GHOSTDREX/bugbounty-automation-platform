"""HTTPX wrapper — probes hosts to confirm which are live and fingerprint them."""
import tempfile
from pathlib import Path

from app.core.config import settings
from app.workers.scanners.base import BaseScanner, ScanResultItem


class HttpxScanner(BaseScanner):
    tool_name = "httpx"
    binary_setting = "HTTPX_BIN"

    def run(self, target_value: str, auth_cookie: str | None = None) -> list[ScanResultItem]:
        binary = self._binary_path()

        with tempfile.NamedTemporaryFile(mode="w", suffix=".txt", delete=False) as f:
            f.write(target_value + "\n")
            input_path = f.name

        try:
            command = [
                binary, "-l", input_path, "-silent", "-json",
                "-status-code", "-title", "-tech-detect", "-follow-redirects",
            ]
            if auth_cookie:
                command += ["-H", f"Cookie: {auth_cookie}"]
            raw_output = self._run(command, timeout=settings.SCAN_TIMEOUT_SECONDS)
        finally:
            Path(input_path).unlink(missing_ok=True)

        results: list[ScanResultItem] = []
        for record in self._parse_jsonl(raw_output):
            url = record.get("url")
            if not url:
                continue
            status_code = record.get("status_code")
            title = record.get("title", "")
            results.append(
                ScanResultItem(
                    finding_type="live_host",
                    severity="info",
                    title=f"Live host: {url} [{status_code}] {title}".strip(),
                    matched_at=url,
                    tool=self.tool_name,
                    description=f"Tech: {', '.join(record.get('tech', []))}" if record.get("tech") else None,
                    metadata=record,
                )
            )
        return results
