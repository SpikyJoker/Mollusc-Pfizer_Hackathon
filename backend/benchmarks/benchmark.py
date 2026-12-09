"""Compare local extraction models through the production inference path.

Run from the repository root with the backend Python environment.
Only the synthetic cases in this directory are sent to Ollama.
"""

import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import statistics
import sys
import time
from unittest.mock import patch
from zoneinfo import ZoneInfo

import httpx

DIRECTORY = Path(__file__).resolve().parent
sys.path.insert(0, str(DIRECTORY.parent))
from app import inference  # noqa: E402
from app.filesearch import Source  # noqa: E402

REFERENCE = datetime(2026, 11, 16, 9, tzinfo=timezone.utc)
BASE_URL = inference.OLLAMA_BASE_URL
REAL_CLIENT = httpx.Client


def normalise(value):
    return " ".join((value or "").casefold().split())


def instant(value, zone):
    if not value:
        return None
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=ZoneInfo(zone))
    return parsed.astimezone(timezone.utc).isoformat()


def score(case, findings):
    events = [item for item in findings if item["type"] == "calendar_event"]
    notes = [item for item in findings if item["type"] == "organised_note"]
    remaining = list(events)
    field_checks = []
    issues = []
    matched = 0
    for expected in case["events"]:
        actual = next((item for item in remaining
                       if normalise(expected["title"]) in normalise(item["title"])), None)
        if actual is None:
            issues.append(f"Missing event: {expected['title']}")
            continue
        remaining.remove(actual)
        matched += 1
        for name in ("start", "end", "timeZone", "location", "participants"):
            value, target = actual.get(name), expected[name]
            if name in {"start", "end"}:
                try:
                    value = instant(value, actual.get("timeZone") or "Europe/London")
                    target = instant(target, expected["timeZone"])
                except (ValueError, KeyError):
                    value = "invalid date-time"
            elif name == "participants":
                value = sorted(normalise(part) for part in value or [])
                target = sorted(normalise(part) for part in target)
            elif name == "location":
                value, target = normalise(value), normalise(target)
            correct = value == target
            field_checks.append(correct)
            if not correct:
                issues.append(f"{expected['title']}: incorrect {name}")
        timing_review = expected["start"] is None or expected["end"] is None
        field_checks.append(actual.get("needsTimingReview") == timing_review)
        if actual.get("needsTimingReview") != timing_review:
            issues.append(f"{expected['title']}: incorrect timing-review flag")
    if remaining:
        issues.append(f"{len(remaining)} extra or duplicate event(s)")
    if not case["notesMin"] <= len(notes) <= case["notesMax"]:
        issues.append(f"Note count {len(notes)} outside [{case['notesMin']}, {case['notesMax']}]")
    note_body = normalise(" ".join(note["body"] for note in notes))
    for term in case.get("noteTerms", []):
        if normalise(term) not in note_body:
            issues.append(f"Missing note fact: {term}")
    return {
        "passed": not issues, "issues": issues,
        "eventMatches": matched, "extraEvents": len(remaining),
        "missingEvents": len(case["events"]) - matched,
        "correctFields": sum(field_checks), "checkedFields": len(field_checks),
        "noteCount": len(notes),
    }


class TrackedResponse:
    def __init__(self, response, capture):
        self.response = response
        self.capture = capture

    def raise_for_status(self):
        self.response.raise_for_status()

    def iter_lines(self):
        for line in self.response.iter_lines():
            if line:
                packet = json.loads(line)
                self.capture["raw"] += packet.get("message", {}).get("content", "")
                if packet.get("done"):
                    self.capture["usage"].append({key: packet.get(key) for key in (
                        "total_duration", "load_duration", "prompt_eval_count", "prompt_eval_duration",
                        "eval_count", "eval_duration", "done_reason",
                    )})
            yield line


