"""Discover files and notes from the host without modifying their sources."""

import json
import os
import re
import sqlite3
import subprocess
import sys
from contextlib import closing
from collections import deque
from concurrent.futures import ThreadPoolExecutor, wait, FIRST_COMPLETED
from functools import lru_cache

from .history import recent_files, history_manifest
from dataclasses import dataclass, replace
from html.parser import HTMLParser
from threading import Event
from pathlib import Path, PurePosixPath

FILE_APPS = {"docx": "word", "txt": "notepad", "md": "notepad"}
STICKY_LOCATION = Path("Packages/Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe/LocalState/plum.sqlite")
APPLE_NOTES = Path("/System/Applications/Notes.app")


@dataclass
class Source:
    app_id: str
    key: str
    filename: str
    extension: str
    modified: float
    path: Path | None = None
    body: str | None = None
    folder: str | None = None
    created: float | None = None
    history_source: str | None = None
    last_used: float | None = None


def host_path(value):
    path = Path(value.replace("\\", "/")).expanduser()
    if configured := os.environ.get("MOLLUSC_EXPORT_ROOT"):
        root = Path(configured).resolve()
        if re.match(r"^[a-zA-Z]:/", str(path)):
            raise ValueError("In Docker, choose a folder relative to the mounted exports directory.")
        destination = (root / path).resolve()
        if not destination.is_relative_to(root):
            raise ValueError("Choose a destination inside the mounted exports directory.")
        return destination
    return (Path.home() / path).resolve()


def sticky_database():
    return Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData/Local")) / STICKY_LOCATION


def capabilities():
    platform = {"win32": "windows", "darwin": "mac"}.get(sys.platform, "other")
    # File connectors can read their formats directly, regardless of app installation.
    apps = {"word": True, "notepad": True}
    if platform == "windows":
        apps["sticky-notes"] = sticky_database().is_file()
    if platform == "mac":
        apps["apple-notes"] = APPLE_NOTES.is_dir() or Path("/Applications/Notes.app").is_dir()
    locations = [{"path": str(root), "available": root.is_dir()}
                 for root in dict.fromkeys(document_roots())]
    warnings = []
    if not any(location["available"] for location in locations):
        warnings.append("No document locations are accessible. Run the backend on your Windows or macOS host so it can read your document folders.")
    return {"platform": platform, "apps": [
        {"id": app, "available": available} for app, available in apps.items()
    ], "fileTypes": list(FILE_APPS), "documentLocations": locations, "warnings": warnings,
        "exportRoot": os.environ.get("MOLLUSC_EXPORT_ROOT")}


def path_exclusion(values):
    names, relative, absolute = set(), [], []
    for value in values:
        raw = value.strip().replace("\\", "/")
        if not raw:
            continue
        if sys.platform != "win32" and re.match(r"^[A-Za-z]:/", raw):
            mapped = "/drives/" + raw[0].upper() + "/" + raw[3:]
            absolute.append(tuple(part.casefold() for part in PurePosixPath(mapped).parts))
            native_home = os.environ.get("MOLLUSC_NATIVE_HOME", "").replace("\\", "/").rstrip("/")
            if native_home and (raw.casefold() == native_home.casefold() or raw.casefold().startswith(native_home.casefold() + "/")):
                relative_home = raw[len(native_home):].lstrip("/")
                absolute.append(tuple(part.casefold() for part in PurePosixPath("/host/" + relative_home).parts))
            continue
        path = Path(raw).expanduser()
        if path.is_absolute():
            absolute.append(tuple(part.casefold() for part in path.resolve().parts))
        elif "/" not in raw.rstrip("/"):
            names.add(raw.rstrip("/").casefold())
        else:
            relative.append(tuple(part.casefold() for part in path.parts))

    def excluded(path):
        parts = tuple(part.casefold() for part in path.parts)
        return (
            bool(names.intersection(parts))
            or any(parts[:len(prefix)] == prefix for prefix in absolute)
            or any(parts[i:i + len(group)] == group
                   for group in relative for i in range(len(parts)))
        )

    return excluded


SKIP_DIRECTORIES = {
    "windows", "windows.old", "program files", "program files (x86)", "program files (arm)", "programdata", "appdata",
    "apps", "windowsapps", "$recycle.bin", "recycler", "recycled",
    "system volume information", "recovery", "perflogs", "boot", "efi", "$windows.~bt",
    "pictures", "photos", "images", "videos", "movies", "music", "audio", "camera roll", "screenshots", "captures",
    "games", "saved games", "savedgames", "battle.net", "blizzard", "steam", "steamlibrary", "steamapps", "epic games", "epicgames", "xboxgames", "riot games", "gog games",
    "bin", "sbin", "lib", "lib64", "usr", "etc", "dev", "proc", "sys", "run", "var",
    "node_modules", "site-packages", "__pycache__", ".git", ".hg", ".svn", ".venv", "venv", ".cache", "caches",
    ".vscode", ".vscode-insiders", ".cursor", ".idea", "extensions", "mollusc",
    ".ssh", ".aws", ".azure", ".config", ".local", ".mollusc", ".codex", ".ollama", "lost+found",
}


