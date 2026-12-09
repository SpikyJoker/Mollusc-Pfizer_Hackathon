"""Test-only host with isolated files and a deterministic local Ollama server."""

import json
import os
import sys
import tempfile
import time
from contextlib import asynccontextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from fastapi import Request

# The parent test runner owns this generated directory and cleans it after exit,
# including on Windows where terminating a child bypasses Python finalizers.
root = Path(os.environ["MOLLUSC_TEST_ROOT"])
documents = root / "documents"
staging = root / "staging"
documents.mkdir()
staging.mkdir()
mode = "normal"
model_requests = 0
screening_requests = 0
relate_notes = False


class OllamaFixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        global model_requests, screening_requests
        payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert payload["format"]["type"] == "object"
        if "screening" in payload["format"].get("properties", {}):
            screening_requests += 1
            documents = json.loads(payload["messages"][-1]["content"])
            if any("UNRELATED SOFTWARE CONTENT" in item["opening"] for item in documents):
                time.sleep(0.85)
            result = {"screening": [{"fileId": item["fileId"], "decision": "discard" if "UNRELATED SOFTWARE CONTENT" in item["opening"] else "keep"} for item in documents]}
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson")
            self.end_headers()
            self.wfile.write((json.dumps({"message": {"content": json.dumps(result)}, "done": True}) + "\n").encode())
            return
        if "coveredFindings" in payload["format"].get("properties", {}):
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson")
            self.end_headers()
            self.wfile.write((json.dumps({"message": {"content": json.dumps({"coveredFindings": []})}, "done": True}) + "\n").encode())
            return
        if "redundantClaims" in payload["format"].get("properties", {}):
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson")
            self.end_headers()
            self.wfile.write((json.dumps({"message": {"content": json.dumps({"redundantClaims": []})}, "done": True}) + "\n").encode())
            return
        if "coveredNotes" in payload["format"].get("properties", {}):
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson")
            self.end_headers()
            self.wfile.write((json.dumps({"message": {"content": json.dumps({"coveredNotes": []})}, "done": True}) + "\n").encode())
            return
        model_requests += 1
        if "focus" in payload["format"].get("properties", {}) and "relevant" in payload["format"].get("properties", {}):
            result = {"focus": "timing" if mode == "readable timing" else "other", "relevant": mode != "missing agenda"}
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson")
            self.end_headers()
            self.wfile.write((json.dumps({"message": {"content": json.dumps(result)}, "done": True}) + "\n").encode())
            return
        if "facts" in payload["format"].get("properties", {}) and "assumptions" in payload["format"].get("properties", {}):
            if mode == "qa failure":
                self.send_error(503, "Fixture answer unavailable")
                return
            question = json.loads(payload["messages"][-1]["content"])
            sources = question["sources"]
            citations = [{"sourceId": item["sourceId"], "quote": next(line for line in item["passage"].splitlines() if len(line.strip()) >= 8)} for item in sources]
            result = {"answerable": mode != "missing agenda", "facts": [{"statement": "Your next meeting with Casey is on 2026-11-23T12:00:00+00:00." if mode == "readable timing" else "The selected files describe the requested topic.", "citations": citations[:1]}], "assumptions": [{"statement": "These notes may be connected, but the connection is not confirmed.", "citations": citations[:2]}] if len(citations) >= 2 and mode != "readable timing" else []}
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson")
            self.end_headers()
            try:
                if mode == "slow answer":
                    for _ in range(40):
                        self.wfile.write(b'{"message":{"content":""},"done":false}\n')
                        self.wfile.flush()
                        time.sleep(0.05)
                self.wfile.write((json.dumps({"message": {"content": json.dumps(result)}, "done": True}) + "\n").encode())
            except (BrokenPipeError, ConnectionResetError):
                pass
            return
        if "duplicateOnly" in payload["format"].get("properties", {}):
            members = json.loads(payload["messages"][-1]["content"])
            result = {"duplicateOnly": False, "additions": [{"findingId": members[-1]["findingId"], "fact": "Confirm owners", "evidence": members[-1].get("sourceEvidence", members[-1].get("body", ""))}], "finding": {"type": "organised_note", "body": "Confirm owners and share the handover plan.", "suggestedTitles": ["Handover readiness", "Owner confirmation", "Handover actions"], "evidence": members[0].get("sourceEvidence", members[0].get("body", ""))}}
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson")
            self.end_headers()
            self.wfile.write((json.dumps({"message": {"content": json.dumps(result)}, "done": True}) + "\n").encode())
            return
        current = mode
        if "relationships" in payload["format"].get("properties", {}):
            if mode == "slow review":
                time.sleep(3)
            notes = json.loads(payload["messages"][-1]["content"])
            if isinstance(notes, dict):
                notes = notes["notes"]
            links = []
            if relate_notes:
                notes = [note for note in notes if "Confirm owners and share the handover plan." in note.get("text", "")]
                left = notes[0]
                right = next((note for note in notes if note["fileId"] != left["fileId"]), None)
                if right:
                    links = [{"leftId": left["findingId"], "rightId": right["findingId"],
                              "reason": "Both notes concern confirming owners for the handover plan.",
                              "leftEvidence": left["text"], "rightEvidence": right["text"]}]
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson")
            self.end_headers()
            self.wfile.write((json.dumps({"message": {"content": json.dumps({"relationships": links})}, "done": True}) + "\n").encode())
            return
        if current == "failure":
            self.send_error(503, "Fixture model unavailable")
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.end_headers()
        try:
            if current == "slow":
                for _ in range(200):
                    self.wfile.write(b'{"message":{"content":""},"done":false}\n')
                    self.wfile.flush()
                    time.sleep(0.05)
            findings = [] if current == "empty findings" else [
                {"type": "organised_note", "body": "Confirm owners and share the handover plan.",
                 "suggestedTitles": ["Handover plan", "Project handover", "Next steps"],
                 "suggestedTags": ["handover", "planning"]},
                {"type": "calendar_event", "title": "Handover review", "start": None if current == "missing timing" else "2026-12-01T10:00:00+00:00",
                 "end": None if current == "missing timing" else "2026-12-01T10:30:00+00:00",
                 "timeZone": "Europe/London", "description": "Review the handover plan.",
                 "location": "Meeting room", "participants": ["Alex"]},
            ]
            for finding in findings:
                finding["project"] = "RTB" if "RTB" in payload["messages"][-1]["content"] else None
                finding["evidence"] = (
                    "Meeting with John in Conference Room A."
                    if current == "invented evidence"
                    else payload["messages"][-1]["content"]
                )
                if finding["type"] == "calendar_event":
                    if current == "invented title":
                        finding["title"] = "Meeting with John"
                    if current == "invented attendees and location":
                        finding["participants"] = ["John"]
                        finding["location"] = "Conference Room A"
            content = json.dumps({"findings": findings})
            for part, done in [(content[:20], False), (content[20:], True)]:
                self.wfile.write((json.dumps({"message": {"content": part}, "done": done}) + "\n").encode())
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass


