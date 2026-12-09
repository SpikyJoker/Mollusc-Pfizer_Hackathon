import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.filesearch import capabilities, document_roots, host_path  # noqa: E402


class ContainerFilesTest(unittest.TestCase):
    def setUp(self):
        self.temporary = TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.home = self.root / "host"
        (self.home / "Documents").mkdir(parents=True)
        (self.home / "OneDrive" / "Documents").mkdir(parents=True)
        self.exports = self.root / "exports"
        self.exports.mkdir()
        environment = patch.dict(os.environ, {
            "MOLLUSC_HOST_HOME": str(self.home),
            "MOLLUSC_EXPORT_ROOT": str(self.exports),
            "MOLLUSC_DOCUMENT_ROOTS": "",
        })
        environment.start()
        self.addCleanup(environment.stop)
        platform = patch("app.filesearch.sys.platform", "linux")
        platform.start()
        self.addCleanup(platform.stop)

    def test_mounted_profile_is_a_root_including_arbitrary_subfolders(self):
        roots = document_roots()
        self.assertIn(self.home, roots)

    def test_redirected_desktop_remains_inside_the_profile_root(self):
        redirected = self.home / "OneDrive" / "Desktop"
        redirected.mkdir()
        self.assertTrue(any(redirected.is_relative_to(root) for root in document_roots()))
        self.assertNotIn(self.home / "Desktop", document_roots())

    def test_container_offers_saved_document_and_text_connectors(self):
        apps = {entry["id"] for entry in capabilities()["apps"] if entry["available"]}
        self.assertEqual(apps, {"word", "notepad"})
        self.assertEqual(capabilities()["platform"], "other")

    def test_relative_export_folder_resolves_inside_writable_mount(self):
        self.assertEqual(host_path("Mollusc/Meetings"), (self.exports / "Mollusc" / "Meetings").resolve())

    def test_export_rejects_paths_outside_mount_and_windows_host_paths(self):
        for value in ("../outside", "C:/Users/Other/Documents", str(self.root / "outside")):
            with self.subTest(value=value), self.assertRaises(ValueError):
                host_path(value)


if __name__ == "__main__":
    unittest.main()
