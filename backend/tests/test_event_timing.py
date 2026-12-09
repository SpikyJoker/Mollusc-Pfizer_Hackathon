from datetime import datetime
from pathlib import Path
import sys
import unittest
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.filesearch import Source
from app.inference import CalendarEvent, event_start


class EventTimingTests(unittest.TestCase):
    def setUp(self):
        self.zone = ZoneInfo("Europe/London")
        self.source = Source("notepad", "note", "note.txt", "txt", datetime(2026, 7, 15, 14, tzinfo=self.zone).timestamp())

    def event(self, **changes):
        return CalendarEvent(**({"type": "calendar_event", "evidence": "Equipment collection appointment", "title": "Equipment collection appointment", "start": None, "end": None, "timeZone": "Europe/London", "description": "Collect equipment.", "location": None, "participants": []} | changes))

    def test_explicit_date_without_time_uses_midnight_on_event_day(self):
        self.assertEqual(event_start(self.event(date="2026-08-04"), self.source, self.zone), ("2026-08-04T00:00:00+01:00", True, "event"))
        self.assertEqual(event_start(self.event(start="2026-08-04"), self.source, self.zone)[0], "2026-08-04T00:00:00+01:00")

    def test_unknown_date_stays_unknown_even_when_source_date_exists(self):
        self.assertEqual(event_start(self.event(), self.source, self.zone), (None, True, "unknown"))

    def test_real_time_is_preserved(self):
        self.assertEqual(event_start(self.event(start="2026-08-04T10:30:00+01:00"), self.source, self.zone), ("2026-08-04T10:30:00+01:00", False, "event"))

    def test_source_without_date_stays_unknown(self):
        self.source.modified = 0
        self.assertEqual(event_start(self.event(), self.source, self.zone), (None, True, "unknown"))

    def test_informal_midday_tomorrow_uses_creation_date_not_modified_date(self):
        self.source.created = datetime(2026, 11, 22, 7, 32, tzinfo=self.zone).timestamp()
        self.source.modified = datetime(2026, 12, 15, 9, tzinfo=self.zone).timestamp()
        event = self.event(evidence="Meet up with Manav again at midday tomorrow", title="Meeting with Manav", start="2026-12-16T10:00:00+00:00")
        self.assertEqual(event_start(event, self.source, self.zone), ("2026-11-23T12:00:00+00:00", False, "event"))

    def test_relative_day_crosses_daylight_saving_boundary(self):
        self.source.created = datetime(2026, 3, 28, 19, tzinfo=self.zone).timestamp()
        event = self.event(evidence="Meet tomorrow at noon")
        self.assertEqual(event_start(event, self.source, self.zone)[0], "2026-03-29T12:00:00+01:00")