ollama = ThreadingHTTPServer(("127.0.0.1", 0), OllamaFixture)
Thread(target=ollama.serve_forever, daemon=True).start()
os.environ["OLLAMA_BASE_URL"] = f"http://127.0.0.1:{ollama.server_port}"
os.environ["MOLLUSC_STATE_DIR"] = str(root / "state")
os.environ["MOLLUSC_LIBRARY_ROOT"] = str(root / "Mollusc")
os.environ.pop("MOLLUSC_HISTORY_MANIFEST", None)
os.environ["MOLLUSC_UI_ORIGINS"] = "http://127.0.0.1:4180"
tempfile.tempdir = str(staging)
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))

# Recycle only isolated fixture files into the generated test workspace.
import send2trash
def fixture_recycle(value):
    from uuid import uuid4
    target = Path(value).resolve()
    if not target.is_relative_to(root.resolve()):
        raise ValueError("Test cleanup attempted to escape its workspace")
    trash = root / "test-trash"
    trash.mkdir(exist_ok=True)
    target.rename(trash / (str(uuid4()) + target.suffix))
send2trash.send2trash = fixture_recycle

from app import filesearch  # noqa: E402
from app.main import app, lifespan  # noqa: E402

# Read only the generated workspace, never the developer's document folders.
filesearch.document_roots = lambda: [documents]
filesearch.sticky_database = lambda: root / "missing-notes.sqlite"
# A predictable connector inventory across CI hosts. Native app access is outside this suite.
host_capabilities = filesearch.capabilities


def fixture_capabilities():
    result = host_capabilities()
    result.update({
        "platform": "windows",
        "apps": [{"id": "word", "available": True}, {"id": "notepad", "available": True},
                 {"id": "sticky-notes", "available": False}],
    })
    return result


filesearch.capabilities = fixture_capabilities
# The API module imported the function directly before the fixture override.
import app.main as api_module  # noqa: E402
api_module.capabilities = filesearch.capabilities


@asynccontextmanager
async def test_lifespan(application):
    try:
        async with lifespan(application):
            yield
    finally:
        ollama.shutdown()
        ollama.server_close()


app.router.lifespan_context = test_lifespan


