"""Browse user-owned finding documents, independently of an in-memory scan."""
import hashlib
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException

from .filesearch import linked_path
from .library import library_root, safe_file, digest


def finding_paths():
    root = library_root()
    if not root.is_dir():
        return
    for directory, folders, names in os.walk(root, followlinks=False):
        folders[:] = [name for name in folders if not name.startswith(".") and name.casefold() != "originals" and not linked_path(Path(directory) / name)]
        for name in names:
            path = Path(directory) / name
            relative = path.relative_to(root)
            if not name.startswith(".") and path.suffix.lower() == ".txt" and any(part.startswith("findingset-") for part in relative.parts[:-1]) and not linked_path(path):
                yield path, relative


def identifier(relative):
    return hashlib.sha256(relative.as_posix().encode()).hexdigest()


def resolve_finding(finding_id):
    if not re.fullmatch(r"[a-f0-9]{64}", finding_id):
        raise HTTPException(404, "Saved finding not found.")
    for path, relative in finding_paths():
        if identifier(relative) == finding_id:
            try:
                target = safe_file(path)
                if target.is_relative_to(library_root()):
                    return target, relative
            except (OSError, ValueError):
                break
    raise HTTPException(404, "This finding was removed, expired or moved. Refresh the list.")


def read_records():
    try:
        records = json.loads((library_root() / ".retention.json").read_text(encoding="utf-8"))
        return records if isinstance(records, dict) else {}
    except (OSError, ValueError):
        return {}


def iso(value):
    return datetime.fromtimestamp(value, timezone.utc).isoformat() if isinstance(value, (int, float)) else None


def event_value(value):
    try:
        return datetime.fromisoformat(value).isoformat()
    except (ValueError, TypeError):
        return None


def read_finding(path, relative, record):
    with path.open("rb") as document:
        data = document.read(2 * 1024 * 1024 + 1)
    if len(data) > 2 * 1024 * 1024:
        raise HTTPException(413, "This finding is too large to preview.")
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1252", errors="replace")
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    first, _, body = text.partition("\n")
    title = first.strip() or re.sub(r"^\d+-", "", path.stem)
    finding_id = identifier(relative)
    common = {"findingId": finding_id, "fileId": finding_id, "filename": path.name, "decision": "confirmed", "sources": []}
    timing = re.search(r"(?:^|\n\n)Date: ([^\n]+)\n\nEnd: ([^\n]+)\n\nTime zone: ([^\n]+)", body)
    kind = record.get("type") or ("calendar_event" if timing else "organised_note")
    if kind == "calendar_event" and timing:
        zone = timing[3].strip()
        try:
            ZoneInfo(zone)
        except (ZoneInfoNotFoundError, ValueError):
            zone = "UTC"
        location = re.search(r"(?:^|\n\n)Location: ([^\n]+)", body[timing.end():])
        participants = re.search(r"(?:^|\n\n)Participants: ([^\n]+)", body[timing.end():])
        start, end = event_value(timing[1]), event_value(timing[2])
        finding = {**common, "type": "calendar_event", "title": title, "description": body[:timing.start()].strip(),
                   "start": start, "end": end, "timeZone": zone, "location": location[1] if location else None,
                   "participants": participants[1].split(", ") if participants else [], "needsTimingReview": not start or not end,
                   "dateSource": "event" if start else "unknown", "timingAssumed": bool(record.get("timingAssumed")) if record.get("digest") == hashlib.sha256(data).hexdigest() else False}
    else:
        finding = {**common, "type": "organised_note", "body": body.strip(), "suggestedTitles": [title], "suggestedTags": []}
    if record.get("collated"):
        from .collation_wording import readable_finding
        finding = readable_finding(finding)
    stat = path.stat()
    project = record.get("project") or next((part for part in relative.parts[:-1] if not part.startswith("findingset-")), None)
    item = {"id": finding_id, "title": title, "type": "collated_finding" if record.get("collated") else finding["type"], "project": project, "folder": relative.parent.as_posix(),
            "savedAt": iso(record.get("savedAt", stat.st_mtime)), "digest": hashlib.sha256(data).hexdigest(), "filename": path.name,
            "excerpt": " ".join((finding.get("body") or finding.get("description") or "").split())[:240]}
    return {"item": item, "text": text, "finding": finding, "sourceCreatedAt": iso(record.get("createdAt"))}


def list_findings():
    records = read_records()
    items = []
    for path, relative in finding_paths():
        try:
            safe_file(path)
            items.append(read_finding(path, relative, records.get(relative.as_posix(), {}))["item"])
        except (OSError, ValueError, HTTPException):
            continue
    return sorted(items, key=lambda item: item["savedAt"] or "", reverse=True)


def get_finding(finding_id):
    path, relative = resolve_finding(finding_id)
    try:
        return read_finding(path, relative, read_records().get(relative.as_posix(), {}))
    except OSError:
        raise HTTPException(404, "This finding is no longer available. Refresh the list.") from None


def delete_finding(finding_id, expected_digest):
    from send2trash import send2trash
    path, relative = resolve_finding(finding_id)
    try:
        if digest(path) != expected_digest:
            raise HTTPException(409, "This finding changed. Refresh and read the latest version before deleting it.")
        send2trash(str(path))
    except OSError:
        raise HTTPException(409, "The finding could not be moved to the Recycle Bin. It has been kept.") from None
    # Expiry will forget a missing entry without rewriting another process's index.
    return {"deleted": True}
