import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import inference
from app.filesearch import Source
from app.scans import Job, ScanService, ScanSettings


class InferenceTimeoutTests(unittest.TestCase):
    def setUp(self):
        screening = patch("app.screening.classify", return_value={})
        screening.start()
        self.addCleanup(screening.stop)

    def test_cold_start_timeout_and_keep_alive_are_sent(self):
        seen = []
        def handler(request):
            seen.append(request)
            return httpx.Response(200, text=json.dumps({"message": {"content": '{"findings": []}'}, "done": True}) + "\n")
        client_class = httpx.Client
        with patch("app.inference.httpx.Client", side_effect=lambda **kwargs: client_class(transport=httpx.MockTransport(handler), **kwargs)):
            source = Source("notepad", "test", "notes.txt", "txt", 1)
            self.assertEqual(inference.infer("Confirm the support rota.", source, lambda: None), [])
        self.assertEqual(seen[0].extensions["timeout"]["read"], inference.OLLAMA_READ_TIMEOUT)
        self.assertEqual(json.loads(seen[0].content)["keep_alive"], "15m")

    def test_timeout_stops_scan_with_actionable_filename_error(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            path = root / "handover.txt"
            path.write_text("Confirm the support rota.")
            source = Source("notepad", str(path), path.name, "txt", path.stat().st_mtime, path=path)
            service = ScanService(root / "history.sqlite3")
            self.addCleanup(service.close)
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
            with patch("app.scans.discover", return_value=[source]), patch("app.scans.infer", side_effect=httpx.ReadTimeout("timed out")):
                service.run(job)
            self.assertEqual(job.status, "failed")
            self.assertIn("handover.txt", job.error)
            self.assertIn("model may still be loading", job.error)
            self.assertEqual(job.processed, 0)

    def test_empty_and_whitespace_files_skip_inference(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            sources = []
            for name, body in [("empty.txt", ""), ("whitespace.txt", " \n\t")]:
                path = root / name
                path.write_text(body)
                sources.append(Source("notepad", str(path), name, "txt", path.stat().st_mtime, path=path))
            service = ScanService(root / "history.sqlite3")
            self.addCleanup(service.close)
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
            with patch("app.scans.discover", return_value=sources), patch("app.scans.infer") as infer:
                service.run(job)
            self.assertEqual(job.status, "completed", job.error)
            self.assertEqual(job.processed, 0)
            self.assertEqual([item["status"] for item in job.files], ["skipped", "skipped"])
            infer.assert_not_called()

    def test_informal_calendar_title_and_creation_reference_are_accepted(self):
        payloads = []
        text = "Meet up with Manav again at midday tomorrow"
        def handler(request):
            payloads.append(json.loads(request.content))
            event = {"type": "calendar_event", "evidence": text, "title": "Meeting with Manav", "start": None, "end": None, "timeZone": "Europe/London", "description": "Meet Manav.", "location": None, "participants": ["Manav", "Invented Person"]}
            return httpx.Response(200, text=json.dumps({"message": {"content": json.dumps({"findings": [event]})}, "done": True}) + "\n")
        client_class = httpx.Client
        source = Source("notepad", "test", "Follow up meeting.txt", "txt", 1797912000, created=1795332738)
        with patch("app.inference.httpx.Client", side_effect=lambda **kwargs: client_class(transport=httpx.MockTransport(handler), **kwargs)):
            findings = inference.infer(text, source, lambda: None)
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["start"], "2026-11-23T12:00:00+00:00")
        self.assertEqual(findings[0]["participants"], ["Manav"])
        self.assertIn("Source creation date:", payloads[0]["messages"][0]["content"])
        self.assertNotIn("suggestedTags", payloads[0]["format"]["$defs"]["OrganisedNote"]["properties"])