@app.post("/__test__/workspace")
async def configure(request: Request):
    global mode, model_requests, screening_requests, relate_notes
    options = await request.json()
    if options.get("reset"):
        # Scenarios run serially and previous jobs must finish before resetting.
        service = request.app.state.scans
        for job in list(service.jobs.values()):
            service.cancel(job.scan_id)
        import asyncio
        for _ in range(200):
            if all(job.status in {"completed", "cancelled", "failed"} for job in service.jobs.values()):
                break
            await asyncio.sleep(0.05)
        else:
            raise RuntimeError("A prior fixture scan did not terminate")
        from app.collation import CollationService
        request.app.state.collations.close()
        for _ in range(100):
            if not request.app.state.collations.model_lock.locked():
                break
            await asyncio.sleep(0.05)
        import shutil
        if (root / "Mollusc").exists():
            shutil.rmtree(root / "Mollusc")
        shutil.rmtree(documents)
        documents.mkdir()
        filesearch.document_roots = lambda: [documents]
        if service.history_path.exists():
            service.history_path.unlink()
        request.app.state.collations = CollationService()
        mode = "normal"
        model_requests = 0
        screening_requests = 0
        relate_notes = False
        (documents / "handover.docx").write_bytes(make_docx())
    if options.get("questionLibrary"):
        library = root / "Mollusc"
        folder = library / "findingset-question"
        originals = folder / "Originals"
        originals.mkdir(parents=True, exist_ok=True)
        (folder / "Casey meeting.txt").write_text("Casey meeting\n\nMeet Casey tomorrow at midday.\n\nDate: 2026-11-23T12:00:00+00:00\n\nEnd: Unknown\n\nTime zone: Europe/London\n\nParticipants: Casey", encoding="utf-8")
        (originals / "Earlier request.txt").write_text("Casey requested a salary review at the previous catch-up.", encoding="utf-8")
        (folder / "Garden plans.txt").write_text("Garden plans\n\nPlant herbs by the kitchen window.", encoding="utf-8")
    if options.get("seedSavedLibrary"):
        library = root / "Mollusc"
        project = library / "RTB" / "findingset-20261122"
        project.mkdir(parents=True, exist_ok=True)
        (project / "1-RTB readiness.txt").write_text("RTB readiness\n\nConfirm owners for quarterly reporting.", encoding="utf-8")
        (project / "2-Quarterly review.txt").write_text("Quarterly review\n\nDiscuss RTB milestones.\n\nDate: 2026-12-01T10:00:00+00:00\n\nEnd: 2026-12-01T10:30:00+00:00\n\nTime zone: Europe/London\n\nLocation: Cedar room\n\nParticipants: Alex", encoding="utf-8")
        originals = project / "Originals"
        originals.mkdir(exist_ok=True)
        (originals / "source.txt").write_text("Original context should not be a finding row.")
    if options.get("manySavedFindings"):
        project = root / "Mollusc" / "findingset-20261123"
        project.mkdir(parents=True, exist_ok=True)
        for index in range(45):
            (project / f"{index}-Project follow-up.txt").write_text(f"Project follow-up {index}\n\nConfirm the next steps.", encoding="utf-8")
    if options.get("screeningFiles"):
        (documents / "A development reference.docx").write_bytes(make_docx("UNRELATED SOFTWARE CONTENT: compiler reference and generated diagnostics."))
    if options.get("allFiltered"):
        (documents / "handover.docx").write_bytes(make_docx("UNRELATED SOFTWARE CONTENT: compiler reference and generated diagnostics."))
    if options.get("seedProjectLibrary"):
        library = root / "Mollusc"
        library.mkdir(exist_ok=True)
        (library / "RTB meeting.txt").write_text("RTB project: Handover review and next steps", encoding="utf-8")
    if "mode" in options:
        mode = options["mode"]
    if "relatedNotes" in options:
        relate_notes = options["relatedNotes"]
    source = documents / "handover.docx"
    if options.get("excluded"):
        target = documents / "Archive" / "Child"
        target.mkdir(parents=True)
        source.rename(target / source.name)
    if options.get("old"):
        os.utime(source, (time.time() - 8 * 86400,) * 2)
    if options.get("edit"):
        source.write_bytes(make_docx("Edited handover plan"))
    if options.get("invalid"):
        (documents / "broken.docx").write_text("invalid ZIP archive")
    if options.get("missingRoots"):
        filesearch.document_roots = lambda: [root / "container-home" / "Documents"]
    if options.get("configuration"):
        source.unlink()
        (documents / "options.txt").write_text("fullscreen=1\n", encoding="utf-8")
    if options.get("multipleFiles"):
        today = documents / "Today"
        archive = documents / "Archive"
        today.mkdir()
        archive.mkdir()
        source.rename(today / source.name)
        context = archive / "context.docx"
        context.write_bytes(make_docx("Previous handover decisions. Confirm support coverage."))
        os.utime(context, (time.time() - 8 * 86400,) * 2)
    destination = documents / "exports"
    if options.get("unwritable"):
        destination.write_text("A file occupies the destination directory")
    return {"documentRoot": str(documents), "folder": str(destination), "settings": {
        "apps": ["word"], "fileTypes": ["docx"], "excludedFolders": [],
        "recent": True, "skipSeen": False, "hashHistoryVersion": 2, "folder": str(destination),
    }}


def make_docx(text="Handover review and next steps"):
    import io
    from zipfile import ZipFile
    output = io.BytesIO()
    with ZipFile(output, "w") as document:
        document.writestr("word/document.xml", f'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>{text}</w:t></w:r></w:p></w:document>')
    return output.getvalue()


@app.get("/__test__/artifacts")
def artifacts():
    return {"libraryFiles": [str(path.relative_to(root / "Mollusc")) for path in (root / "Mollusc").rglob("*") if path.is_file() and not path.name.startswith(".")], "sources": [path.name for path in documents.glob("*.docx")], "modelRequests": model_requests, "screeningRequests": screening_requests, "staged": [path.name for path in staging.iterdir()], "notes": [
        {"name": path.name, "body": path.read_text(encoding="utf-8")}
        for path in documents.glob("exports/*.txt")
    ]}
