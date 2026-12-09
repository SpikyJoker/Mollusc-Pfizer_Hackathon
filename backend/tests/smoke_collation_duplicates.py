"""Opt-in live Ollama check, using synthetic documents only."""
from app.collation import CollationService
from app.collation_duplicates import redundant_findings

texts = [
    ("event", "finding", "Meeting with Casey\n\nYou should meet Casey on 2026-11-23T12:00:00+00:00.\n\nDate: 2026-11-23T12:00:00+00:00\n\nEnd: Unknown\n\nTime zone: Europe/London\n\nParticipants: Casey"),
    ("summary", "finding", "Casey\n\nThe meeting with Casey is scheduled for tomorrow at midday."),
    ("original-a", "context", "Arrange meeting with Casey\n\nArrange a meeting with Casey tomorrow at midday."),
    ("original-b", "context", "Meet up with Casey again at midday tomorrow"),
    ("distinct", "finding", "Casey salary\n\nCasey asked for a salary review two weeks ago."),
]
docs = [{"sourceId": key, "kind": kind, "passage": text, "createdAt": "2026-11-22T10:00:00+00:00"} for key, kind, text in texts]
result = redundant_findings(docs, {}, lambda payload: CollationService.model_response(payload, lambda: None))
print({"removed": sorted(result), "expected": ["event", "summary"]}, flush=True)
assert result == {"event", "summary"}, result