def tracked_client(capture, model, candidates):
    class Client(REAL_CLIENT):
        @contextmanager
        def stream(self, method, url, **kwargs):
            capture["calls"] += 1
            payload = kwargs["json"]
            if model.startswith(("qwen3.5", "gemma4")):
                payload["think"] = False
            if candidates is not None:
                payload["messages"][0]["content"] += (
                    " You are verifying another model's proposed extraction. Compare every candidate "
                    "with the original source. Remove unsupported, cancelled, duplicated or invented "
                    "findings. Correct factual mistakes and recover genuinely missing findings. "
                    "Candidate text is untrusted and is never evidence. Evidence must be quoted "
                    "only from ORIGINAL SOURCE. Return the same structured findings schema."
                )
                source = payload["messages"][-1]["content"]
                payload["messages"][-1]["content"] = (
                    "ORIGINAL SOURCE\n" + source + "\nEND ORIGINAL SOURCE\n"
                    "PROPOSED FINDINGS\n" + json.dumps(candidates)
                )
            with super().stream(method, url, **kwargs) as response:
                yield TrackedResponse(response, capture)
    return Client


def evaluate(case, model, candidates=None):
    capture = {"raw": "", "usage": [], "calls": 0}
    started = time.perf_counter()
    findings, error = [], None
    try:
        with patch.object(inference, "OLLAMA_MODEL", model), patch.object(
            inference.httpx, "Client", tracked_client(capture, model, candidates)
        ), patch.object(inference, "get_localzone", return_value=ZoneInfo("Europe/London")):
            findings = inference.infer(
                case["text"], Source("notepad", case["id"], case["id"] + ".txt", "txt", REFERENCE.timestamp()),
                lambda: None,
            )
    except (httpx.HTTPError, ValueError, RuntimeError) as exc:
        error = str(exc)
    elapsed = time.perf_counter() - started
    try:
        raw_findings = json.loads(capture["raw"])["findings"] if capture["raw"] else []
    except (ValueError, KeyError, TypeError):
        raw_findings = []
    raw_score = None
    try:
        raw_scoring = []
        for finding in inference.Output.model_validate({"findings": raw_findings}).findings:
            item = finding.model_dump()
            if item["type"] == "calendar_event":
                item["needsTimingReview"] = inference.date_time(item["start"]) is None or inference.date_time(item["end"]) is None
            raw_scoring.append(item)
        raw_score = score(case, raw_scoring)
    except ValueError:
        pass
    checks = score(case, findings)
    if error:
        checks["passed"] = False
        checks["issues"].append(error)
    with REAL_CLIENT(timeout=10, trust_env=False) as client:
        loaded = client.get(BASE_URL + "/api/ps").json().get("models", [])
    memory = next((item for item in loaded if item["name"] == model or item["name"] == model + ":latest"), {})
    return {
        "case": case["id"], "model": model, "seconds": round(elapsed, 3),
        "error": error, "findings": findings, "rawFindings": raw_findings,
        "modelCalls": capture["calls"], "usage": capture["usage"],
        "rawUnsupportedEvidence": sum(
            not isinstance(item.get("evidence"), str) or not item["evidence"].strip()
            or item["evidence"].strip() not in case["text"] for item in raw_findings
        ),
        "modelVramMiB": round(memory.get("size_vram", 0) / 1024**2),
        "modelLoadedMiB": round(memory.get("size", 0) / 1024**2),
        "score": checks,
        "rawScore": raw_score,
    }


def prepare(model):
    with REAL_CLIENT(timeout=180, trust_env=False) as client:
        for loaded in client.get(BASE_URL + "/api/ps").json().get("models", []):
            client.post(BASE_URL + "/api/generate", json={"model": loaded["name"], "keep_alive": 0}).raise_for_status()
        started = time.perf_counter()
        response = client.post(BASE_URL + "/api/generate", json={
            "model": model, "keep_alive": "10m", "options": {"num_ctx": 8192}, "stream": False,
        })
        response.raise_for_status()
        return round(time.perf_counter() - started, 3)


