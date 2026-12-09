"""Readable prose; machine timestamps and verbatim citations stay unchanged."""
import re
import os
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

TIMESTAMP = re.compile(r"\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?\b")


def annotate_relative_timing(claim, documents):
    """Anchor a cited relative appointment to its original creation date."""
    pattern = r"\b(?:today|tomorrow|yesterday)\s+(?:at\s+)?(?:midday|noon|midnight)\b"
    if not re.search(pattern, claim["statement"], re.I) or re.search(r"\d{1,2}/\d{1,2}", claim["statement"]):
        return claim
    dates = set()
    zone = ZoneInfo(os.environ.get("TZ", "Europe/London"))
    indexed = {doc["sourceId"]: doc for doc in documents}
    for citation in claim["citations"]:
        doc = indexed.get(citation["sourceId"], {})
        relative = re.findall(r"\b(today|tomorrow|yesterday)\b", citation["quote"], re.I)
        clocks = re.findall(r"\b(midday|noon|midnight)\b", citation["quote"], re.I)
        if len(relative) != 1 or len(clocks) != 1 or not doc.get("createdAt"):
            continue
        reference = datetime.fromisoformat(doc["createdAt"]).astimezone(zone)
        day = reference.date() + timedelta(days={"today": 0, "tomorrow": 1, "yesterday": -1}[relative[0].lower()])
        dates.add((day, 0 if clocks[0].lower() == "midnight" else 12))
    if len(dates) != 1:
        return claim
    day, hour = dates.pop()
    offset = (day - datetime.now(zone).date()).days
    numeric = day.strftime("%d/%m") + (" at 12pm" if hour == 12 else " at 12am")
    wording = {0: "today", 1: "tomorrow", -1: "yesterday"}.get(offset)
    replacement = f"{wording} at {'midday' if hour == 12 else 'midnight'} ({numeric})" if wording else "on " + numeric
    return {**claim, "statement": re.sub(pattern, replacement, claim["statement"], flags=re.I)}


def readable_prose(text, time_zone=None):
    def format_timestamp(match):
        try:
            value = datetime.fromisoformat(match[0])
            if time_zone and value.tzinfo:
                value = value.astimezone(ZoneInfo(time_zone))
            clock = str(value.hour % 12 or 12)
            if value.minute:
                clock += f":{value.minute:02}"
            return value.strftime("%d/%m") + " at " + clock + ("am" if value.hour < 12 else "pm")
        except (ValueError, ZoneInfoNotFoundError):
            return match[0]
    text = re.sub(r"(?im)^\s*Possible connection \(unconfirmed\):\s*", "", text)
    text = re.sub(r",?\s+but (?:this|the connection|the agenda|it) is not confirmed\.?", ".", text, flags=re.I)
    return TIMESTAMP.sub(format_timestamp, text)


def readable_finding(finding):
    if not finding:
        return finding
    finding = dict(finding)
    finding["collated"] = True
    if finding["type"] == "calendar_event":
        # Pending collations from older versions also resume as notes.
        finding = {key: value for key, value in finding.items() if key not in {"start", "end", "timeZone", "participants", "location", "dateSource", "timingAssumed"}} | {
            "type": "organised_note", "body": readable_prose(finding.get("description", ""), finding.get("timeZone")),
            "suggestedTitles": [finding.get("title") or "Collated finding"], "suggestedTags": []}
        finding.pop("title", None)
        finding.pop("description", None)
    key = "body"
    if finding.get("title"):
        finding["title"] = readable_prose(finding["title"], finding.get("timeZone"))
    if finding.get("suggestedTitles"):
        finding["suggestedTitles"] = [readable_prose(title) for title in finding["suggestedTitles"]]
    finding[key] = readable_prose(finding.get(key, ""), finding.get("timeZone"))
    return finding
