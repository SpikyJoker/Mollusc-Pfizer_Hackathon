import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from types import SimpleNamespace
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.file_manager import host_file, reveal, creation_metadata
from app.host_file_manager import app


class FileManagerTests(unittest.TestCase):
    def test_creation_metadata_uses_birth_time_not_modified_time(self):
        stat = SimpleNamespace(st_birthtime=1609459200, st_ctime=1640995200, st_mtime=1704067200)
        with patch("app.file_manager.Path.stat", return_value=stat):
            self.assertEqual(creation_metadata("file.txt"), {"createdAt": "2021-01-01T00:00:00+00:00"})

    def test_linux_change_time_is_not_misreported_as_creation(self):
        with patch("app.file_manager.Path.stat", return_value=SimpleNamespace(st_ctime=1640995200, st_mtime=1704067200)), patch("app.file_manager.sys.platform", "linux"):
            self.assertEqual(creation_metadata("file.txt"), {"createdAt": None})
    def test_windows_reveals_exact_file_without_shell(self):
        with TemporaryDirectory() as directory:
            target = Path(directory) / "a file & name.txt"
            target.write_text("hello")
            with patch("app.file_manager.sys.platform", "win32"), patch("app.file_manager.subprocess.Popen") as launch:
                self.assertEqual(reveal(target), {"opened": True})
                launch.assert_called_once_with(["explorer.exe", f"/select,{target.resolve()}"])

    def test_finder_and_missing_file(self):
        with TemporaryDirectory() as directory:
            target = Path(directory) / "note.md"
            target.write_text("hello")
            with patch("app.file_manager.sys.platform", "darwin"), patch("app.file_manager.subprocess.Popen") as launch:
                reveal(target)
                launch.assert_called_once_with(["open", "-R", str(target.resolve())])
            target.unlink()
            with self.assertRaises(HTTPException) as error:
                reveal(target)
            self.assertEqual(error.exception.status_code, 404)

    def test_home_mount_mapping_rejects_traversal(self):
        with TemporaryDirectory() as directory, patch.dict(os.environ, {"MOLLUSC_HOST_HOME": directory}):
            self.assertEqual(host_file("/host/Documents/test.txt"), Path(directory).resolve() / "Documents/test.txt")
            with self.assertRaises(HTTPException):
                host_file("/host/../outside.txt")

    def test_helper_accepts_only_local_ui_and_scanned_ids(self):
        client = TestClient(app)
        url = f"/scans/{uuid4()}/files/{uuid4()}/reveal"
        with patch("app.host_file_manager.httpx.get") as get, patch("app.host_file_manager.reveal") as open_file:
            self.assertEqual(client.post(url, headers={"Origin": "https://example.com"}).status_code, 403)
            get.assert_not_called()
            self.assertEqual(client.post("/scans/bad/files/id/reveal", headers={"Origin": "http://localhost:3000"}).status_code, 422)
            get.return_value.status_code = 200
            get.return_value.json.return_value = {"path": "/host/Documents/test.txt"}
            open_file.return_value = {"opened": True}
            self.assertEqual(client.post(url, headers={"Origin": "http://localhost:3000"}).json(), {"opened": True})
            open_file.assert_called_once_with(host_file("/host/Documents/test.txt"))

    def test_sample_mount_maps_to_repo_dataset(self):
        root = Path(__file__).resolve().parents[2] / "sample-data/files"
        self.assertEqual(host_file("/sample-data/Harbor/Current/Support handover.txt"), root / "Harbor/Current/Support handover.txt")
        with self.assertRaises(HTTPException):
            host_file("/sample-data/../manifest.json")


if __name__ == "__main__":
    unittest.main()