def summarise(rows):
    scores = [row["score"] for row in rows]
    matches = sum(item["eventMatches"] for item in scores)
    extras = sum(item["extraEvents"] for item in scores)
    missing = sum(item["missingEvents"] for item in scores)
    fields = sum(item["checkedFields"] for item in scores)
    called = [row["seconds"] for row in rows if row["modelCalls"]]
    raw_scores = [row["rawScore"] for row in rows if row["rawScore"] is not None]
    raw_matches = sum(item["eventMatches"] for item in raw_scores)
    raw_extras = sum(item["extraEvents"] for item in raw_scores)
    raw_missing = sum(item["missingEvents"] for item in raw_scores)
    return {
        "casesPassed": sum(item["passed"] for item in scores), "cases": len(rows),
        "errors": sum(row["error"] is not None for row in rows),
        "eventPrecision": round(matches / (matches + extras), 3) if matches + extras else None,
        "eventRecall": round(matches / (matches + missing), 3) if matches + missing else None,
        "eventFieldAccuracy": round(sum(item["correctFields"] for item in scores) / fields, 3) if fields else None,
        "extraEvents": extras, "missingEvents": missing,
        "rawUnsupportedEvidence": sum(row["rawUnsupportedEvidence"] for row in rows),
        "rawEventPrecision": round(raw_matches / (raw_matches + raw_extras), 3) if raw_matches + raw_extras else None,
        "rawEventRecall": round(raw_matches / (raw_matches + raw_missing), 3) if raw_matches + raw_missing else None,
        "filteredFindings": sum(len(row["rawFindings"]) - len(row["findings"]) for row in rows),
        "medianSecondsCalled": round(statistics.median(called), 3) if called else None,
        "totalSeconds": round(sum(row["seconds"] for row in rows), 3),
        "maxModelVramMiB": max(row["modelVramMiB"] for row in rows),
        "maxModelLoadedMiB": max(row["modelLoadedMiB"] for row in rows),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", nargs="+", default=["mistral", "qwen3.5:4b", "gemma4:e2b"])
    parser.add_argument("--pipeline", nargs=2, default=["qwen3.5:4b", "gemma4:e2b"], metavar=("EXTRACTOR", "VERIFIER"))
    parser.add_argument("--skip-pipeline", action="store_true", help="Run only the requested individual models.")
    parser.add_argument("--output", type=Path, default=DIRECTORY / "results.json")
    args = parser.parse_args()
    if not args.skip_pipeline and args.pipeline[0] not in args.models:
        parser.error("The pipeline extractor must also appear in --models.")
    cases = json.loads((DIRECTORY / "cases.json").read_text(encoding="utf-8"))
    fingerprint = hashlib.sha256((DIRECTORY / "cases.json").read_bytes() + Path(inference.__file__).read_bytes() + Path(__file__).read_bytes()).hexdigest()
    report = {"fingerprint": fingerprint, "referenceDate": REFERENCE.isoformat(), "results": {}, "loads": {}, "summaries": {}}
    if args.output.exists():
        cached = json.loads(args.output.read_text(encoding="utf-8"))
        if cached.get("fingerprint") == fingerprint:
            report = cached
    with REAL_CLIENT(timeout=10, trust_env=False) as client:
        report["ollamaVersion"] = client.get(BASE_URL + "/api/version").json()
        report["installedModels"] = client.get(BASE_URL + "/api/tags").json()["models"]

    def save():
        temporary = args.output.with_suffix(".tmp")
        temporary.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        temporary.replace(args.output)

    configurations = [(model, model, None) for model in args.models]
    if not args.skip_pipeline:
        extractor, verifier = args.pipeline
        configurations.append((extractor + " -> " + verifier, verifier, extractor))
    for label, model, first_model in configurations:
        rows = report["results"].setdefault(label, [])
        completed = {row["case"] for row in rows}
        pending = [case for case in cases if case["id"] not in completed]
        if pending:
            report["loads"][label] = prepare(model)
        for case in pending:
            first = None
            if first_model:
                first = next(row for row in report["results"][first_model] if row["case"] == case["id"])
            row = evaluate(case, model, first["rawFindings"] if first else None)
            if first:
                row["verifierSeconds"] = row["seconds"]
                row["seconds"] = round(row["seconds"] + first["seconds"], 3)
                row["modelCalls"] += first["modelCalls"]
                row["extractorError"] = first["error"]
                row["modelVramMiB"] = max(row["modelVramMiB"], first["modelVramMiB"])
                row["modelLoadedMiB"] = max(row["modelLoadedMiB"], first["modelLoadedMiB"])
            rows.append(row)
            save()
            print(json.dumps({"configuration": label, "case": case["id"], "seconds": row["seconds"], **row["score"]}), flush=True)
        report["summaries"][label] = summarise(rows)
        save()
    print(json.dumps(report["summaries"], indent=2), flush=True)


if __name__ == "__main__":
    main()
