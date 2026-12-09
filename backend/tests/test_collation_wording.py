import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.collation_wording import readable_prose, readable_finding, annotate_relative_timing


class CollationWordingTests(unittest.TestCase):
    def test_relative_date_annotation_uses_source_creation_and_preserves_quotes(self):
        claim = {"statement": "You are meeting Casey tomorrow at midday.", "citations": [{"sourceId": "meeting", "quote": "Meet Casey tomorrow at midday."}]}
        docs = [{"sourceId": "meeting", "createdAt": "2026-11-22T10:00:00+00:00"}]
        result = annotate_relative_timing(claim, docs)
        self.assertIn("23/11 at 12pm", result["statement"])
        self.assertEqual(result["citations"], claim["citations"])
        self.assertEqual(claim["statement"], "You are meeting Casey tomorrow at midday.")

    def test_readable_dates_and_twelve_hour_clock(self):
        self.assertEqual(readable_prose("Meet on 2026-11-23T12:00:00+00:00."), "Meet on 23/11 at 12pm.")
        self.assertEqual(readable_prose("2026-11-23T00:00:00Z"), "23/11 at 12am")
        self.assertEqual(readable_prose("2026-11-23T15:30:00+00:00"), "23/11 at 3:30pm")
        self.assertEqual(readable_prose("2026-07-23T12:00:00Z", "Europe/London"), "23/07 at 1pm")

    def test_canned_labels_removed_but_natural_reasoning_kept(self):
        text = "Possible connection (unconfirmed): The request might explain the meeting, but this is not confirmed."
        self.assertEqual(readable_prose(text), "The request might explain the meeting.")

    def test_legacy_collation_becomes_note_without_mutating_source_calendar(self):
        original = {"type": "calendar_event", "title": "Meeting", "start": "2026-11-23T12:00:00+00:00", "timeZone": "Europe/London", "participants": ["Manav"], "description": "Next on 2026-11-23T12:00:00+00:00."}
        result = readable_finding(original)
        self.assertEqual(result["body"], "Next on 23/11 at 12pm.")
        self.assertEqual(result["type"], "organised_note")
        self.assertNotIn("start", result)
        self.assertEqual(result["suggestedTitles"], ["Meeting"])
        self.assertEqual(original["description"], "Next on 2026-11-23T12:00:00+00:00.")


if __name__ == "__main__": unittest.main()
