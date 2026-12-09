from datetime import datetime
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.calendar_duplicates import prefer_calendars
from app.filesearch import Source


class CalendarDuplicateTests(unittest.TestCase):
    def setUp(self):
        self.source = Source("notepad", "test", "Meeting.txt", "txt", datetime.now().timestamp())
        self.event = {"type": "calendar_event", "title": "Meeting with Casey", "description": "Meet Casey tomorrow at midday.", "start": "2026-11-23T12:00:00+00:00"}
        self.note = {"type": "organised_note", "body": "Arrange to meet Casey tomorrow at midday."}
        self.other = {"type": "organised_note", "body": "Bring the quarterly report to the meeting."}

    def classify(self, findings, decisions):
        client = httpx.Client
        def response(_):
            return httpx.Response(200, text=json.dumps({"message": {"content": json.dumps({"coveredNotes": decisions})}, "done": True}) + "\n")
        with patch("app.calendar_duplicates.httpx.Client", side_effect=lambda **kwargs: client(transport=httpx.MockTransport(response), **kwargs)):
            return prefer_calendars(findings, self.source, lambda: None)

    def test_event_wins_over_duplicate_note_but_distinct_detail_is_retained(self):
        result = self.classify([self.event, self.note, self.other], [{"noteId": "note_1", "eventId": "event_0", "noteQuote": self.note["body"], "eventQuote": self.event["description"]}])
        self.assertEqual(result, [self.event, self.other])

    def test_separate_bike_actions_are_never_collapsed_as_calendar_duplicates(self):
        repair = {"type": "organised_note", "body": "Adjust brake cable tension."}
        purchase = {"type": "organised_note", "body": "Check the brake before buying replacement parts."}
        with patch("app.calendar_duplicates.httpx.Client") as model:
            self.assertEqual(prefer_calendars([repair, purchase], self.source, lambda: None), [repair, purchase])
        model.assert_not_called()

    def test_invalid_quotes_cannot_hide_a_note(self):
        result = self.classify([self.event, self.other], [{"noteId": "note_1", "eventId": "event_0", "noteQuote": "Invented quote", "eventQuote": self.event["description"]}])
        self.assertEqual(result, [self.event, self.other])

    def test_literal_duplicate_from_scan_metadata_needs_no_model_call(self):
        event = {**self.event, "sources": [{"createdAt": "2026-11-22T10:00:00+00:00"}]}
        note = {**self.note, "sources": [{"createdAt": "2026-11-22T10:00:00+00:00"}]}
        with patch("app.calendar_duplicates.httpx.Client") as model:
            self.assertEqual(prefer_calendars([event, note], None, lambda: None), [event])
        model.assert_not_called()


if __name__ == "__main__": unittest.main()
