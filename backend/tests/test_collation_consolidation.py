import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.collation_consolidation import consolidate


def claim(text, ids):
    return {"statement": text, "citations": [{"sourceId": key, "quote": "Exact supporting quote"} for key in ids]}


class CollationConsolidationTests(unittest.TestCase):
    def setUp(self):
        self.time = claim("You are meeting Casey tomorrow at midday (23/11 at 12pm).", ["meeting"])
        self.repeated = claim("The reason is not explicitly stated, but it might concern his pay-rise request.", ["meeting", "request"])
        self.purpose = claim("It is likely that the meeting concerns his pay-rise request.", ["meeting", "request"])

    def test_duplicate_inference_is_removed_without_losing_time_or_citations(self):
        response = json.dumps({"redundantClaims": [{"remove": "fact_2", "coveredBy": ["assumption_1"]}]})
        facts, assumptions = consolidate([self.time, self.repeated], [self.purpose], lambda _: response)
        self.assertEqual(facts, [self.time])
        self.assertEqual(assumptions, [self.purpose])

    def test_cannot_drop_unique_source_information_or_mutually_remove_claims(self):
        for result in [
            [{"remove": "fact_1", "coveredBy": ["fact_2"]}],
            [{"remove": "fact_1", "coveredBy": ["fact_2"]}, {"remove": "fact_2", "coveredBy": ["fact_1"]}],
            [{"remove": "unknown", "coveredBy": ["fact_1"]}],
        ]:
            separate = claim("Bring the quarterly report.", ["report"])
            facts, assumptions = consolidate([self.time, separate], [], lambda _: json.dumps({"redundantClaims": result}))
            self.assertEqual(facts, [self.time, separate])
            self.assertEqual(assumptions, [])

    def test_invalid_editor_response_keeps_the_grounded_answer(self):
        facts, assumptions = consolidate([self.time], [self.purpose], lambda _: "invalid")
        self.assertEqual(facts, [self.time])
        self.assertEqual(assumptions, [self.purpose])

    def test_known_time_cannot_be_removed_in_favour_of_an_agenda(self):
        response = json.dumps({"redundantClaims": [{"remove": "fact_1", "coveredBy": ["assumption_1"]}]})
        facts, assumptions = consolidate([self.time], [self.purpose], lambda _: response)
        self.assertEqual(facts, [self.time])
        self.assertEqual(assumptions, [self.purpose])


if __name__ == "__main__": unittest.main()
