import os
from contextlib import closing
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import time
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi import HTTPException
from app.library import (CompletionChoices, FileChoice, digest, execute_cleanup,
                         expire_library, finish_completion, library_sources,
                         prepare_completion, register_files, matching_context)
from app.filesearch import support_document, discover_files
from app.scans import Job, ScanService, ScanSettings


class LibraryTests(unittest.TestCase):
    def setUp(self):
        screening = patch("app.screening.classify", return_value={})
        screening.start()
        self.addCleanup(screening.stop)
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.library = self.root / "Documents/Mollusc"
        self.environment = patch.dict(os.environ, {"MOLLUSC_LIBRARY_ROOT": str(self.library)})
        self.environment.start()
        self.addCleanup(self.environment.stop)
        self.service = ScanService(self.root / "state/history.sqlite3")
        self.addCleanup(self.service.close)
        self.source = self.root / "Work/meeting.txt"
        self.source.parent.mkdir()
        self.source.write_text("RTB project: meet Alex at midday tomorrow.")
        self.job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
        self.job.status = "completed"
        self.job.files = [{"fileId": "one", "filename": self.source.name, "folder": str(self.source.parent), "status": "processed"}]
        self.job.file_paths = {"one": str(self.source)}
        self.job.file_digests = {"one": digest(self.source)}
        self.job.file_texts = {"one": self.source.read_text()}
        self.job.findings = [{"findingId": "finding", "type": "organised_note", "suggestedTitles": ["RTB next steps"], "body": "Meet Alex at midday tomorrow.", "project": "RTB"}]
        self.job.decisions = {"finding": "confirmed"}
        self.service.jobs[self.job.scan_id] = self.job

    def choices(self, **kwargs):
        return CompletionChoices(files=[FileChoice(fileId="one", **kwargs)])

    def prepare(self, **kwargs):
        return prepare_completion(self.service, self.job.scan_id, self.choices(**kwargs))

    def finish(self, plan, removed=()):
        return finish_completion(self.service, self.job.scan_id, plan["token"], list(removed))

    def test_finish_preserves_original_and_plain_text_confirmed_finding_in_dated_project_folder(self):
        plan = self.prepare(deleteOriginal=False)
        folder = Path(plan["folder"])
        self.assertTrue(folder.name.startswith("findingset-"))
        self.assertEqual(folder.parent, self.library)
        notes = list((folder / "RTB").glob("*.txt"))
        self.assertEqual(len(notes), 1)
        self.assertNotIn(str(self.source), notes[0].read_text())
        self.assertEqual(digest(plan["actions"][0]["savedPath"]), digest(self.source))
        self.finish(plan)
        self.assertTrue(self.source.exists())
        self.assertEqual(self.job.file_texts, {})

    def test_rejected_findings_are_not_exported(self):
        self.job.decisions["finding"] = "rejected"
        plan = self.prepare(deleteOriginal=False, saveOriginal=False)
        self.assertEqual(list(Path(plan["folder"]).rglob("*.txt")), [])

    def test_saved_finding_records_source_hashes_for_collation(self):
        import json
        self.job.findings[0]["fileId"] = "one"
        self.prepare(deleteOriginal=False)
        records = json.loads((self.library / ".retention.json").read_text())
        finding = next(value for key, value in records.items() if "/Originals/" not in key)
        self.assertEqual(finding["sourceDigests"], [digest(self.source)])

    def test_finish_skipped_files_records_hashes_without_archiving_or_deleting(self):
        self.job.findings = []
        self.job.files[0]["status"] = "skipped"
        plan = self.prepare(deleteOriginal=False, saveOriginal=False)
        self.finish(plan)
        with closing(self.service.history()) as connection:
            self.assertEqual(connection.execute("SELECT digest FROM processed").fetchone()[0], digest(self.source))
        self.assertTrue(self.source.exists())
        self.assertEqual(list(self.library.glob("findingset-*")), [])

    def test_seen_files_are_not_found_filtered_or_offered_for_file_choices(self):
        self.job.findings = []
        self.job.files[0]["status"] = "seen"
        snapshot = self.service.snapshot(self.job.scan_id)
        self.assertEqual(snapshot["foundCount"], 0)
        self.assertEqual(snapshot["filteredCount"], 0)
        self.assertEqual(snapshot["ignoredCount"], 1)
        self.assertEqual(snapshot["files"], [])
        plan = prepare_completion(self.service, self.job.scan_id, CompletionChoices(files=[]))
        self.assertEqual(plan["actions"], [])
        self.finish(plan)
        self.assertTrue(self.source.exists())

    def test_hash_history_written_only_when_completion_commits_and_survives_service_restart(self):
        plan = self.prepare(deleteOriginal=False)
        with closing(self.service.history()) as connection:
            self.assertEqual(connection.execute("SELECT count(*) FROM processed").fetchone()[0], 0)
        self.finish(plan)
        other = ScanService(self.service.history_path)
        self.addCleanup(other.close)
        with closing(other.history()) as connection:
            self.assertEqual(connection.execute("SELECT digest FROM processed").fetchone()[0], digest(self.source))

    def test_allow_again_and_folder_blacklist_persist(self):
        with closing(self.service.history()) as connection, connection:
            connection.execute("INSERT INTO processed VALUES (?)", (digest(self.source),))
        plan = self.prepare(deleteOriginal=False, allowAgain=True, blacklistFolder=True)
        self.finish(plan)
        with closing(self.service.history()) as connection:
            self.assertEqual(connection.execute("SELECT count(*) FROM processed").fetchone()[0], 0)
            self.assertEqual(connection.execute("SELECT path FROM excluded_directories").fetchone()[0], str(self.source.parent))

    def test_pending_unknown_duplicate_and_missing_file_choices_are_rejected(self):
        self.job.decisions.clear()
        with self.assertRaises(HTTPException): self.prepare()
        self.job.decisions["finding"] = "confirmed"
        for files in [[], [FileChoice(fileId="unknown")], [FileChoice(fileId="one"), FileChoice(fileId="one")]]:
            with self.assertRaises(HTTPException):
                prepare_completion(self.service, self.job.scan_id, CompletionChoices(files=files))

    def test_changed_file_is_kept_before_any_export_or_removal(self):
        self.source.write_text("New content after the scan")
        with self.assertRaises(HTTPException): self.prepare()
        self.assertTrue(self.source.exists())
        self.assertFalse(self.library.exists())

    def test_recycle_happens_only_after_preserved_copy_is_verified_and_commit_is_idempotent(self):
        plan = self.prepare()
        trash = self.root / "test-trash.txt"
        with patch("send2trash.send2trash", side_effect=lambda value: Path(value).rename(trash)) as recycle:
            removed = execute_cleanup(plan)
            self.assertEqual(recycle.call_count, 1)
            self.assertEqual(execute_cleanup(plan), removed)
            self.assertEqual(recycle.call_count, 1)
        self.finish(plan, removed)
        self.finish(plan, removed)
        self.assertEqual(trash.read_text(), "RTB project: meet Alex at midday tomorrow.")

    def test_tampered_preserved_copy_blocks_removal(self):
        plan = self.prepare()
        Path(plan["actions"][0]["savedPath"]).write_text("changed")
        with patch("send2trash.send2trash") as recycle:
            with self.assertRaises(HTTPException): execute_cleanup(plan)
            recycle.assert_not_called()
        self.assertTrue(self.source.exists())

    def test_changed_source_after_prepare_can_be_kept_and_searched_again_on_retry(self):
        plan = self.prepare()
        self.source.write_text("Changed while choosing cleanup")
        with self.assertRaises(HTTPException): execute_cleanup(plan)
        plan2 = self.prepare(deleteOriginal=False, allowAgain=True)
        self.assertEqual(plan2["folder"], plan["folder"])
        self.finish(plan2)
        self.assertTrue(self.source.exists())

    def test_forged_receipt_cannot_commit_when_original_still_exists(self):
        plan = self.prepare()
        with self.assertRaises(HTTPException): self.finish(plan, ["one"])
        with self.assertRaises(HTTPException): finish_completion(self.service, self.job.scan_id, "bad", [])

    def test_skipped_files_cannot_be_removed(self):
        self.job.files[0]["status"] = "skipped"
        with self.assertRaises(HTTPException): self.prepare()
        self.prepare(deleteOriginal=False, saveOriginal=False)

    def test_retention_recycles_only_tracked_unchanged_files_older_than_30_days(self):
        self.library.mkdir(parents=True)
        old = self.library / "old.txt"; old.write_text("old")
        edited = self.library / "edited.txt"; edited.write_text("old before editing")
        untracked = self.library / "manual.txt"; untracked.write_text("user file")
        with patch("app.library.time.time", return_value=time.time() - 31 * 86400):
            register_files([old, edited])
        edited.write_text("user changed content")
        fresh = self.library / "fresh.txt"; fresh.write_text("new")
        register_files([fresh])
        with patch("send2trash.send2trash") as recycle:
            expire_library()
            recycle.assert_called_once_with(str(old.resolve()))

    def test_collation_scans_only_library_and_groups_project_under_rtb(self):
        self.prepare(deleteOriginal=False)
        sources = list(library_sources(lambda: None))
        self.assertEqual(len(sources), 2)
        self.assertTrue(all(source.path.is_relative_to(self.library) for source in sources))
        self.job.completion = None
        self.job.settings.mode = "collate"
        plan = self.prepare(deleteOriginal=False)
        self.assertTrue(list((self.library / "RTB" / Path(plan["folder"]).name).glob("*.txt")))

    def test_library_context_candidates_keep_text_but_do_not_enter_normal_discovery(self):
        self.prepare(deleteOriginal=False)
        context = matching_context(self.job.findings, lambda: None)
        self.assertGreater(len(context), 0)
        with patch("app.filesearch.document_roots", return_value=[self.library]), patch("app.filesearch.recent_files", return_value=[]):
            self.assertEqual(list(discover_files(["notepad"], ["txt"], lambda _: False, float("-inf"), lambda _: None, lambda: None)), [])

    def test_software_documentation_names_are_skipped_without_hiding_meeting_notes(self):
        for name in ["README.md", "_README.md", "LICENSE.txt", "CHANGELOG.md", "SKILL.md", "extension.js.LICENSE.txt", "testing-workflow.instructions.md", "reviewer.agent.md", "add-telemetry.prompt.md", "ThirdPartyNotices.txt"]:
            self.assertTrue(support_document(Path(name)), name)
        self.assertFalse(support_document(Path("Follow up meeting.txt")))

    def test_scan_hashes_are_not_committed_until_done_and_allow_again_works_for_skipped_files(self):
        from app.filesearch import Source
        source = Source("notepad", str(self.source), self.source.name, "txt", self.source.stat().st_mtime, path=self.source)
        def scan(skip_seen=True):
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"], skipSeen=skip_seen))
            self.service.jobs[job.scan_id] = job
            with patch("app.scans.discover", return_value=[source]), patch("app.scans.infer", return_value=[]), patch("app.scans.detect_relationships", return_value=[]):
                self.service.run(job)
            self.assertEqual(job.status, "completed", job.error)
            return job
        first = scan()
        second = scan()
        self.assertEqual((first.processed, second.processed), (1, 1))
        choice = FileChoice(fileId=first.files[0]["fileId"], deleteOriginal=False, saveOriginal=False)
        plan = prepare_completion(self.service, first.scan_id, CompletionChoices(files=[choice]))
        finish_completion(self.service, first.scan_id, plan["token"], [])
        third = scan()
        self.assertEqual(third.processed, 0)
        self.assertEqual(self.service.snapshot(third.scan_id)["files"], [])
        fourth = scan(False)
        choice = FileChoice(fileId=fourth.files[0]["fileId"], deleteOriginal=False, saveOriginal=False, allowAgain=True)
        plan = prepare_completion(self.service, fourth.scan_id, CompletionChoices(files=[choice]))
        finish_completion(self.service, fourth.scan_id, plan["token"], [])
        self.assertEqual(scan().processed, 1)

    def test_long_notes_are_skipped_before_inference(self):
        from app.filesearch import Source
        self.source.write_text("word " * 1501)
        source = Source("notepad", str(self.source), self.source.name, "txt", self.source.stat().st_mtime, path=self.source)
        job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
        with patch("app.scans.discover", return_value=[source]), patch("app.scans.infer") as infer, patch("app.scans.detect_relationships", return_value=[]):
            self.service.run(job)
        infer.assert_not_called()
        self.assertEqual(job.files[0]["skipReason"], "Longer than approximately three pages")


if __name__ == "__main__":
    unittest.main()
