import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi import HTTPException
from app.collation import CollationService, SESSION_SECONDS, MAX_SOURCES
from app.library import register_files, digest


class CollationTests(unittest.TestCase):
    def setUp(self):
        coverage = patch("app.collation.CollationService.redundant_candidates", return_value=set())
        coverage.start(); self.addCleanup(coverage.stop)
        relevance = patch("app.collation.CollationService.assess", return_value={"focus": "other", "relevant": True})
        relevance.start(); self.addCleanup(relevance.stop)
        self.temp = TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "library"
        self.root.mkdir()
        environment = patch.dict(os.environ, {"MOLLUSC_LIBRARY_ROOT": str(self.root)})
        environment.start(); self.addCleanup(environment.stop)
        self.service = CollationService(Path(self.temp.name) / "state/history.sqlite3"); self.addCleanup(self.service.close)
        self.meeting = self.file("findingset-one/1-meeting.txt", "Casey meeting\n\nMeet Casey tomorrow at midday.")
        self.request = self.file("findingset-old/Originals/request.txt", "Casey asked for a salary review two weeks ago.")
        self.file("findingset-other/colour.txt", "Prism colour palette\n\nUse teal for the cover.")

    def file(self, relative, text):
        path = self.root / relative; path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8"); return path

    def search(self):
        return self.service.retrieve("What am I meeting Casey about tomorrow?")

    def mock_model(self, result, payloads):
        result = {"answerable": True, **result}
        client = httpx.Client
        def handle(request):
            payloads.append(json.loads(request.content))
            return httpx.Response(200, text=json.dumps({"message": {"content": json.dumps(result)}, "done": True}) + "\n")
        return patch("app.collation.httpx.Client", side_effect=lambda **kwargs: client(transport=httpx.MockTransport(handle), **kwargs))

    def test_search_is_local_and_returns_saved_findings_and_older_archived_context(self):
        with patch("app.collation.httpx.Client") as model:
            result = self.search()
        model.assert_not_called()
        self.assertEqual({source["filename"] for source in result["sources"]}, {"1-meeting.txt", "request.txt"})
        self.assertEqual({source["kind"] for source in result["sources"]}, {"finding", "context"})

    def test_search_prefers_all_originals_and_restores_summary_when_one_is_missing(self):
        register_files([self.meeting], {}, {str(self.meeting): {"sourceDigests": [digest(self.request)]}})
        result = self.search()
        self.assertEqual([item["filename"] for item in result["sources"]], ["request.txt"])
        # Source preference survives a restart because provenance belongs to the library.
        other = CollationService(Path(self.temp.name) / "other.sqlite3"); self.addCleanup(other.close)
        self.assertEqual([item["filename"] for item in other.retrieve("Casey meeting")["sources"]], ["request.txt"])
        self.request.unlink()
        self.assertEqual([item["filename"] for item in self.search()["sources"]], ["1-meeting.txt"])

    def test_partial_provenance_or_edited_summary_does_not_hide_information(self):
        register_files([self.meeting], {}, {str(self.meeting): {"sourceDigests": [digest(self.request), "missing"]}})
        self.assertIn("1-meeting.txt", [item["filename"] for item in self.search()["sources"]])
        register_files([self.meeting], {}, {str(self.meeting): {"sourceDigests": [digest(self.request)]}})
        self.meeting.write_text("Casey meeting\n\nCasey now wants to discuss a different topic.")
        self.assertIn("1-meeting.txt", [item["filename"] for item in self.search()["sources"]])

    def test_sources_replace_nested_collations_without_duplicate_summaries(self):
        register_files([self.meeting], {}, {str(self.meeting): {"sourceDigests": [digest(self.request)]}})
        combined = self.file("findingset-new/Combined.txt", "Casey conclusion\n\nA shorter summary of the Casey meeting.")
        register_files([combined], {}, {str(combined): {"sourceDigests": [digest(self.meeting)]}})
        self.assertEqual([item["filename"] for item in self.search()["sources"]], ["request.txt"])

    def test_only_selected_sources_reach_model_and_cited_facts_are_returned(self):
        search = self.search(); source = next(item for item in search["sources"] if item["filename"] == "1-meeting.txt")
        result = {"facts": [{"statement": "Casey is to be met tomorrow at midday.", "citations": [{"sourceId": source["sourceId"], "quote": "Meet Casey tomorrow at midday."}]}], "assumptions": []}
        payloads = []
        with self.mock_model(result, payloads):
            answer = self.service.answer(search["searchId"], [source["sourceId"]])
        sent = json.loads(payloads[0]["messages"][-1]["content"])
        self.assertEqual([item["sourceId"] for item in sent["sources"]], [source["sourceId"]])
        self.assertEqual(answer["facts"][0]["citations"], result["facts"][0]["citations"])
        self.assertIn("midday (", answer["facts"][0]["statement"])
        self.assertFalse(answer["omittedUnsupported"])

    def test_preview_formats_dates_without_changing_original_or_citation_text(self):
        text = "Casey meeting\n\nMeet Casey on 2026-11-23T12:00:00+00:00."
        self.meeting.write_text(text)
        entry = self.search()
        source = next(item for item in entry["sources"] if item["filename"] == "1-meeting.txt")
        self.assertEqual(source["excerpt"], "Meet Casey on 23/11 at 12pm.")
        doc = self.service.get(entry["searchId"]).documents[source["sourceId"]]
        self.assertEqual(doc["text"], text)
        self.assertEqual(doc["passage"], text)
        self.assertEqual(self.service.source_text(entry["searchId"], source["sourceId"])["text"], text)

    def test_assumptions_need_two_distinct_sources_and_exact_quotes(self):
        search = self.search(); ids = [source["sourceId"] for source in search["sources"]]
        docs = self.service.get(search["searchId"]).documents
        citations = [{"sourceId": key, "quote": docs[key]["passage"][:150]} for key in ids]
        valid = {"statement": "The request might relate to the meeting, but this is unconfirmed.", "citations": citations}
        invalid = {"statement": "This is definitely the agenda.", "citations": [citations[0]]}
        with self.mock_model({"facts": [], "assumptions": [valid, invalid]}, []):
            answer = self.service.answer(search["searchId"], ids)
        self.assertEqual(answer["assumptions"], [valid])
        self.assertTrue(answer["omittedUnsupported"])

    def test_invented_quotes_and_unknown_citations_are_not_displayed(self):
        search = self.search(); ids = [source["sourceId"] for source in search["sources"]]
        result = {"facts": [{"statement": "Invented", "citations": [{"sourceId": ids[0], "quote": "This was never written in the note."}]}], "assumptions": []}
        with self.mock_model(result, []):
            answer = self.service.answer(search["searchId"], ids)
        self.assertEqual(answer["facts"], [])
        self.assertTrue(answer["omittedUnsupported"])
        with self.assertRaises(HTTPException): self.service.answer(search["searchId"], ["unknown"])
        with self.assertRaises(HTTPException): self.service.answer(search["searchId"], [ids[0], ids[0]])

    def test_unanswerable_question_drops_even_cited_but_irrelevant_timing(self):
        result = self.search(); ids = [item["sourceId"] for item in result["sources"]]
        doc = self.service.get(result["searchId"]).documents[ids[0]]
        response = {"answerable": False, "facts": [{"statement": "A meeting takes place tomorrow.", "citations": [{"sourceId": ids[0], "quote": doc["passage"]}]}], "assumptions": []}
        with self.mock_model(response, []):
            answer = self.service.answer(result["searchId"], ids)
        self.assertEqual(answer["facts"], [])
        self.assertIsNone(answer["finding"])

    def test_relevance_gate_skips_generation_when_requested_information_is_missing(self):
        result = self.search(); ids = [item["sourceId"] for item in result["sources"]]
        with patch("app.collation.CollationService.assess", return_value={"focus": "purpose", "relevant": False}), patch("app.collation.httpx.Client") as model:
            answer = self.service.answer(result["searchId"], ids)
        model.assert_not_called()
        self.assertEqual(answer["facts"], [])
        self.assertEqual(answer["assumptions"], [])
        self.assertIsNone(answer["finding"])

    def test_changed_or_deleted_files_require_a_new_search(self):
        search = self.search(); ids = [source["sourceId"] for source in search["sources"]]
        self.request.write_text("Changed after selection")
        with patch("app.collation.httpx.Client") as model:
            with self.assertRaises(HTTPException) as error: self.service.answer(search["searchId"], ids)
        self.assertEqual(error.exception.status_code, 409)
        model.assert_not_called()

    def test_text_view_is_scoped_and_sessions_expire_or_cancel(self):
        search = self.search(); source = search["sources"][0]
        self.assertTrue(self.service.source_text(search["searchId"], source["sourceId"])["text"])
        with self.assertRaises(HTTPException): self.service.source_text(search["searchId"], "../outside")
        self.service.cancel(search["searchId"])
        with self.assertRaises(HTTPException): self.service.answer(search["searchId"], [source["sourceId"]])
        self.service.get(search["searchId"]).created -= SESSION_SECONDS + 1
        with self.assertRaises(HTTPException): self.service.get(search["searchId"])

    def test_repeated_searches_reuse_unchanged_text_and_do_not_write_library_files(self):
        from app.inference import extract
        original = {path.relative_to(self.root): path.read_bytes() for path in self.root.rglob("*") if path.is_file()}
        with patch("app.collation.extract", wraps=extract) as extraction:
            self.search(); count = extraction.call_count
            self.search()
            self.assertEqual(extraction.call_count, count)
        self.assertEqual({path.relative_to(self.root): path.read_bytes() for path in self.root.rglob("*") if path.is_file()}, original)

    def test_candidates_are_bounded_and_empty_search_does_not_call_model(self):
        for index in range(12): self.file(f"findingset-many/{index}.txt", f"Casey project {index}\n\nDiscuss the project item {index} with Casey.")
        self.assertLessEqual(len(self.search()["sources"]), MAX_SOURCES)
        with patch("app.collation.httpx.Client") as model:
            self.assertEqual(self.service.retrieve("Orchard gardening") ["sources"], [])
        model.assert_not_called()


if __name__ == "__main__": unittest.main()
