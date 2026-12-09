"""Read local recent-document metadata without opening applications or documents."""
import json
import os
import re
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class HistoryEntry:
    path: Path
    app_id: str | None
    origin: str
    last_used: float | None = None
    created: float | None = None


def parse_word_mru(value):
    if not isinstance(value, str):
        return None
    path = value.rsplit("*", 1)[-1].strip()
    if not re.match(r"^[A-Za-z]:[\\/]", path):
        return None  # URLs and network shares are not local partitions.
    stamp = re.search(r"\[T([0-9a-fA-F]{16})\]", value)
    used = (int(stamp[1], 16) - 116444736000000000) / 10000000 if stamp else None
    return HistoryEntry(Path(path), "word", "Word recent documents", used)


def word_history(checkpoint):
    import winreg
    for version in ("16.0", "15.0", "14.0", "12.0"):
        base = rf"Software\Microsoft\Office\{version}\Word"
        keys = [base + r"\File MRU"]
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, base + r"\User MRU") as users:
                for index in range(winreg.QueryInfoKey(users)[0]):
                    user = winreg.EnumKey(users, index)
                    keys.append(rf"{base}\User MRU\{user}\File MRU")
        except OSError:
            pass
        for key in keys:
            checkpoint()
            try:
                with winreg.OpenKey(winreg.HKEY_CURRENT_USER, key) as handle:
                    for index in range(winreg.QueryInfoKey(handle)[1]):
                        checkpoint()
                        _name, value, _kind = winreg.EnumValue(handle, index)
                        if entry := parse_word_mru(value):
                            yield entry
            except OSError:
                continue


RECENT_SCRIPT = r"""
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$shell = New-Object -ComObject WScript.Shell
$recent = Join-Path $env:APPDATA 'Microsoft\Windows\Recent'
@((Get-ChildItem -LiteralPath $recent -Filter '*.lnk' -File -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1000) | ForEach-Object {
  try {
    $target = $shell.CreateShortcut($_.FullName).TargetPath
    if ($target -match '^[A-Za-z]:[\\/]') {
      @{path=$target; lastUsed=([DateTimeOffset]$_.LastWriteTimeUtc).ToUnixTimeSeconds()}
    }
  } catch {}
}) | ConvertTo-Json -Compress
"""


def windows_recent(checkpoint):
    checkpoint()
    command = ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", RECENT_SCRIPT]
    process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                               text=True, encoding="utf-8-sig",
                               **({"creationflags": 0x08000000} if sys.platform == "win32" else {}))
    started = time.monotonic()
    try:
        while True:
            checkpoint()
            try:
                stdout, _stderr = process.communicate(timeout=0.1)
                break
            except subprocess.TimeoutExpired:
                if time.monotonic() - started > 20:
                    raise RuntimeError("Windows Recent files took too long to read.")
        if process.returncode:
            raise RuntimeError("Windows Recent files could not be read.")
    finally:
        if process.poll() is None:
            process.kill()
            process.communicate()
    checkpoint()
    records = json.loads(stdout or "[]")
    if isinstance(records, dict):
        records = [records]
    for record in records:
        checkpoint()
        yield HistoryEntry(Path(record["path"]), None, "Windows Recent files", record.get("lastUsed"))


def history_manifest():
    if path := os.environ.get("MOLLUSC_HISTORY_MANIFEST"):
        try:
            data = json.loads(Path(path).read_text(encoding="utf-8-sig"))
            if not isinstance(data, dict):
                raise ValueError("History metadata must be an object.")
            return data
        except FileNotFoundError:
            return {}
    return {}


def recent_files(warn, checkpoint):
    if os.environ.get("MOLLUSC_HISTORY_MANIFEST"):
        try:
            manifest = history_manifest()
            for message in manifest.get("warnings", []):
                warn(message)
            for item in manifest.get("files", []):
                checkpoint()
                for path in [item["path"], *item.get("aliases", [])]:
                    yield HistoryEntry(Path(path), item.get("appId"), item.get("origin", "Recent files"), item.get("lastUsed"), item.get("created"))
        except (OSError, ValueError, KeyError) as exc:
            warn(f"Recent-file metadata could not be read ({exc}).")
    elif sys.platform == "win32":
        for reader in (word_history, windows_recent):
            try:
                yield from reader(checkpoint)
            except (OSError, ValueError, subprocess.SubprocessError, RuntimeError) as exc:
                warn(f"{reader.__name__}: {exc}")
