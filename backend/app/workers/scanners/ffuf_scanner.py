"""
ffuf wrapper — brute-forces common paths against a target to discover
hidden content a crawler wouldn't find on its own (since it has no links
pointing to it).

Uses a small built-in wordlist of common paths (admin panels, backup
files, config files, API roots) rather than requiring an external
wordlist file to be installed separately.
"""
import tempfile
from pathlib import Path

from app.core.config import settings
from app.workers.scanners.base import BaseScanner, ScanResultItem

_DEFAULT_WORDLIST = [
    "admin", "administrator", "login", "wp-admin", "wp-login.php",
    "api", "api/v1", "api/v2", "graphql", "swagger", "swagger-ui",
    "docs", "documentation", "config", "config.json", "config.php",
    ".env", ".env.local", ".git/config", ".git/HEAD",
    "backup", "backup.zip", "backup.sql", "dump.sql",
    "test", "staging", "dev", "debug",
    "robots.txt", "sitemap.xml", ".well-known/security.txt",
    "server-status", "phpinfo.php", "info.php",
    "uploads", "files", "static", "assets",
    "console", "actuator", "actuator/health",
    "登录", "user", "users", "account", "accounts",
    "dashboard", "panel", "cpanel", "wp-content",
]


class FfufScanner(BaseScanner):
    tool_name = "ffuf"
    binary_setting = "FFUF_BIN"

    def run(self, target_value: str, auth_cookie: str | None = None) -> list[ScanResultItem]:
        binary = self._binary_path()
        url = target_value if target_value.startswith("http") else f"https://{target_value}"
        fuzz_url = f"{url.rstrip('/')}/FUZZ"

        with tempfile.NamedTemporaryFile(mode="w", suffix=".txt", delete=False) as f:
            f.write("\n".join(_DEFAULT_WORDLIST) + "\n")
            wordlist_path = f.name

        try:
            command = [
                binary, "-u", fuzz_url, "-w", wordlist_path,
                "-mc", "200,204,301,302,307,401,403",
                "-json", "-t", "20", "-timeout", "10",
            ]
            if auth_cookie:
                command += ["-H", f"Cookie: {auth_cookie}"]
            raw_output = self._run(command, timeout=settings.SCAN_TIMEOUT_SECONDS)
        finally:
            Path(wordlist_path).unlink(missing_ok=True)

        results: list[ScanResultItem] = []
        for record in self._parse_jsonl(raw_output):
            found_url = record.get("url")
            status = record.get("status")
            if not found_url:
                continue
            results.append(
                ScanResultItem(
                    finding_type="endpoint",
                    severity="info",
                    title=f"Discovered path: {found_url} [{status}]",
                    matched_at=found_url,
                    tool=self.tool_name,
                    metadata=record,
                )
            )
        return results
