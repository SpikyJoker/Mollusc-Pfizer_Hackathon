"""Real-model calendar precedence check with synthetic findings only."""
from datetime import datetime, timedelta
from app.calendar_duplicates import prefer_calendars
from app.filesearch import Source
import httpx
import json
from contextlib import contextmanager

class TraceClient(httpx.Client):
    @contextmanager
    def stream(self, *args, **kwargs):
        with super().stream(*args, **kwargs) as response:
            response.read()
            print("Model response:", "".join(json.loads(line).get("message", {}).get("content", "") for line in response.text.splitlines() if line), flush=True)
            yield response

httpx.Client = TraceClient

now = datetime.now().astimezone()
event = {"type": "calendar_event", "title": "Meeting with Casey", "description": "Meet Casey tomorrow at midday.",
    "start": (now+timedelta(days=1)).replace(hour=12, minute=0, second=0, microsecond=0).isoformat(), "timeZone": "Europe/London", "participants": ["Casey"]}
duplicate = {"type": "organised_note", "body": "Arrange to meet Casey tomorrow at midday."}
extra = {"type": "organised_note", "body": "Bring the printed quarterly report to the meeting with Casey."}
repair = {"type": "organised_note", "body": "Adjust the bike rear brake cable tension."}
purchase = {"type": "organised_note", "body": "Check the bike brake before buying new brake pads."}
for item in (event, duplicate, extra, repair, purchase):
    item["sources"] = [{"fileId": "demo", "createdAt": now.isoformat()}]
result = prefer_calendars([event, duplicate, extra, repair, purchase], None, lambda: None)
print(result, flush=True)
assert result == [event, extra, repair, purchase]
