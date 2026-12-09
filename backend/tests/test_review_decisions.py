from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory
import unittest
from fastapi import HTTPException

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.scans import Job, ScanService, ScanSettings


class ReviewDecisionTests(unittest.TestCase):
    def test_unconfirmed_note_cannot_be_saved(self):
        with TemporaryDirectory() as directory:
            service = ScanService(Path(directory) / "history.sqlite3")
            try:
                job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"], folder=directory))
                job.status = "completed"
                job.findings = [{"findingId": "note", "type": "organised_note", "body": "Original note."}]
                service.jobs[job.scan_id] = job
                for decision in ["pending", "rejected"]:
                    job.decisions["note"] = decision
                    with self.assertRaises(HTTPException) as error:
                        service.save(job.scan_id, "note", "Exported note")
                    self.assertEqual(error.exception.status_code, 409)
                self.assertFalse((Path(directory) / "Exported note.txt").exists())
                job.decisions["note"] = "confirmed"
                saved = Path(service.save(job.scan_id, "note", "Exported note")["path"])
                self.assertEqual(saved.suffix, ".txt")
                self.assertEqual(saved.read_text(), "Exported note\n\nOriginal note.\n")
            finally:
                service.close()
    def test_decisions_are_atomic_and_persisted(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "history.sqlite3"
            service = ScanService(path)
            try:
                job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
                job.status = "completed"
                job.findings = [{"findingId": "one"}, {"findingId": "two"}]
                service.jobs[job.scan_id] = job
                self.assertEqual(service.results(job.scan_id)["findings"][0]["decision"], "pending")
                service.review(job.scan_id, {"one": "confirmed", "two": "rejected"})
                self.assertEqual(service.results(job.scan_id)["findings"][0]["decision"], "confirmed")
                with self.assertRaises(HTTPException):
                    service.review(job.scan_id, {"one": "pending", "unknown": "confirmed"})
                self.assertEqual(job.decisions["one"], "confirmed")
                service.review(job.scan_id, {"one": "pending"})
                with sqlite3.connect(path) as connection:
                    self.assertEqual(connection.execute("SELECT decision FROM finding_decisions WHERE finding_id = 'one'").fetchone()[0], "pending")
                connection.close()
            finally:
                service.close()

    def test_related_finding_replaces_its_component_notes_in_review(self):
        service = ScanService(Path("unused.sqlite3"))
        try:
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
            job.findings = [{"findingId": "one"}, {"findingId": "two"}, {"findingId": "related", "relationshipDetected": True, "memberFindingIds": ["one", "two"]}]
            self.assertEqual([item["findingId"] for item in service.review_findings(job)], ["related"])
        finally:
            service.close()

    def test_original_text_endpoint_only_returns_registered_scan_files(self):
        from fastapi.testclient import TestClient
        from app.main import app
        with TemporaryDirectory() as directory:
            service = ScanService(Path(directory) / "history.sqlite3")
            self.addCleanup(service.close)
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
            job.file_texts["registered"] = "  Original text\nwith formatting.\n"
            service.jobs[job.scan_id] = job
            app.state.scans = service
            client = TestClient(app)
            response = client.get(f"/scans/{job.scan_id}/files/registered/text")
            self.assertEqual(response.json(), {"text": job.file_texts["registered"]})
            self.assertEqual(client.get(f"/scans/{job.scan_id}/files/unknown/text").status_code, 404)