# Software/support files are not personal notes. Match names, not arbitrary subjects.
DOCUMENTATION_NAMES = {"readme", "license", "licence", "changelog", "changes", "copyright", "notice", "notices", "thirdpartynotices", "third_party_licenses", "security", "support", "telemetry", "faq", "debugging", "skill", "agents", "agent-instructions", "instructions", "requirements", "dev-requirements", "contributing", "code_of_conduct", "package-copilot-instructions", "script-copilot-instructions"}

def support_document(path):
    name = path.stem.casefold().strip("_.-")
    return name in DOCUMENTATION_NAMES or name.endswith((".license", ".licence", ".instructions", ".prompt", ".agent")) or name.startswith("thirdparty") or name in {"bug-report", "feature-request", "question", "engine_config", "bannerlordconfig", "project-marker-jdk"}


def local_drive_roots():
    if sys.platform == "win32":
        import ctypes
        kernel = ctypes.windll.kernel32
        kernel.GetLogicalDriveStringsW.argtypes = [ctypes.c_uint, ctypes.c_wchar_p]
        kernel.GetLogicalDriveStringsW.restype = ctypes.c_uint
        kernel.GetDriveTypeW.argtypes = [ctypes.c_wchar_p]
        kernel.GetDriveTypeW.restype = ctypes.c_uint
        buffer = ctypes.create_unicode_buffer(512)
        kernel.GetLogicalDriveStringsW(len(buffer), buffer)
        return [Path(root) for root in buffer[:].split("\0") if root and kernel.GetDriveTypeW(root) in (2, 3)]
    bases = [Path("/Volumes")] if sys.platform == "darwin" else [Path("/mnt"), Path("/media")]
    roots = []
    for base in bases:
        try:
            for item in base.iterdir():
                if item.is_dir() and not item.is_symlink():
                    if os.path.ismount(item):
                        roots.append(item)
                    else:
                        roots.extend(child for child in item.iterdir() if child.is_dir() and os.path.ismount(child))
        except OSError:
            continue
    return roots


def document_roots():
    if configured := os.environ.get("MOLLUSC_DOCUMENT_ROOTS"):
        return [Path(value.strip()).expanduser() for value in configured.split(os.pathsep) if value.strip()]
    try:
        exported = history_manifest().get("roots", [])
        if exported:
            return [Path(item["containerPath"]) for item in exported]
    except (OSError, ValueError, KeyError):
        pass
    home = Path(os.environ.get("MOLLUSC_HOST_HOME", Path.home()))
    roots = [home, *local_drive_roots()]
    if sys.platform == "win32":
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
                               r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders") as key:
                for name in ("Personal", "Desktop", "{374DE290-123F-4565-9164-39C4925E467B}"):
                    try:
                        roots.append(Path(os.path.expandvars(winreg.QueryValueEx(key, name)[0])))
                    except OSError:
                        continue
        except OSError:
            pass
        for name in ("OneDrive", "OneDriveCommercial", "OneDriveConsumer"):
            if value := os.environ.get(name):
                roots.append(Path(value))
    return list(dict.fromkeys(roots))


def pruned_directory(path):
    mac_app_location = sys.platform == "darwin" and path.name == "Applications" and path.parent in {Path.home(), Path("/"), Path("/System")}
    return mac_app_location or path.name.casefold() in SKIP_DIRECTORIES or path.name.casefold().endswith(".app")


def linked_path(path):
    return path.is_symlink() or (hasattr(path, "is_junction") and path.is_junction())


