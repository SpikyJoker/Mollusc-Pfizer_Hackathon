"""User-owned document library and explicit, hash-checked completion plans."""
import hashlib
import json
import os
import re
import time
import uuid
from contextlib import closing
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException
from pydantic import BaseModel

from .filesearch import Source, linked_path
from .inference import extract

RETENTION_DAYS = 30


class FileChoice(BaseModel):
    fileId: str
    deleteOriginal: bool = True
    allowAgain: bool = False
    saveOriginal: bool = True
    blacklistFolder: bool = False


class CompletionChoices(BaseModel):
    files: list[FileChoice]


def container_backend():
    return bool(os.environ.get("MOLLUSC_HISTORY_MANIFEST")) or Path("/.dockerenv").exists()


def library_root():
    if value := os.environ.get("MOLLUSC_LIBRARY_ROOT") or os.environ.get("MOLLUSC_LIBRARY_DIR"):
        return Path(value).resolve()
    documents = Path.home() / "Documents"
    if os.name == "nt":
        # Respect redirected/OneDrive Documents, rather than guessing the profile path.
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders") as key:
                documents = Path(os.path.expandvars(winreg.QueryValueEx(key, "Personal")[0]))
        except OSError:
            pass
    return (documents / "Mollusc").resolve()


def digest(path):
    with Path(path).open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def safe_file(path):
    path = Path(path)
    if linked_path(path) or any(linked_path(parent) for parent in path.parents):
        raise ValueError("Linked files cannot be moved or removed.")
    if not path.is_file():
        raise ValueError("The original file is no longer available.")
    return path.resolve()


def clean_name(value):
    value = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "-", value).strip(" .")[:80].rstrip(" .") or "Finding"
    if re.fullmatch(r"(?i:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])", value.split(".")[0]):
        value = "_" + value
    return value


def finding_text(item):
    if item["type"] == "organised_note":
        return f"{item['suggestedTitles'][0]}\n\n{item['body'].strip()}\n"
    parts = [item["title"], item.get("description", ""), "Date: " + (item.get("start") or "Unknown"),
             "End: " + (item.get("end") or "Unknown"), "Time zone: " + (item.get("timeZone") or "Unknown")]
    if item.get("location"):
        parts.append("Location: " + item["location"])
    if item.get("participants"):
        parts.append("Participants: " + ", ".join(item["participants"]))
    return "\n\n".join(parts) + "\n"


def stored_exclusions(connection):
    connection.execute("CREATE TABLE IF NOT EXISTS excluded_directories (path TEXT PRIMARY KEY)")
    return [row[0] for row in connection.execute("SELECT path FROM excluded_directories")]


