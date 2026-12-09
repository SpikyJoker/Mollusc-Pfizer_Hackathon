"""Use a unique stored event's actual time instead of asking a model to restate it."""
import re
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import HTTPException

from .library import library_root
from .saved_findings import read_finding, read_records
from .collation_wording import readable_prose


def known_timing(question, documents):
    records = read_records()
    events = []
    for doc in documents:
        if doc.get("kind") != "finding":
            continue
        try:
            relative = doc["path"].relative_to(library_root())
            event = read_finding(doc["path"], relative, records.get(relative.as_posix(), {}))["finding"]
            quote = next((line.strip() for line in doc["passage"].splitlines() if line.strip().startswith("Date: ") and "Unknown" not in line), None)
            if event["type"] == "calendar_event" and event.get("start") and quote:
                events.append((event, doc["sourceId"], quote))
        except (OSError, ValueError, HTTPException):
            continue
    if len(events) != 1:
        return None
    event, source_id, quote = events[0]
    next_meeting = bool(re.search(r"\bnext\b", question, re.I))
    date = datetime.fromisoformat(event["start"])
    if date.tzinfo is None:
        date = date.replace(tzinfo=ZoneInfo(event["timeZone"]))
    else:
        date = date.astimezone(ZoneInfo(event["timeZone"]))
    if next_meeting and date < datetime.now(date.tzinfo):
        return {"facts": [], "assumptions": [], "omittedUnsupported": False}
    person = " with " + event["participants"][0] if len(event["participants"]) == 1 else ""
    now = datetime.now(date.tzinfo)
    offset = (date.date() - now.date()).days
    day = {0: "today", 1: "tomorrow"}.get(offset)
    clock = "midday" if date.hour == 12 and date.minute == 0 else "midnight" if date.hour == 0 and date.minute == 0 else readable_prose(event["start"], event["timeZone"]).split(" at ")[-1]
    when = readable_prose(event["start"], event["timeZone"])
    if event.get("timingAssumed"):
        when = date.strftime("%d/%m") + "; the time is not recorded"
        detail = "on " + when
    else:
        detail = f"{day} at {clock} ({when})" if day else f"on {when}"
    title = ("Next meeting" if next_meeting else "Meeting") + person
    subject = "You are meeting " + event["participants"][0] if person else "Your meeting is"
    return {"title": title, "facts": [{"statement": f"{subject} {detail}.", "citations": [{"sourceId": source_id, "quote": quote}]}], "assumptions": [], "omittedUnsupported": False}
