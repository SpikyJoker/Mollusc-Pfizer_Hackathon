import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.library import register_files, finding_text
from app.saved_findings import list_findings, get_finding, delete_finding, identifier


class SavedFindingsTests(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        environment = patch.dict(os.environ, {"MOLLUSC_LIBRARY_ROOT": str(self.root)})
        environment.start(); self.addCleanup(environment.stop)
        self.note = self.file("findingset-20261122/RTB/1-Next steps.txt", "RTB next steps\n\nConfirm the owners for quarterly reporting.\n")
        self.archive = self.file("findingset-20261122/Originals/source.txt", "Personal original text")

    def file(self, relative, text):
        path = self.root / relative; path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8"); return path

    def test_lists_legacy_findings_and_project_folders_but_not_archived_sources(self):
        self.file("RTB/findingset-20261123/1-Actions.txt", "RTB actions\n\nReview milestones.")
        self.file("RTB/context.txt", "Archived project context outside findingsets")
        self.file("findingset-20261122/.private.txt", "Hidden metadata")
        items = list_findings()
        self.assertEqual({item["title"] for item in items}, {"RTB next steps", "RTB actions"})
        self.assertEqual({item["project"] for item in items}, {"RTB"})

    def test_view_is_independent_of_scan_state_and_uses_stable_relative_id(self):
        item = list_findings()[0]
        self.assertEqual(item["id"], identifier(self.note.relative_to(self.root)))
        detail = get_finding(item["id"])
        self.assertEqual(detail["finding"]["body"], "Confirm the owners for quarterly reporting.")
        self.assertEqual(detail["finding"]["type"], "organised_note")
        self.assertEqual(list_findings()[0]["id"], item["id"])

    def test_calendar_saved_text_restores_timing_and_source_creation_for_export(self):
        event = {"type": "calendar_event", "title": "RTB review", "description": "Discuss the quarterly report.", "start": None, "end": None, "timeZone": "Europe/London", "location": "Cedar room", "participants": ["Alex"]}
        path = self.file("findingset-20261122/2-RTB review.txt", finding_text(event))
        register_files([path], {str(path): "2026-11-22T10:30:00+00:00"}, {str(path): {"type": "calendar_event", "project": "RTB"}})
        detail = get_finding(identifier(path.relative_to(self.root)))
        self.assertEqual(detail["finding"]["type"], "calendar_event")
        self.assertEqual(detail["finding"]["description"], event["description"])
        self.assertEqual(detail["finding"]["location"], event["location"])
        self.assertEqual(detail["finding"]["participants"], ["Alex"])
        self.assertEqual(detail["sourceCreatedAt"], "2026-11-22T10:30:00+00:00")
        self.assertIsNone(detail["finding"]["start"])

    def test_delete_recycles_only_the_selected_finding_and_keeps_archives(self):
        item = list_findings()[0]
        with patch("send2trash.send2trash", side_effect=lambda path: Path(path).rename(self.root / "test-trash.txt")) as recycle:
            self.assertEqual(delete_finding(item["id"], item["digest"]), {"deleted": True})
            recycle.assert_called_once_with(str(self.note.resolve()))
        self.assertEqual(list_findings(), [])
        self.assertTrue(self.archive.exists())

    def test_modified_finding_cannot_be_deleted_with_stale_digest(self):
        item = list_findings()[0]
        self.note.write_text("Changed\n\nNew information.")
        with patch("send2trash.send2trash") as recycle:
            with self.assertRaises(HTTPException) as error: delete_finding(item["id"], item["digest"])
            self.assertEqual(error.exception.status_code, 409)
            recycle.assert_not_called()

    def test_collated_notes_have_their_own_browse_type_and_can_be_deleted(self):
        path = self.file("findingset-collated/1-Next meeting.txt", "Next meeting\n\nMeeting tomorrow at midday.")
        register_files([path], {}, {str(path): {"type": "organised_note", "collated": True}})
        item = next(item for item in list_findings() if item["type"] == "collated_finding")
        self.assertEqual(get_finding(item["id"])["finding"]["type"], "organised_note")
        with patch("send2trash.send2trash", side_effect=lambda value: Path(value).rename(self.root / "test-trash.txt")):
            self.assertEqual(delete_finding(item["id"], item["digest"]), {"deleted": True})
        self.assertFalse(any(item["type"] == "collated_finding" for item in list_findings()))
        self.assertTrue(self.note.exists())
        self.assertTrue(self.archive.exists())

    def test_ids_cannot_target_archives_or_paths_outside_library(self):
        for value in ["../outside.txt", identifier(self.archive.relative_to(self.root)), "a" * 64]:
            with self.assertRaises(HTTPException): get_finding(value)

    def test_missing_deleted_and_oversized_findings_have_readable_errors(self):
        item = list_findings()[0]; self.note.unlink()
        with self.assertRaises(HTTPException) as error: get_finding(item["id"])
        self.assertEqual(error.exception.status_code, 404)
        self.note.write_text("x" * (2 * 1024 * 1024 + 1))
        with self.assertRaises(HTTPException) as error: get_finding(item["id"])
        self.assertEqual(error.exception.status_code, 413)

    def test_native_helper_rejects_remote_origin_before_deleting(self):
        from app.host_file_manager import app
        item = list_findings()[0]
        with patch("app.saved_findings.delete_finding") as remove:
            client = TestClient(app)
            response = client.post(f"/library/findings/{item['id']}/delete", json={"digest": item["digest"]}, headers={"Origin": "https://example.com"})
            self.assertEqual(response.status_code, 403)
            remove.assert_not_called()


if __name__ == "__main__": unittest.main()