def library_sources(checkpoint):
    root = library_root()
    if not root.is_dir():
        return
    try:
        metadata = json.loads((root / ".retention.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        metadata = {}
    for directory, folders, files in os.walk(root, followlinks=False):
        checkpoint()
        folders[:] = [name for name in folders if not name.startswith(".") and not linked_path(Path(directory) / name)]
        for name in sorted(files):
            checkpoint()
            path = Path(directory) / name
            if path.suffix.lower() not in {".txt", ".docx", ".md"} or linked_path(path):
                continue
            stat = path.stat()
            if stat.st_size > 2 * 1024 * 1024:
                continue
            extension = path.suffix[1:].lower()
            yield Source("word" if extension == "docx" else "notepad", str(path), name, extension, stat.st_mtime, path,
                         created=metadata.get(path.relative_to(root).as_posix(), {}).get("createdAt") or getattr(stat, "st_birthtime", stat.st_mtime))


def matching_context(findings, checkpoint):
    # Retrieve small candidate set; the LLM still decides whether a relationship exists.
    query = " ".join(finding_text(item) for item in findings)
    words = {word.casefold() for word in re.findall(r"\b[\w-]{3,}\b", query)} - {"meeting", "tomorrow", "unknown", "date", "time", "with", "the", "and", "for", "that", "this"}
    candidates = []
    for source in library_sources(checkpoint):
        try:
            text = extract(source.path, source.extension)
        except (OSError, ValueError):
            continue
        if len(text.split()) > 1500 or len(text) > 12000:
            continue
        overlap = words.intersection(word.casefold() for word in re.findall(r"\b[\w-]{3,}\b", text))
        if overlap:
            candidates.append((len(overlap), source, text))
    return [(source, text) for _, source, text in sorted(candidates, key=lambda item: item[0], reverse=True)[:8]]


def prepare_completion(service, scan_id, choices):
    with service.lock:
        job = service.get(scan_id)
        service.results(scan_id)
        if job.completion:
            if job.completion["finished"]:
                return job.completion
            previous = {item["fileId"]: item for item in job.completion["actions"]}
            if len(choices.files) != len(previous) or {item.fileId for item in choices.files} != set(previous):
                raise HTTPException(422, "Choose an action for every file.")
            for choice in choices.files:
                item = previous[choice.fileId]
                if choice.saveOriginal != item["saveOriginal"] or (choice.deleteOriginal and not item["deleteOriginal"]):
                    raise HTTPException(409, "Files have already been saved. You can keep remaining originals, change repeat-search choices or exclusions, then retry.")
            for choice in choices.files:
                previous[choice.fileId].update(choice.model_dump())
            job.completion["choices"] = [choice.model_dump() for choice in choices.files]
            return job.completion
        if any(job.decisions.get(item["findingId"], "pending") == "pending" for item in service.review_findings(job)):
            raise HTTPException(409, "Review every finding before finishing.")
        known = {item["fileId"]: item for item in job.files if item["status"] != "seen"}
        if len(choices.files) != len(known) or {item.fileId for item in choices.files} != set(known):
            raise HTTPException(422, "Choose an action for every discovered file, without duplicates.")
        actions = []
        for choice in choices.files:
            preview = known[choice.fileId]
            if preview["status"] != "processed" and (choice.deleteOriginal or choice.saveOriginal):
                raise HTTPException(422, "Skipped or unread files must be kept in place.")
            path = job.file_paths.get(choice.fileId)
            expected = job.file_digests.get(choice.fileId)
            if path and (choice.deleteOriginal or choice.saveOriginal):
                try:
                    path = str(safe_file(path))
                    if digest(path) != expected:
                        raise ValueError("The file changed after scanning. Keep it and scan it again.")
                except (OSError, ValueError) as exc:
                    raise HTTPException(409, f"{preview['filename']}: {exc}") from exc
            actions.append({**choice.model_dump(), "path": path, "digest": expected, "filename": preview["filename"], "folder": preview.get("folder"), "processed": preview["status"] == "processed", "createdAt": preview.get("createdAt")})
        confirmed = [item for item in service.review_findings(job) if job.decisions.get(item["findingId"]) == "confirmed"]
        # Labels are assigned during scan preparation, not on the destructive path.
        root = library_root()
        root.mkdir(parents=True, exist_ok=True)
        folder = Path(job.export_folder) if job.export_folder else root / ("findingset-" + datetime.now().astimezone().strftime("%Y%m%d-%H%M%S-%f"))
        if confirmed or any(action["saveOriginal"] for action in actions):
            folder.mkdir(exist_ok=True)
        job.export_folder = str(folder)
        written = []
        creation_dates = {}
        finding_metadata = {}
        for index, item in enumerate(confirmed, 1):
            title = item.get("title") or item["suggestedTitles"][0]
            parent = ((root / clean_name(item["project"]) / folder.name) if job.settings.mode == "collate" else (folder / clean_name(item["project"]))) if item.get("project") else folder
            parent.mkdir(parents=True, exist_ok=True)
            output = parent / (str(index) + "-" + clean_name(title) + ".txt")
            output.write_text(finding_text(item), encoding="utf-8")
            written.append(str(output))
            finding_metadata[str(output)] = {"type": item["type"], "project": item.get("project"), "timingAssumed": item.get("timingAssumed", False)}
            source_ids = {source["fileId"] for source in item.get("sources", [])}
            if not source_ids and item.get("fileId"):
                source_ids.add(item["fileId"])
            finding_metadata[str(output)]["sourceDigests"] = sorted({job.file_digests[key] for key in source_ids}) if source_ids and all(job.file_digests.get(key) for key in source_ids) else []
            source_dates = [source.get("createdAt") or source.get("modifiedAt") for source in item.get("sources", [])]
            creation_dates[str(output)] = next((value for value in source_dates if value), None)
        originals = folder / "Originals"
        for index, action in enumerate(actions, 1):
            if action["saveOriginal"]:
                originals.mkdir(exist_ok=True)
                destination = originals / (str(index) + "-" + clean_name(Path(action["filename"]).stem) + Path(action["filename"]).suffix.lower())
                if action["path"]:
                    import shutil
                    shutil.copy2(action["path"], destination)
                    if digest(destination) != action["digest"]:
                        raise HTTPException(409, "A file changed while being preserved. Originals were kept.")
                else:
                    destination = destination.with_suffix(".txt")
                    destination.write_text(job.file_texts.get(action["fileId"], ""), encoding="utf-8")
                action["savedPath"] = str(destination)
                written.append(str(destination))
                creation_dates[str(destination)] = action.get("createdAt")
        if written:
            register_files(written, creation_dates, finding_metadata)
        job.completion = {"scanId": scan_id, "token": str(uuid.uuid4()), "folder": str(folder), "actions": actions,
                          "choices": [choice.model_dump() for choice in choices.files], "finished": False}
        return job.completion


def finish_completion(service, scan_id, token, removed):
    with service.lock:
        job = service.get(scan_id)
        plan = job.completion
        if not plan or plan["token"] != token:
            raise HTTPException(403, "Invalid completion token.")
        if plan["finished"]:
            return {"folder": plan["folder"], "finished": True}
        required = {item["fileId"] for item in plan["actions"] if item["deleteOriginal"] and item["path"]}
        if set(removed) != required:
            raise HTTPException(409, "Some originals could not be cleaned up. Keep this page open and retry.")
        for item in plan["actions"]:
            if item["fileId"] in required and Path(item["path"]).exists():
                raise HTTPException(409, "An original is still present. Retry cleanup before finishing.")
        with closing(service.history()) as history, history:
            stored_exclusions(history)
            allow = {item["digest"] for item in plan["actions"] if item["allowAgain"]}
            for item in plan["actions"]:
                if item["digest"]:
                    history.execute("DELETE FROM processed WHERE digest = ?", (item["digest"],))
                    if item["digest"] not in allow:
                        history.execute("INSERT OR IGNORE INTO processed VALUES (?)", (item["digest"],))
                if item["blacklistFolder"] and item["folder"]:
                    history.execute("INSERT OR IGNORE INTO excluded_directories VALUES (?)", (item["folder"],))
            # Hashes and preferences persist; document bodies belong in the user's library.
            for table in ("related_notes", "synthesis_cache", "relationship_cache"):
                if history.execute("SELECT 1 FROM sqlite_master WHERE name = ?", (table,)).fetchone():
                    history.execute(f"DELETE FROM {table}")
        job.file_texts.clear()
        plan["finished"] = True
        return {"folder": plan["folder"], "finished": True}


def execute_cleanup(plan, mapper=lambda value: Path(value)):
    from send2trash import send2trash
    removed = []
    for item in plan["actions"]:
        if not item["deleteOriginal"] or not item["path"]:
            continue
        path = mapper(item["path"])
        # A retry after a successful recycle operation need not find the original.
        if path.exists():
            path = safe_file(path)
            if digest(path) != item["digest"]:
                raise HTTPException(409, f"{item['filename']} changed after scanning; it was kept.")
            if item.get("savedPath"):
                saved = mapper(item["savedPath"])
                if digest(safe_file(saved)) != item["digest"]:
                    raise HTTPException(409, "The preserved original is unavailable. Cleanup stopped.")
            try:
                send2trash(str(path))
            except OSError as exc:
                raise HTTPException(409, f"{item['filename']}: could not recycle the original; it was kept ({exc}).") from exc
        removed.append(item["fileId"])
    return removed


def register_files(paths, creation_dates=None, finding_metadata=None):
    root = library_root()
    path = root / ".retention.json"
    records = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    for value in paths:
        file = Path(value)
        created = (creation_dates or {}).get(str(file))
        try:
            created = datetime.fromisoformat(created).timestamp() if isinstance(created, str) else created
        except ValueError:
            created = None
        records[file.relative_to(root).as_posix()] = {"savedAt": time.time(), "digest": digest(file), "createdAt": created, **(finding_metadata or {}).get(str(file), {})}
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(records), encoding="utf-8")
    temporary.replace(path)


def expire_library():
    """Expire only tracked, unchanged files; never remove arbitrary user documents."""
    from send2trash import send2trash
    root = library_root()
    manifest = root / ".retention.json"
    if not manifest.is_file():
        return
    records = json.loads(manifest.read_text(encoding="utf-8"))
    cutoff = time.time() - RETENTION_DAYS * 86400
    for relative, record in list(records.items()):
        candidate = root / relative
        if not candidate.resolve().is_relative_to(root) or record["savedAt"] > cutoff:
            continue
        if not candidate.exists():
            records.pop(relative)
            continue
        try:
            if digest(safe_file(candidate)) == record["digest"]:
                send2trash(str(candidate))
                records.pop(relative)
        except (OSError, ValueError):
            continue
    temporary = manifest.with_suffix(".tmp")
    temporary.write_text(json.dumps(records), encoding="utf-8")
    temporary.replace(manifest)


async def retention_loop():
    import asyncio
    while True:
        try:
            await asyncio.to_thread(expire_library)
        except (OSError, ValueError):
            pass
        await asyncio.sleep(3600)
