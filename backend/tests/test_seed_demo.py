from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from seed_demo import seed_demo, fingerprint


class DemoSeedTests(unittest.TestCase):
    def test_story_has_current_meeting_old_request_and_processed_finding(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            now = datetime(2026, 11, 22, 10, tzinfo=timezone.utc)
            result = seed_demo(root / "inbox", root / "library", root / "seed.json", now)
            self.assertTrue(result["created"])
            self.assertEqual(len(result["files"]), 8)
            self.assertEqual(len(result["scanDirectories"]), 6)
            self.assertEqual(len(result["filterExamples"]), 3)
            long_file = next(Path(item["path"]) for item in result["filterExamples"] if "three pages" in item["reason"])
            self.assertGreater(len(long_file.read_text().split()), 1500)
            self.assertEqual(result["meetingAt"], "2026-11-23T12:00:00+00:00")
            records = json.loads((Path(result["libraryDirectory"]) / ".retention.json").read_text())
            finding = next(value for value in records.values() if value.get("type"))
            original = Path(result["files"][1]["path"])
            self.assertEqual(finding["sourceDigests"], [fingerprint(original)])
            self.assertEqual(finding["createdAt"], (now - timedelta(days=14)).timestamp())
            self.assertEqual(finding["savedAt"], (now - timedelta(days=7)).timestamp())

    def test_distributed_sources_and_archived_context_work_with_collation(self):
        from app.collation import CollationService
        from app.library import register_files
        with TemporaryDirectory() as directory:
            root = Path(directory)
            result = seed_demo(root / "Desktop/demo", root / "library", root / "seed.json",
                work_directory=root / "Documents/Work/demo", personal_directory=root / "Downloads/demo")
            self.assertEqual([Path(value) for value in result["scanDirectories"][:3]], [root / "Desktop/demo", root / "Documents/Work/demo", root / "Downloads/demo"])
            meeting = Path(result["files"][0]["path"])
            folder = Path(result["libraryDirectory"]) / "findingset-current"
            original = folder / "Originals/Meeting.txt"
            original.parent.mkdir(parents=True)
            original.write_bytes(meeting.read_bytes())
            finding = folder / "1-Meeting.txt"
            finding.write_text("Meeting with Manav\n\nMeet Manav tomorrow at midday.")
            with patch.dict("os.environ", {"MOLLUSC_LIBRARY_ROOT": result["libraryDirectory"]}):
                register_files([original, finding], {}, {str(finding): {"type": "organised_note", "sourceDigests": [fingerprint(original)]}})
                service = CollationService(root / "history.sqlite3")
                try:
                    sources = service.retrieve("What is my meeting with Manav tomorrow about?")["sources"]
                    self.assertEqual(len(sources), 2)
                    self.assertEqual({source["kind"] for source in sources}, {"context"})
                    self.assertTrue(any("pay rise" in source["excerpt"] for source in sources))
                finally:
                    service.close()

    def test_restarting_does_not_recreate_moved_note_or_overwrite_edits(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            result = seed_demo(root / "inbox", root / "library", root / "seed.json")
            Path(result["files"][0]["path"]).unlink()
            finding = Path(result["files"][2]["path"])
            finding.write_text("User edited this finding")
            second = seed_demo(root / "inbox", root / "library", root / "seed.json")
            self.assertFalse(second["created"])
            self.assertFalse(Path(result["files"][0]["path"]).exists())
            self.assertEqual(finding.read_text(), "User edited this finding")

    def test_deleted_library_recovers_even_when_seed_receipt_survives(self):
        import shutil
        with TemporaryDirectory() as directory:
            root = Path(directory)
            first = seed_demo(root / "inbox", root / "library", root / "seed.json")
            Path(first["files"][0]["path"]).unlink()
            shutil.rmtree(Path(first["libraryDirectory"]))
            second = seed_demo(root / "inbox", root / "library", root / "seed.json")
            self.assertTrue(second["created"])
            self.assertTrue(second["recovered"])
            self.assertNotEqual(first["runId"], second["runId"])
            self.assertTrue(all(Path(item["path"]).is_file() for item in second["files"]))

    def test_explicit_reset_gets_fresh_state_and_preserves_old_library_and_edits(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            first = seed_demo(root / "inbox", root / "library", root / "seed.json")
            meeting = Path(first["files"][0]["path"])
            meeting.write_text("My edited meeting note")
            second = seed_demo(root / "inbox", root / "library", root / "seed.json", reset=True)
            self.assertNotEqual(first["runId"], second["runId"])
            self.assertTrue(Path(first["files"][2]["path"]).exists())
            self.assertEqual(meeting.read_text(), "Meet Manav tomorrow at midday.\n")
            self.assertEqual(next((root / "demo-backups").rglob("Meeting with Manav.txt")).read_text(), "My edited meeting note")


    def test_upgrading_adds_examples_without_resetting_processed_source_notes(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            first = seed_demo(root / "inbox", root / "library", root / "seed.json")
            Path(first["files"][0]["path"]).unlink()
            for item in first["files"][5:]:
                Path(item["path"]).unlink()
            legacy = {**first, "version": 2, "files": first["files"][:5], "scanDirectories": first["scanDirectories"][:3]}
            (root / "seed.json").write_text(json.dumps(legacy))
            upgraded = seed_demo(root / "inbox", root / "library", root / "seed.json")
            self.assertEqual(upgraded["runId"], first["runId"])
            self.assertEqual(len(upgraded["files"]), 8)
            self.assertFalse(Path(first["files"][0]["path"]).exists())

    def test_filtering_examples_do_not_reach_full_finding_analysis(self):
        from app.filesearch import Source
        from app.scans import Job, ScanService, ScanSettings
        with TemporaryDirectory() as directory:
            root = Path(directory)
            result = seed_demo(root / "inbox", root / "library", root / "seed.json")
            sources = [Source("notepad", item["path"], Path(item["path"]).name, "txt", Path(item["path"]).stat().st_mtime, path=Path(item["path"])) for item in result["filterExamples"]]
            service = ScanService(root / "history.sqlite3")
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
            def classify(documents, _):
                return {doc["fileId"]: "discard" if doc["title"] == "Screen preferences.txt" else "keep" for doc in documents}
            try:
                with patch("app.scans.discover", return_value=sources), patch("app.screening.classify", side_effect=classify), patch("app.scans.infer") as infer:
                    service.run(job)
                self.assertEqual(job.status, "completed", job.error)
                infer.assert_not_called()
                indexed = {item["filename"]: item for item in job.files}
                self.assertEqual(indexed["Screen preferences.txt"]["status"], "filtered")
                self.assertEqual(indexed["Garden journal.txt"]["skipReason"], "Longer than approximately three pages")
                self.assertEqual(indexed["Untitled note.txt"]["skipReason"], "Empty file")
            finally:
                service.close()


if __name__ == "__main__": unittest.main()
