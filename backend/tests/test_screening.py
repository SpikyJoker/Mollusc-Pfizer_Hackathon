import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Event, get_ident
import unittest
from unittest.mock import patch

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.filesearch import Source
from app.screening import classify, opening_text, screen_sources, PREFIX_CHARS


class ScreeningTests(unittest.TestCase):
    def source(self, identifier, text="Meet Alex tomorrow at midday."):
        return Source("notepad", identifier, identifier + ".txt", "txt", 1, body=text)

    def run_screen(self, sources, classify_mock, checkpoint=lambda: None):
        previews, warnings = [], []
        def register(source):
            preview = {"fileId": source.key, "status": "found"}
            previews.append(preview)
            return preview
        with patch("app.screening.classify", side_effect=classify_mock):
            accepted = screen_sources(sources, register, checkpoint, lambda preview, **values: preview.update(values), warnings.append)
        return accepted, previews, warnings

    def test_discovery_continues_during_model_screening_and_discard_never_reaches_processing(self):
        screening = Event()
        continued = Event()
        threads = []
        def discover():
            threads.append(get_ident())
            yield self.source("software", "Machine-generated software diagnostics.")
            if not screening.wait(2):
                raise AssertionError("Screening did not start before discovery finished")
            continued.set()
            yield self.source("meeting")
        def decide(documents, checkpoint):
            screening.set()
            self.assertTrue(continued.wait(2))
            return {item["fileId"]: "discard" if item["fileId"] == "software" else "keep" for item in documents}
        accepted, previews, _ = self.run_screen(discover(), decide)
        self.assertNotEqual(threads[0], get_ident())
        self.assertEqual([source.key for source, _ in accepted], ["meeting"])
        self.assertEqual(previews[0]["status"], "filtered")

    def test_failure_keeps_files_and_disables_further_screening_requests(self):
        with patch("app.screening.classify", side_effect=ValueError("invalid")) as model:
            previews, warnings = [], []
            accepted = screen_sources(iter(self.source(str(index)) for index in range(24)),
                lambda source: previews.append({"fileId": source.key}) or previews[-1], lambda: None,
                lambda preview, **values: preview.update(values), warnings.append)
        self.assertEqual(len(accepted), 24)
        self.assertEqual(len(warnings), 1)
        model.assert_called_once()

    def test_uncertain_and_missing_decisions_stay_eligible(self):
        accepted, _, _ = self.run_screen(iter([self.source("a"), self.source("b")]), lambda *_: {"a": "uncertain"})
        self.assertEqual({source.key for source, _ in accepted}, {"a", "b"})

    def test_filtered_files_never_enter_full_extraction_or_finding_inference(self):
        from app.scans import Job, ScanService, ScanSettings
        with TemporaryDirectory() as directory:
            service = ScanService(Path(directory) / "history.sqlite3")
            self.addCleanup(service.close)
            sources = [self.source("software"), self.source("meeting")]
            job = Job(ScanSettings(apps=["notepad"], fileTypes=["txt"]))
            service.jobs[job.scan_id] = job
            with patch("app.scans.discover", return_value=iter(sources)), patch("app.screening.classify", side_effect=lambda documents, _: {item["fileId"]: "discard" if item["title"] == "software.txt" else "keep" for item in documents}), patch("app.scans.infer", return_value=[]) as infer, patch("app.scans.detect_relationships", return_value=[]), patch("app.scans.extract", return_value="Meet Alex.") as extract:
                service.run(job)
            self.assertEqual(job.status, "completed", job.error)
            infer.assert_called_once()
            self.assertEqual(infer.call_args.args[1].key, "meeting")
            extract.assert_called_once()
            self.assertEqual(service.snapshot(job.scan_id)["filteredCount"], 1)

    def test_cancellation_stops_bounded_producer(self):
        cancelled = Event()
        discovered = []
        def checkpoint():
            if cancelled.is_set():
                raise RuntimeError("cancelled")
        def sources():
            for index in range(1000):
                discovered.append(index)
                yield self.source(str(index))
        def decide(*args):
            cancelled.set()
            checkpoint()
        with self.assertRaisesRegex(RuntimeError, "cancelled"):
            self.run_screen(sources(), decide, checkpoint)
        self.assertLessEqual(len(discovered), 42)

    def test_title_and_bounded_opening_are_the_only_model_document_fields(self):
        calls = []
        def decide(documents, checkpoint):
            calls.extend(documents)
            return {}
        self.run_screen(iter([self.source("note", "x" * 20000)]), decide)
        self.assertEqual(set(calls[0]), {"fileId", "title", "opening"})
        self.assertEqual(len(calls[0]["opening"]), PREFIX_CHARS)

    def test_docx_and_unicode_prefixes_do_not_need_full_extraction(self):
        from zipfile import ZipFile
        with TemporaryDirectory() as directory:
            path = Path(directory) / "meeting.docx"
            with ZipFile(path, "w") as archive:
                archive.writestr("word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>' + "RTB meeting " * 300 + '</w:t></w:r></w:p></w:document>')
            source = Source("word", "doc", path.name, "docx", 1, path=path)
            self.assertTrue(opening_text(source).startswith("RTB meeting"))
            self.assertEqual(len(opening_text(source)), PREFIX_CHARS)
            text = Path(directory) / "unicode.txt"
            text.write_text("Meet José at Café Lumière. " * 300, encoding="utf-16")
            self.assertIn("José", opening_text(Source("notepad", "unicode", text.name, "txt", 1, path=text)))

    def test_model_response_handles_duplicate_missing_and_unknown_ids_conservatively(self):
        payloads = []
        def handler(request):
            payloads.append(json.loads(request.content))
            result = {"screening": [{"fileId": "a", "decision": "discard"}, {"fileId": "a", "decision": "keep"}, {"fileId": "b", "decision": "discard"}, {"fileId": "unknown", "decision": "discard"}]}
            return httpx.Response(200, text=json.dumps({"message": {"content": json.dumps(result)}, "done": True}) + "\n")
        client = httpx.Client
        with patch("app.screening.httpx.Client", side_effect=lambda **kwargs: client(transport=httpx.MockTransport(handler), **kwargs)):
            decisions = classify([{"fileId": key, "title": "note", "opening": "data"} for key in ("a", "b", "c")], lambda: None)
        self.assertEqual(decisions, {"b": "discard"})
        self.assertEqual(payloads[0]["format"]["$defs"]["Verdict"]["properties"]["fileId"]["enum"], ["a", "b", "c"])


if __name__ == "__main__":
    unittest.main()
