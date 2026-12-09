import json
from contextlib import closing
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.filesearch import Source
from app.relationships import Relationship, detect_relationships, related_groups, validate_links
from app.scans import Job, ScanService, ScanSettings


def note(identifier, file_id, body="Harbor rollout depends on the support rota."):
    return {"findingId": identifier, "fileId": file_id, "filename": file_id + ".txt", "type": "organised_note",
            "body": body, "suggestedTitles": ["Harbor", "Support", "Rollout"], "suggestedTags": ["harbor"]}


def link(left="a", right="b"):
    return Relationship(leftId=left, rightId=right, reason="The rollout requires the support rota described in both notes.",
                        leftEvidence="Harbor rollout depends", rightEvidence="Harbor rollout depends")


class RelationshipTests(unittest.TestCase):
    def setUp(self):
        context = patch("app.library.matching_context", return_value=[])
        context.start()
        self.addCleanup(context.stop)
        screening = patch("app.screening.classify", return_value={})
        screening.start()
        self.addCleanup(screening.stop)

    def test_rejects_invented_evidence_ids_and_self_links(self):
        indexed = {item["findingId"]: item for item in [note("a", "one"), note("b", "two"), note("c", "one")]}
        invented = link().model_copy(update={"rightEvidence": "This passage was invented."})
        self.assertEqual(validate_links([invented, link("a", "unknown"), link("a", "a")], indexed), [])
        self.assertEqual(len(validate_links([link(), link()], indexed)), 1)

    def test_model_decisions_survive_reopening_database(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "relationships.sqlite3"
            notes = [note("a", "one"), note("b", "two")]
            with closing(sqlite3.connect(path)) as connection, connection, patch("app.relationships.ask_relationships", return_value=[link()]) as ask:
                self.assertEqual(len(detect_relationships(notes, connection, lambda: None)), 1)
                self.assertEqual(ask.call_count, 2)
            with closing(sqlite3.connect(path)) as connection, patch("app.relationships.ask_relationships") as ask:
                self.assertEqual(len(detect_relationships(notes, connection, lambda: None)), 1)
                ask.assert_not_called()

    def test_unrelated_notes_remain_uncombined_and_empty_decision_is_cached(self):
        with closing(sqlite3.connect(":memory:")) as connection, patch("app.relationships.ask_relationships", return_value=[]) as ask:
            notes = [note("a", "one"), note("b", "two")]
            self.assertEqual(detect_relationships(notes, connection, lambda: None), [])
            self.assertEqual(detect_relationships(notes, connection, lambda: None), [])
            ask.assert_called_once()

    def test_speculative_proposal_requires_independent_model_confirmation(self):
        with closing(sqlite3.connect(":memory:")) as connection, patch("app.relationships.ask_relationships", side_effect=[[link()], []]) as ask:
            notes = [note("a", "one"), note("b", "two")]
            self.assertEqual(detect_relationships(notes, connection, lambda: None), [])
            self.assertEqual(ask.call_count, 2)

    def test_all_text_segments_participate_in_comparison(self):
        seen = []
        with closing(sqlite3.connect(":memory:")) as connection, patch("app.relationships.ask_relationships", side_effect=lambda candidates, _: seen.append(candidates) or []):
            notes = [note("a", "one", "x" * 12000 + "Later project dependency."), note("b", "two")]
            detect_relationships(notes, connection, lambda: None)
        self.assertTrue(any(any("Later project dependency." in item["text"] for item in batch)
                            and any(item["fileId"] == "two" for item in batch) for batch in seen))

    def test_linked_components_have_no_duplicate_members(self):
        self.assertEqual(related_groups([link().model_dump(), link("b", "c").model_dump()]), [["a", "b", "c"]])

    def test_scan_automatically_groups_and_persists_related_notes(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            sources = []
            for name in ["one", "two"]:
                path = root / (name + ".txt")
                path.write_text("Harbor rollout depends on the support rota.")
                sources.append(Source("notepad", str(path), path.name, "txt", path.stat().st_mtime, path=path))
            service = ScanService(root / "history.sqlite3")
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"], folder=str(root / "exports")))
            service.jobs[job.scan_id] = job
            def decide(candidates, checkpoint, instructions=None):
                if isinstance(candidates, dict):
                    return [Relationship(**candidates["proposal"])]
                return [link(candidates[0]["findingId"], candidates[1]["findingId"])]
            extracted = note("ignored", "ignored")
            for key in ["findingId", "fileId", "filename"]:
                extracted.pop(key)
            with patch("app.scans.discover", return_value=sources), patch("app.scans.infer", return_value=extracted and [extracted]), patch("app.relationships.ask_relationships", side_effect=decide), patch("app.scans.synthesize_related", return_value=dict(extracted)):
                service.run(job)
            self.assertEqual(job.status, "completed", job.error)
            self.assertEqual(len(job.relationships), 1)
            grouped = [item for item in job.findings if item.get("relationshipDetected")]
            self.assertEqual(len(grouped), 1)
            self.assertEqual(len(grouped[0]["sources"]), 2)
            self.assertEqual(len(grouped[0]["memberFindingIds"]), 2)
            service.close()
            restarted = ScanService(root / "history.sqlite3")
            try:
                saved = restarted.saved_related_notes()
                self.assertEqual(len(saved), 1)
                self.assertEqual(len(saved[0]["members"]), 2)
                self.assertEqual(saved[0]["relationships"], job.relationships)
                self.assertIn("Harbor rollout depends", json.dumps(saved))
            finally:
                restarted.close()

    def test_review_deadline_keeps_individual_findings_available(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            sources = []
            for name in ("one", "two"):
                path = root / (name + ".txt")
                path.write_text("Harbor rollout depends on the support rota.")
                sources.append(Source("notepad", str(path), path.name, "txt", path.stat().st_mtime, path=path))
            service = ScanService(root / "history.sqlite3")
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
            service.jobs[job.scan_id] = job
            extracted = {"type": "organised_note", "body": "Harbor rollout depends on the support rota.", "suggestedTitles": ["Harbor"], "suggestedTags": []}
            try:
                with patch("app.scans.discover", return_value=sources), patch("app.scans.infer", return_value=[extracted]), patch("app.scans.REVIEW_BUDGET_SECONDS", 0), patch("app.relationships.ask_relationships") as model:
                    service.run(job)
                model.assert_not_called()
                self.assertEqual(job.status, "completed", job.error)
                self.assertEqual(len(service.results(job.scan_id)["findings"]), 2)
                self.assertTrue(any("time limit" in message for message in job.warnings))
            finally:
                service.close()
