import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.collation import CollationService


class CollationDuplicateTests(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        env = patch.dict(os.environ, {"MOLLUSC_LIBRARY_ROOT": str(root / "library")})
        env.start(); self.addCleanup(env.stop)
        self.service = CollationService(root / "history.sqlite3"); self.addCleanup(self.service.close)
        self.summary = root / "library/findingset-one/Meeting.txt"
        self.summary.parent.mkdir(parents=True)
        self.summary.write_text("Casey meeting\n\nMeet Casey on 2026-11-23T12:00:00+00:00.")
        self.original = self.summary.parent / "Originals/Meeting.txt"
        self.original.parent.mkdir()
        self.original.write_text("Meet Casey tomorrow at midday. Bring the quarterly report.")
        (self.summary.parent / "Salary.txt").write_text("Casey salary\n\nCasey requested a salary review.")

    def coverage(self, payload, checkpoint):
        data = json.loads(payload["messages"][-1]["content"])
        summary = next(doc for doc in data["findings"] if "Casey meeting" in doc["text"])
        original = data["originals"][0]
        return json.dumps({"coveredFindings": [{"findingId": summary["findingId"], "findingQuote": summary["text"],
            "sources": [{"sourceId": original["sourceId"], "quote": original["text"]}]}]})

    def test_semantic_duplicate_is_hidden_but_distinct_finding_and_full_original_remain(self):
        with patch.object(self.service, "model_response", side_effect=self.coverage) as model:
            result = self.service.retrieve("Casey meeting")
            second = self.service.retrieve("Casey meeting")
        self.assertEqual(model.call_count, 1)
        self.assertEqual(len(second["sources"]), 2)
        self.assertEqual({source["title"] for source in result["sources"]}, {"Casey salary", "Meeting.txt"})
        self.assertTrue(self.summary.exists())
        original = next(source for source in result["sources"] if source["kind"] == "context")
        self.assertIn("Bring the quarterly report", self.service.source_text(result["searchId"], original["sourceId"])["text"])

    def test_invalid_evidence_or_model_failure_keeps_all_candidates(self):
        for response in [json.dumps({"coveredFindings": [{"findingId": "invented", "findingQuote": "Invented quote", "sources": [{"sourceId": "unknown", "quote": "Invented original"}]}]}), "invalid JSON"]:
            self.service.coverage_cache.clear()
            with patch.object(self.service, "model_response", return_value=response):
                self.assertEqual(len(self.service.retrieve("Casey meeting")["sources"]), 3)

    def test_resumed_file_selection_also_drops_legacy_duplicates(self):
        with patch.object(self.service, "redundant_candidates", return_value=set()):
            result = self.service.retrieve("Casey meeting")
        self.service.close()
        other = CollationService(Path(self.temp.name) / "history.sqlite3"); self.addCleanup(other.close)
        with patch.object(other, "model_response", side_effect=self.coverage):
            resumed = other.entry(result["searchId"])
        self.assertEqual(len(resumed["sources"]), 2)
        self.assertEqual(len(resumed["selectedIds"]), 2)


if __name__ == "__main__": unittest.main()