def discover_files(selected, file_types, excluded, cutoff, warn, checkpoint):
    @lru_cache(maxsize=None)
    def in_repository(directory):
        checkpoint()
        marker = directory / ".git"
        if marker.exists() or marker.is_symlink():
            return True
        return directory.parent != directory and in_repository(directory.parent)

    creation_dates = {}
    if metadata_file := os.environ.get("MOLLUSC_CREATION_METADATA"):
        try:
            creation_dates = json.loads(Path(metadata_file).read_text(encoding="utf-8-sig"))
        except FileNotFoundError:
            pass
        except (OSError, ValueError):
            warn("Source creation-date metadata could not be read; modification dates will be used when needed.")
    roots = []
    for candidate in document_roots():
        checkpoint()
        try:
            if candidate.is_dir() and not linked_path(candidate):
                root = candidate.resolve()
                if not any(root.is_relative_to(existing) for existing in roots):
                    roots = [existing for existing in roots if not existing.is_relative_to(root)]
                    roots.append(root)
            elif os.environ.get("MOLLUSC_DOCUMENT_ROOTS"):
                warn(f"Document location is unavailable: {candidate}")
        except OSError as exc:
            warn(f"Document location is unavailable: {candidate} ({exc})")
    if not roots:
        raise RuntimeError("No document locations are accessible. Run the backend on your Windows or macOS host so it can read your document folders.")

    # App history can add local paths, but explicit configured roots stay an isolation boundary.
    history = {}
    for entry in recent_files(warn, checkpoint):
        checkpoint()
        path = entry.path
        if sys.platform == "win32" and str(path).startswith("\\\\"):
            continue
        if not path.is_absolute():
            continue
        try:
            if linked_path(path) or any(linked_path(parent) for parent in path.parents):
                continue
            path = path.resolve()
        except OSError:
            continue
        entry = replace(entry, path=path)
        if sys.platform == "win32" and str(path).startswith("\\\\"):
            continue
        if not any(path.is_relative_to(root) for root in roots):
            continue
        history.setdefault(os.path.normcase(os.path.abspath(path)), []).append(entry)
    try:
        internal_exclusions = history_manifest().get("excludedPaths", [])
    except (OSError, ValueError):
        internal_exclusions = []
    internal_excluded = path_exclusion(internal_exclusions)

    def allowed(path):
        return not excluded(path) and not internal_excluded(path) and "mollusc" not in {part.casefold() for part in path.parts}

    def file_source(path, stat):
        extension = path.suffix.lower().lstrip(".")
        if extension not in file_types or path.name.startswith("~$") or not allowed(path) or support_document(path) or stat.st_size > 2 * 1024 * 1024:
            return None
        records = history.get(os.path.normcase(os.path.abspath(path)), [])
        known_app = next((item.app_id for item in records if item.app_id in selected), None)
        app_id = known_app or FILE_APPS.get(extension)
        if app_id not in selected:
            return None
        last_used = max((item.last_used or 0 for item in records), default=0)
        if max(stat.st_mtime, last_used) < cutoff:
            return None
        created = getattr(stat, "st_birthtime", stat.st_ctime if sys.platform == "win32" else None)
        if created is None:
            created = creation_dates.get(str(path).replace("\\", "/"))
            if not isinstance(created, (int, float)):
                created = next((item.created for item in records if item.created is not None), None)
        return Source(app_id, str(path), path.name, extension, stat.st_mtime, path,
                      created=created, history_source=", ".join(dict.fromkeys(item.origin for item in records)) or None,
                      last_used=last_used or None)

    aborted = Event()
    # Each worker lists one directory; no worker writes scan state or touches SQLite.
    def scan_directory(directory):
        children, found, warnings = [], [], []
        checkpoint()
        try:
            if in_repository(directory):
                return children, found, warnings
            with os.scandir(directory) as entries:
                for entry in entries:
                    checkpoint()
                    if aborted.is_set():
                        break
                    path = Path(entry.path)
                    try:
                        if entry.is_symlink():
                            continue
                        if entry.is_dir(follow_symlinks=False):
                            if not pruned_directory(path) and allowed(path) and not linked_path(path):
                                attributes = getattr(entry.stat(follow_symlinks=False), "st_file_attributes", 0)
                                if not attributes & (2 | 4):  # Windows system-directory attribute.
                                    children.append(path)
                        elif path.suffix.lower().lstrip(".") in file_types and entry.is_file(follow_symlinks=False):
                            stat = entry.stat(follow_symlinks=False)
                            if not getattr(stat, "st_file_attributes", 0) & (4 | 4096):
                                if source := file_source(path, stat):
                                    found.append(source)
                    except OSError as exc:
                        warnings.append(f"{path.name}: {exc}")
        except OSError as exc:
            warnings.append(str(exc))
        return children, sorted(found, key=lambda source: source.key), warnings

    seen_files, visited = set(), set()
    # History targets outside the usual tree are validated and yielded before traversal.
    for records in history.values():
        path = records[0].path
        checkpoint()
        if not allowed(path) or in_repository(path.parent) or any(pruned_directory(parent) for parent in path.parents) or linked_path(path):
            continue
        try:
            stat = path.stat()
            if getattr(stat, "st_file_attributes", 0) & (4 | 4096):
                continue
            if path.is_file() and (source := file_source(path, stat)):
                key = os.path.normcase(os.path.abspath(path))
                if key not in seen_files:
                    seen_files.add(key)
                    yield source
        except OSError:
            continue
    try:
        workers = max(1, min(16, int(os.environ.get("MOLLUSC_DISCOVERY_WORKERS", "4"))))
    except ValueError:
        workers = 4
    frontier, pending = deque(roots), {}
    warning_count = 0
    with ThreadPoolExecutor(max_workers=workers, thread_name_prefix="mollusc-discovery") as pool:
        try:
            while frontier or pending:
                checkpoint()
                while frontier and len(pending) < workers * 2:
                    directory = frontier.pop()
                    key = os.path.normcase(os.path.abspath(directory))
                    if key in visited or not allowed(directory):
                        continue
                    visited.add(key)
                    pending[pool.submit(scan_directory, directory)] = directory
                if not pending:
                    continue
                done, _ = wait(pending, timeout=0.1, return_when=FIRST_COMPLETED)
                for future in done:
                    pending.pop(future)
                    children, found, warnings = future.result()
                    frontier.extend(reversed(sorted(children)))
                    for message in warnings:
                        warning_count += 1
                        if warning_count <= 20:
                            warn(message)
                    for source in found:
                        checkpoint()
                        key = os.path.normcase(os.path.abspath(source.path))
                        if key not in seen_files:
                            seen_files.add(key)
                            yield source
        finally:
            aborted.set()
            for future in pending:
                future.cancel()
    if warning_count > 20:
        warn(f"{warning_count - 20} additional inaccessible paths were skipped.")


