import json
import sqlite3
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.synthesis import synthesize_related


def event(identifier="event", start="2026-11-23T12:00:00+00:00"):
    return {"findingId": identifier, "fileId": identifier, "filename": identifier+".txt", "type": "calendar_event", "title": "Meet Manav", "description": "Meet Manav tomorrow at midday.", "sourceEvidence": "Meet up with Manav again at midday tomorrow", "start": start, "end": None, "timeZone": "Europe/London", "participants": ["Manav"], "location": None, "dateSource": "event", "timingAssumed": False, "needsTimingReview": True}


def note(body="The next meeting with Manav will discuss the quarterly report."):
    return {"findingId": "topic", "fileId": "topic", "filename": "topic.txt", "type": "organised_note", "body": body, "sourceEvidence": body, "suggestedTitles": ["Meeting topic", "Quarterly report", "Discussion"], "suggestedTags": []}


class SynthesisTests(unittest.TestCase):
    def setUp(self):
        duplicates = patch("app.calendar_duplicates.prefer_calendars", side_effect=lambda findings, *_: findings)
        duplicates.start()
        self.addCleanup(duplicates.stop)
        context = patch("app.library.matching_context", return_value=[])
        context.start()
        self.addCleanup(context.stop)
        screening = patch("app.screening.classify", return_value={})
        screening.start()
        self.addCleanup(screening.stop)

    def run_synthesis(self, members, response, expected_calls=1):
        connection = sqlite3.connect(":memory:")
        self.addCleanup(connection.close)
        calls = []
        def handler(request):
            calls.append(json.loads(request.content))
            return httpx.Response(200, text=json.dumps({"message": {"content": json.dumps(response)}, "done": True})+"\n")
        client = httpx.Client
        with patch("app.synthesis.httpx.Client", side_effect=lambda **kwargs: client(transport=httpx.MockTransport(handler), **kwargs)):
            result = synthesize_related(members, connection, lambda: None)
            self.assertEqual(synthesize_related(members, connection, lambda: None), result)
        self.assertEqual(len(calls), expected_calls)
        return result

    def test_duplicate_note_collapses_to_existing_calendar_event(self):
        result = self.run_synthesis([note("Meet up with Manav again at midday tomorrow"), event()], {"duplicateOnly": True, "additions": [], "finding": None})
        self.assertEqual(result["type"], "calendar_event")
        self.assertEqual(result["title"], "Meet Manav")
        self.assertNotIn("body", result)

    def test_complementary_topic_enriches_event_and_preserves_real_timing(self):
        finding = {"type": "calendar_event", "evidence": note()["body"], "title": "Meet Manav about the quarterly report", "description": "Discuss the quarterly report with Manav.", "start": "2030-01-01T15:00:00Z", "end": "2030-01-01T16:00:00Z", "timeZone": "UTC", "location": "Invented room", "participants": ["Invented person"]}
        result = self.run_synthesis([event(), note()], {"duplicateOnly": False, "additions": [{"findingId": "topic", "fact": "quarterly report", "evidence": note()["body"]}], "finding": finding})
        self.assertEqual(result["title"], finding["title"])
        self.assertEqual(result["start"], event()["start"])
        self.assertIsNone(result["end"])
        self.assertEqual(result["timeZone"], "Europe/London")
        self.assertEqual(result["participants"], ["Manav"])
        self.assertIsNone(result["location"])
        self.assertNotIn("Source:", result["description"])

    def test_distinct_meeting_times_are_not_merged(self):
        with self.assertRaisesRegex(ValueError, "Different scheduled meetings"):
            self.run_synthesis([event(), event("later", "2026-11-24T12:00:00+00:00")], {"duplicateOnly": True, "additions": [], "finding": None})

    def test_unknown_date_is_not_invented(self):
        result = self.run_synthesis([event(start=None), note()], {"duplicateOnly": True, "additions": [], "finding": None})
        self.assertIsNone(result["start"])

    def test_missing_novel_evidence_keeps_original_without_invented_agenda(self):
        finding = {"type": "calendar_event", "evidence": note()["body"], "title": "Meet Manav about an unspecified agenda", "description": "No agenda known.", "start": None, "end": None, "timeZone": None, "location": None, "participants": []}
        result = self.run_synthesis([event(), note()], {"duplicateOnly": False, "additions": [], "finding": finding})
        self.assertEqual(result["title"], "Meet Manav")
        self.assertEqual(result["description"], event()["description"])

    def test_scan_replaces_event_and_context_with_one_calendar_finding(self):
        from tempfile import TemporaryDirectory
        from app.scans import Job, ScanService, ScanSettings
        from app.filesearch import Source
        with TemporaryDirectory() as directory:
            root = Path(directory)
            sources = []
            for name, body in [("meeting.txt", event()["sourceEvidence"]), ("agenda.txt", note()["body"])]:
                path = root / name
                path.write_text(body)
                sources.append(Source("notepad", str(path), name, "txt", path.stat().st_mtime, path=path))
            service = ScanService(root / "history.sqlite3")
            self.addCleanup(service.close)
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"], recent=False))
            service.jobs[job.scan_id] = job
            def relationships(findings, *_args):
                return [{"leftId": findings[0]["findingId"], "rightId": findings[1]["findingId"], "reason": "The agenda describes this next meeting.", "leftEvidence": event()["sourceEvidence"], "rightEvidence": note()["body"]}]
            enriched = dict(event(), title="Meet Manav about the quarterly report", description="Discuss the quarterly report with Manav.")
            with patch("app.scans.discover", return_value=sources), patch("app.scans.infer", side_effect=[[event()], [note()]]), patch("app.scans.detect_relationships", side_effect=relationships), patch("app.scans.synthesize_related", return_value=enriched):
                service.run(job)
            self.assertEqual(job.status, "completed", job.error)
            visible = service.results(job.scan_id)["findings"]
            self.assertEqual(len(visible), 1)
            self.assertEqual(visible[0]["type"], "calendar_event")
            self.assertEqual(visible[0]["title"], "Meet Manav about the quarterly report")
            self.assertEqual(len(visible[0]["sources"]), 2)
            self.assertEqual(len(job.file_texts), 2)
            self.assertEqual(len(service.saved_related_notes()[0]["members"]), 2)

    def test_validated_agenda_fills_missing_time_without_another_model_call(self):
        anchor = dict(event(), location="Cedar room")
        agenda = dict(event("agenda", None), title="Discuss Quarterly Report with Manav", description="Discuss the quarterly report.", topic="quarterly report", sourceEvidence=note()["body"])
        result = self.run_synthesis([anchor, agenda], {}, expected_calls=0)
        self.assertEqual(result["title"], agenda["title"])
        self.assertEqual(result["start"], anchor["start"])
        self.assertEqual(result["location"], "Cedar room")
