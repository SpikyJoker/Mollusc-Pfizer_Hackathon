import json
import os
import sys
import threading
import time
import unittest
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.filesearch import discover_files, document_roots, discover, path_exclusion
from app.history import HistoryEntry, parse_word_mru


class BroadDiscoveryTests(unittest.TestCase):
    def setUp(self):
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name).resolve()
        env = patch.dict(os.environ, {"MOLLUSC_DOCUMENT_ROOTS": str(self.root), "MOLLUSC_HISTORY_MANIFEST": "", "MOLLUSC_CREATION_METADATA": "", "MOLLUSC_DISCOVERY_WORKERS": "4"})
        env.start()
        self.addCleanup(env.stop)
        history = patch("app.filesearch.recent_files", return_value=[])
        self.history = history.start()
        self.addCleanup(history.stop)

    def file(self, relative, body="Confirm the next steps."):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(body)
        return path

    def scan(self, selected=("word", "notepad"), cutoff=0, excluded=lambda path: False, checkpoint=lambda: None):
        return list(discover_files(set(selected), {"txt", "md", "docx"}, excluded, cutoff, lambda message: None, checkpoint))

    def test_arbitrary_work_and_jobsearch_folders_and_root_files_are_scanned(self):
        for name in ["root.txt", "work/client/plan.txt", "jobsearch/applications/cv.docx", "OneDrive/Projects/actions.md"]:
            self.file(name)
        # A user's job applications directory is useful: only OS application locations are pruned.
        self.assertEqual({source.filename for source in self.scan()}, {"root.txt", "plan.txt", "cv.docx", "actions.md"})

    def test_media_games_apps_and_system_trees_are_pruned(self):
        for folder in ["Pictures", "Videos", "Games", "SteamLibrary", "Program Files", "AppData", "node_modules", "Windows"]:
            self.file(folder+"/should-not-read.txt")
        self.file("Work/keep.txt")
        self.assertEqual([source.filename for source in self.scan()], ["keep.txt"])

    def test_git_directory_excludes_entire_repository_but_keeps_sibling_notes(self):
        self.file("Work/code/.git/config")
        self.file("Work/code/planning.txt")
        self.file("Work/code/notes/meeting.txt")
        self.file("Work/personal/keep.txt")
        self.assertEqual([source.filename for source in self.scan()], ["keep.txt"])

    def test_git_file_excludes_worktrees_and_recent_history_cannot_bypass_it(self):
        self.file("Work/worktree/.git", "gitdir: ../repository/.git/worktrees/worktree")
        recent = self.file("Work/worktree/notes/meeting.txt")
        self.history.return_value = [HistoryEntry(recent, "word", "Word recent documents")]
        self.file("Work/keep.txt")
        self.assertEqual([source.filename for source in self.scan()], ["keep.txt"])

    def test_explicit_root_inside_repository_is_also_excluded(self):
        self.file("Code/.git/config")
        source = self.file("Code/notes/meeting.txt")
        with patch.dict(os.environ, {"MOLLUSC_DOCUMENT_ROOTS": str(source.parent)}):
            self.assertEqual(self.scan(), [])

    def test_explicit_root_itself_is_not_excluded_by_a_category_name(self):
        path = self.file("Pictures/explicit.txt")
        with patch.dict(os.environ, {"MOLLUSC_DOCUMENT_ROOTS": str(path.parent)}):
            self.assertEqual([source.filename for source in self.scan()], ["explicit.txt"])

    def test_multiple_drive_roots_and_overlapping_roots_have_no_duplicate_files(self):
        self.file("DriveA/work/a.txt")
        self.file("DriveB/jobsearch/b.txt")
        with patch.dict(os.environ, {"MOLLUSC_DOCUMENT_ROOTS": os.pathsep.join(map(str,[self.root/"DriveA",self.root/"DriveB",self.root/"DriveA/work"]))}):
            self.assertEqual({source.filename for source in self.scan()}, {"a.txt", "b.txt"})
            self.assertEqual(len(self.scan()), 2)

    def test_word_history_uses_actual_app_association_and_respects_selected_apps(self):
        recent = self.file("Work/letter.txt")
        self.file("Work/unrelated.txt")
        self.history.return_value = [HistoryEntry(recent, "word", "Word recent documents")]
        found = self.scan(selected=("word",))
        self.assertEqual([source.filename for source in found], ["letter.txt"])
        self.assertEqual(found[0].history_source, "Word recent documents")
        self.assertEqual(found[0].app_id, "word")

    def test_recently_opened_old_file_is_included_without_rewriting_modified_date(self):
        recent = self.file("old.txt")
        old = time.time()-365*86400
        os.utime(recent,(old,old))
        self.history.return_value = [HistoryEntry(recent, "word", "Word recent documents", time.time())]
        found = self.scan(selected=("word",), cutoff=time.time()-7*86400)
        self.assertEqual(len(found), 1)
        self.assertAlmostEqual(found[0].modified, old, delta=1)

    def test_history_cannot_escape_explicit_scan_roots_or_user_exclusions(self):
        allowed = self.file("Work/allowed.txt")
        excluded = self.file("Work/private.txt")
        outside = self.file("Other/outside.txt")
        self.history.return_value = [HistoryEntry(path,"word","Word recent documents") for path in [allowed,excluded,outside]]
        with patch.dict(os.environ,{"MOLLUSC_DOCUMENT_ROOTS":str(allowed.parent)}):
            found=self.scan(excluded=lambda path:path.name=="private.txt")
        self.assertEqual([source.filename for source in found],["allowed.txt"])

    def test_known_export_folder_is_excluded_to_avoid_rescanning_own_findings(self):
        self.file("Work/input.txt")
        self.file("exports/output.txt")
        manifest=self.root/"manifest.json"
        manifest.write_text(json.dumps({"excludedPaths":[str(self.root/"exports")]}))
        with patch.dict(os.environ,{"MOLLUSC_HISTORY_MANIFEST":str(manifest)}):
            self.assertEqual([source.filename for source in self.scan()],["input.txt"])

    def test_directory_reads_use_bounded_multiple_threads(self):
        for index in range(12):
            self.file(f"Work/project{index}/note.txt")
        original=os.scandir
        worker_ids=set()
        lock=threading.Lock()
        def tracked(path):
            with lock:
                worker_ids.add(threading.get_ident())
            time.sleep(.01)
            return original(path)
        with patch.dict(os.environ,{"MOLLUSC_DISCOVERY_WORKERS":"2"}), patch("app.filesearch.os.scandir",side_effect=tracked):
            self.assertEqual(len(self.scan()),12)
        self.assertEqual(len(worker_ids),2)

    def test_permission_error_skips_one_folder_without_losing_other_files(self):
        self.file("denied/x.txt")
        self.file("work/ok.txt")
        original=os.scandir
        def restricted(path):
            if Path(path).name=="denied":
                raise PermissionError("denied")
            return original(path)
        with patch("app.filesearch.os.scandir",side_effect=restricted):
            self.assertEqual([source.filename for source in self.scan()],["ok.txt"])

    def test_cancel_stops_workers(self):
        for index in range(20):
            self.file(f"work/{index}/note.txt")
        cancelled=threading.Event()
        class Cancelled(Exception):
            pass
        def checkpoint():
            if cancelled.is_set():
                raise Cancelled()
        iterator=discover_files({"notepad"},{"txt"},lambda path:False,0,lambda message:None,checkpoint)
        next(iterator)
        cancelled.set()
        with self.assertRaises(Cancelled):
            next(iterator)

    def test_word_mru_parser_ignores_urls_and_reads_filetime(self):
        value=r"[F00000000][T01DB3CB393800000]*D:\Jobsearch\cover letter.docx"
        entry=parse_word_mru(value)
        self.assertEqual(str(entry.path),str(Path(r"D:\Jobsearch\cover letter.docx")))
        self.assertEqual(entry.app_id,"word")
        self.assertIsNotNone(entry.last_used)
        self.assertIsNone(parse_word_mru("https://example.com/document.docx"))

    def test_app_selection_reaches_word_history_even_for_text_file_type(self):
        from app.scans import ScanSettings
        recent = self.file("letter.txt")
        self.history.return_value = [HistoryEntry(recent,"word","Word recent documents")]
        settings = ScanSettings(apps=["word"],fileTypes=["txt"],recent=False)
        found=list(discover(settings,lambda message:None,lambda:None,0))
        self.assertEqual([source.filename for source in found],["letter.txt"])

    def test_links_are_not_followed_into_other_trees(self):
        self.file("real/keep.txt")
        link=self.root/"alias"
        try:
            link.symlink_to(self.root/"real",target_is_directory=True)
        except OSError:
            self.skipTest("Creating directory links is not available on this host.")
        found=self.scan()
        self.assertEqual([source.filename for source in found],["keep.txt"])

    def test_junction_directories_are_not_traversed(self):
        self.file("junction/copied.txt")
        self.file("work/keep.txt")
        with patch("app.filesearch.linked_path",side_effect=lambda path:path.name=="junction"):
            self.assertEqual([source.filename for source in self.scan()],["keep.txt"])

    def test_recent_file_reader_terminates_its_process_when_cancelled(self):
        import subprocess
        from app.history import windows_recent
        class Cancelled(Exception):
            pass
        class Process:
            killed=False
            returncode=None
            def communicate(self,timeout=None):
                if self.killed:
                    return "", ""
                raise subprocess.TimeoutExpired("powershell", timeout)
            def poll(self):
                return None
            def kill(self):
                self.killed=True
        process=Process()
        calls=0
        def checkpoint():
            nonlocal calls
            calls+=1
            if calls>=3:
                raise Cancelled()
        with patch("app.history.subprocess.Popen",return_value=process):
            with self.assertRaises(Cancelled):
                list(windows_recent(checkpoint))
        self.assertTrue(process.killed)

    def test_word_history_reads_account_specific_registry_entries(self):
        from types import SimpleNamespace
        from app.history import word_history
        base=r"Software\Microsoft\Office\16.0\Word"
        records={base+r"\User MRU":(["LiveId_test"],[]), base+r"\User MRU\LiveId_test\File MRU":([],[("Item 1",r"[F00000000]*W:\Work\proposal.docx",1)])}
        class Handle:
            def __init__(self,key):
                self.key=key
            def __enter__(self):
                return self
            def __exit__(self,*args):
                pass
        def open_key(_root,key):
            if key not in records:
                raise FileNotFoundError(key)
            return Handle(key)
        fake=SimpleNamespace(HKEY_CURRENT_USER=object(),OpenKey=open_key,QueryInfoKey=lambda handle:(len(records[handle.key][0]),len(records[handle.key][1]),None),EnumKey=lambda handle,index:records[handle.key][0][index],EnumValue=lambda handle,index:records[handle.key][1][index])
        with patch.dict(sys.modules,{"winreg":fake}):
            found=list(word_history(lambda:None))
        self.assertEqual(len(found),1)
        self.assertEqual(found[0].app_id,"word")
        self.assertEqual(found[0].path,Path(r"W:\Work\proposal.docx"))

    def test_windows_absolute_exclusions_map_to_both_docker_mount_paths(self):
        with patch("app.filesearch.sys.platform","linux"), patch.dict(os.environ,{"MOLLUSC_NATIVE_HOME":r"C:\Users\Example"}):
            excluded=path_exclusion([r"C:\Users\Example\Private"])
        self.assertTrue(excluded(PurePosixPath("/drives/C/Users/Example/Private/note.txt")))
        self.assertTrue(excluded(PurePosixPath("/host/Private/note.txt")))
        self.assertFalse(excluded(PurePosixPath("/drives/C/Work/note.txt")))

    def test_history_does_not_follow_parent_junctions(self):
        path=self.file("junction/history.txt")
        self.history.return_value=[HistoryEntry(path,"word","Word recent documents")]
        with patch("app.filesearch.linked_path",side_effect=lambda candidate:candidate.name=="junction"):
            self.assertEqual(self.scan(),[])

    def test_unavailable_drive_does_not_stop_other_roots(self):
        self.file("Work/keep.txt")
        unavailable=self.root/"UnavailableDrive"
        original=Path.is_dir
        def directory_status(path):
            if path==unavailable:
                raise PermissionError("drive unavailable")
            return original(path)
        with patch.dict(os.environ,{"MOLLUSC_DOCUMENT_ROOTS":os.pathsep.join(map(str,[unavailable,self.root]))}), patch("app.filesearch.Path.is_dir",directory_status):
            self.assertEqual([source.filename for source in self.scan()],["keep.txt"])