def sticky_notes(excluded):
    database = sticky_database()
    if excluded(Path("Sticky Notes")):
        return
    with closing(sqlite3.connect(database.resolve().as_uri() + "?mode=ro", uri=True, timeout=3)) as connection:
        rows = connection.execute(
            "SELECT Id, Text, UpdatedAt, CreatedAt FROM Note WHERE DeletedAt IS NULL OR DeletedAt = 0"
        )
        for note_id, body, ticks, created_ticks in rows:
            if body:
                # Sticky Notes stores .NET ticks and prefixes paragraphs with rich-text IDs.
                body = re.sub(r"(?m)^\\id=[0-9a-f-]+[ \t]*", "", body, flags=re.IGNORECASE)
                modified = (int(ticks) - 621355968000000000) / 10_000_000 if ticks else 0
                created = (int(created_ticks) - 621355968000000000) / 10_000_000 if created_ticks else None
                yield Source("sticky-notes", str(note_id), "Sticky Note.txt", "txt", modified, body=body, folder="Sticky Notes", created=created)


APPLE_SCRIPT = """
const notes = Application('Notes').notes();
JSON.stringify(notes.map(note => {
    try {
        return {
            id: note.id(),
            name: note.name(),
            folder: note.container().name(),
            modified: note.modificationDate().getTime() / 1000,
            created: note.creationDate().getTime() / 1000,
            body: note.body()
        };
    } catch (error) {
        return {error: String(error)};
    }
}));
"""


class NoteText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)

    def handle_starttag(self, tag, attrs):
        if tag in {"br", "div", "p", "li", "tr"}:
            self.parts.append("\n")


def apple_notes(excluded, warn):
    result = subprocess.run(
        ["/usr/bin/osascript", "-l", "JavaScript", "-e", APPLE_SCRIPT],
        capture_output=True, text=True, encoding="utf-8", timeout=30, check=False,
    )
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or "macOS Notes could not be read.")
    for note in json.loads(result.stdout):
        if "error" in note:
            warn(f"apple-notes: could not read a note ({note['error']}).")
            continue
        if excluded(Path("Notes") / note["folder"]):
            continue
        parser = NoteText()
        parser.feed(note["body"])
        yield Source("apple-notes", note["id"], f'{note["name"]}.md', "md",
                     note["modified"], body="".join(parser.parts).strip(), folder="Notes/" + note["folder"], created=note.get("created"))


def discover(settings, warn, checkpoint, cutoff):
    available = {app["id"] for app in capabilities()["apps"] if app["available"]}
    for app in sorted(set(settings.apps) - available):
        warn(f"{app} is unavailable on this host.")
    selected = available.intersection(settings.apps)
    file_types = set(settings.fileTypes)
    excluded = path_exclusion(folder.path for folder in settings.excludedFolders)
    if selected.intersection({"word", "notepad"}) and file_types:
        yield from discover_files(selected, file_types, excluded, cutoff, warn, checkpoint)
    for app, extension in (("sticky-notes", "txt"), ("apple-notes", "md")):
        if app in selected and extension in file_types:
            checkpoint()
            try:
                notes = sticky_notes(excluded) if app == "sticky-notes" else apple_notes(excluded, warn)
                for note in notes:
                    checkpoint()
                    if note.modified >= cutoff:
                        yield note
            except (OSError, sqlite3.Error, subprocess.SubprocessError, ValueError, RuntimeError) as exc:
                warn(f"{app}: {exc}")
