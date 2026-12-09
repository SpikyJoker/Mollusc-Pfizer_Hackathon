import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import time
import unittest
from unittest.mock import patch

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi import HTTPException
from app.collation import CollationService
from app.collation_history import PENDING_SECONDS


class CollationHistoryTests(unittest.TestCase):
    def setUp(self):
        coverage = patch("app.collation.CollationService.redundant_candidates", return_value=set())
        coverage.start(); self.addCleanup(coverage.stop)
        relevance = patch("app.collation.CollationService.assess", return_value={"focus": "other", "relevant": True})
        relevance.start(); self.addCleanup(relevance.stop)
        self.temp = TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "library"; self.root.mkdir()
        self.path = Path(self.temp.name) / "state/history.sqlite3"
        environment = patch.dict(os.environ, {"MOLLUSC_LIBRARY_ROOT": str(self.root)})
        environment.start(); self.addCleanup(environment.stop)
        self.service = CollationService(self.path); self.addCleanup(self.service.close)
        self.event = self.root / "findingset-old/Meeting.txt"; self.event.parent.mkdir()
        self.event.write_text("Casey meeting\n\nMeet Casey to discuss the project.\n\nDate: 2026-11-23T12:00:00+00:00\n\nEnd: Unknown\n\nTime zone: Europe/London")
        self.context = self.event.parent / "Originals/Context.txt"; self.context.parent.mkdir()
        self.context.write_text("Casey requested a salary review at the previous catch-up.")

    def search(self): return self.service.retrieve("What is my meeting with Casey about?")

    def generate(self):
        result = self.search(); identifier = result["searchId"]
        docs = self.service.get(identifier).documents
        citations = [{"sourceId": key, "quote": doc["passage"].splitlines()[0]} for key, doc in docs.items()]
        output = {"answerable": True, "facts": [{"statement": "A meeting with Casey is scheduled.", "citations": citations[:1]}], "assumptions": [{"statement": "The earlier request could be relevant, but this is not confirmed.", "citations": citations}]}
        client = httpx.Client
        def handle(_): return httpx.Response(200, text=json.dumps({"message": {"content": json.dumps(output)}, "done": True}) + "\n")
        with patch("app.collation.httpx.Client", side_effect=lambda **kwargs: client(transport=httpx.MockTransport(handle), **kwargs)):
            self.service.answer(identifier, list(docs))
        return identifier

    def test_file_choices_and_undo_survive_restart(self):
        entry = self.search(); identifier = entry["searchId"]
        self.service.select_sources(identifier, [])
        self.service.close()
        other = CollationService(self.path); self.addCleanup(other.close)
        self.assertEqual(other.entry(identifier)["selectedIds"], [])
        self.assertTrue(other.entry(identifier)["canUndo"])
        self.assertEqual(len(other.undo(identifier)["selectedIds"]), 1)
        self.assertEqual(len(other.pending()), 1)

    def test_generated_finding_and_evidence_survive_restart(self):
        identifier = self.generate(); self.service.close()
        other = CollationService(self.path); self.addCleanup(other.close)
        entry = other.entry(identifier)
        self.assertEqual(entry["stage"], "review")
        self.assertEqual(entry["finding"]["type"], "organised_note")
        self.assertNotIn("start", entry["finding"])
        self.assertNotIn("unconfirmed", entry["finding"]["body"])
        self.assertIn("could be relevant", entry["finding"]["body"])
        self.assertTrue(other.source_text(identifier, entry["selectedIds"][0])["text"])

    def test_three_day_expiry_removes_only_pending_state(self):
        entry = self.search(); identifier = entry["searchId"]
        session = self.service.get(identifier); session.created -= PENDING_SECONDS + 1
        self.service.persist(identifier, session)
        self.assertEqual(self.service.pending(), [])
        with self.assertRaises(HTTPException): self.service.entry(identifier)
        self.assertTrue(self.event.exists()); self.assertTrue(self.context.exists())

    def test_processing_recovers_as_resubmittable_after_restart(self):
        entry = self.search(); identifier = entry["searchId"]
        session = self.service.get(identifier); session.stage = "processing"; self.service.persist(identifier, session)
        other = CollationService(self.path); self.addCleanup(other.close)
        self.assertEqual(other.entry(identifier)["stage"], "files")

    def test_accept_saves_once_and_removes_pending_entry_without_copying_sources(self):
        identifier = self.generate()
        first = self.service.decide(identifier, "confirmed")
        self.assertEqual(first, self.service.decide(identifier, "confirmed"))
        self.assertEqual(self.service.pending(), [])
        saved = Path(first["path"])
        self.assertTrue(saved.exists()); self.assertNotIn("unconfirmed", saved.read_text())
        self.assertEqual(len(list(self.root.rglob("*.txt"))), 3)
        self.assertTrue(self.event.exists()); self.assertTrue(self.context.exists())
        with self.assertRaises(HTTPException): self.service.decide(identifier, "rejected")
        # A later query sees the original evidence, not the newly saved abstraction too.
        sources = self.service.retrieve("Casey meeting request")["sources"]
        self.assertNotIn(saved.name, [source["filename"] for source in sources])

    def test_reject_removes_pending_without_saving_a_finding(self):
        identifier = self.generate()
        self.assertIsNone(self.service.decide(identifier, "rejected")["path"])
        self.assertEqual(self.service.pending(), [])
        self.assertEqual(len(list(self.root.rglob("*.txt"))), 2)

    def test_timing_question_uses_stored_date_without_prose_generation(self):
        entry = self.service.retrieve("When is the meeting with Casey?")
        with patch("app.collation.CollationService.assess", return_value={"focus": "timing", "relevant": True}), patch("app.collation.httpx.Client") as model:
            result = self.service.answer(entry["searchId"], entry["selectedIds"])
        model.assert_not_called()
        self.assertIn("23/11 at 12pm", result["finding"]["body"])
        self.assertNotIn("T12:00", result["finding"]["body"])
        self.assertEqual(result["finding"]["type"], "organised_note")
        self.assertEqual(result["finding"]["suggestedTitles"][0], "Meeting")
        self.assertIn("do not say what the meeting is about", result["finding"]["body"])

    def test_delete_pending_cancels_processing_and_cannot_be_resurrected(self):
        entry = self.search(); identifier = entry["searchId"]
        session = self.service.get(identifier); session.stage = "processing"
        self.service.persist(identifier, session)
        self.assertEqual(self.service.delete_pending(identifier), {"deleted": True})
        self.assertTrue(session.cancelled.is_set())
        self.service.persist(identifier, session)
        self.assertEqual(self.service.pending(), [])
        self.assertEqual(self.service.delete_pending(identifier), {"deleted": True})
        with self.assertRaises(HTTPException): self.service.entry(identifier)
        other = CollationService(self.path); self.addCleanup(other.close)
        self.assertEqual(other.pending(), [])
        self.assertTrue(self.event.exists()); self.assertTrue(self.context.exists())

    def test_compound_question_keeps_timing_and_tentative_purpose(self):
        entry = self.service.retrieve("When am I next meeting with Casey and what about?")
        docs = self.service.get(entry["searchId"]).documents
        citations = [{"sourceId": key, "quote": doc["passage"].splitlines()[0]} for key, doc in docs.items()]
        output = {"answerable": True, "title": "Next meeting with Casey", "facts": [], "assumptions": [{"statement": "It might concern the salary review because Casey requested it earlier.", "citations": citations}]}
        with patch.object(self.service, "assess", return_value={"focus": "purpose", "relevant": True, "hasPurpose": True}), patch.object(self.service, "model_response", return_value=json.dumps(output)):
            result = self.service.answer(entry["searchId"], entry["selectedIds"])
        self.assertIn("23/11 at 12pm", result["finding"]["body"])
        self.assertIn("might concern the salary review", result["finding"]["body"])
        self.assertEqual(result["finding"]["type"], "organised_note")

    def test_compound_question_retains_known_time_when_agenda_is_unknown(self):
        entry = self.service.retrieve("When is my meeting with Casey and what is it about?")
        ids = [key for key, doc in self.service.get(entry["searchId"]).documents.items() if doc["kind"] == "finding"]
        output = {"answerable": False, "facts": [], "assumptions": []}
        with patch.object(self.service, "assess", return_value={"focus": "mixed", "relevant": False, "hasPurpose": False}), patch.object(self.service, "model_response", return_value=json.dumps(output)):
            result = self.service.answer(entry["searchId"], ids)
        self.assertIn("23/11 at 12pm", result["finding"]["body"])
        self.assertIn("do not say what the meeting is about", result["finding"]["body"])

    def test_calendar_request_still_creates_a_note_and_leaves_source_unchanged(self):
        entry = self.service.retrieve("Create a calendar item for my next meeting with Casey")
        session = self.service.get(entry["searchId"])
        key = next(iter(session.documents))
        before = self.event.read_text()
        finding, _ = self.service.make_finding(entry["searchId"], session, {
            "title": "Next meeting with Casey", "facts": [{"statement": "You are meeting Casey on 23/11 at 12pm.",
            "citations": [{"sourceId": key, "quote": session.documents[key]["passage"].splitlines()[0]}]}],
            "assumptions": [], "missingAgenda": True})
        self.assertEqual(finding["type"], "organised_note")
        self.assertEqual(finding["suggestedTitles"][0], "Next meeting with Casey")
        self.assertNotIn("start", finding)
        self.assertIn("do not say what the meeting is about", finding["body"])
        self.assertEqual(self.event.read_text(), before)


if __name__ == "__main__": unittest.main()
