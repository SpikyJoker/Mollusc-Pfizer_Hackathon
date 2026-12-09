"""Live Ollama regression for duplicate inferred purposes; synthetic statements only."""
from app.collation import CollationService
from app.collation_consolidation import consolidate

citations = [{"sourceId": key, "quote": "Exact supporting passage"} for key in ("meeting", "request")]
facts = [
    {"statement": "You are meeting Casey tomorrow at midday (23/11 at 12pm).", "citations": citations[:1]},
    {"statement": "The reason for the meeting with Casey is not explicitly stated, but it might be related to his pay-rise request.", "citations": citations},
]
assumptions = [{"statement": "It is likely that the meeting with Casey is to discuss his pay-rise request.", "citations": citations}]
def respond(payload):
    response = CollationService.model_response(payload, lambda: None)
    print(response, flush=True)
    return response
facts, assumptions = consolidate(facts, assumptions, respond)
print({"facts": [item["statement"] for item in facts], "assumptions": [item["statement"] for item in assumptions]}, flush=True)
assert len(facts) == 1 and "23/11 at 12pm" in facts[0]["statement"]
assert len(assumptions) == 1 and "pay-rise" in assumptions[0]["statement"]
