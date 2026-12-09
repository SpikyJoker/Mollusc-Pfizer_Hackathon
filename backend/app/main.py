from contextlib import asynccontextmanager
import json
import asyncio
import os

import httpx
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .filesearch import capabilities
from .file_manager import reveal, creation_metadata
from .inference import OLLAMA_BASE_URL, OLLAMA_MODEL
from .scans import ReviewDecisions, SaveNote, ScanService, ScanSettings, default_history


@asynccontextmanager
async def lifespan(app):
    app.state.scans = ScanService(default_history())
    from .collation import CollationService
    app.state.collations = CollationService()
    expiry_task = asyncio.create_task(app.state.collations.expiry_loop())
    task = None
    from .library import container_backend
    if not container_backend():
        from .library import retention_loop
        task = asyncio.create_task(retention_loop())
    try:
        yield
    finally:
        if task:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
        expiry_task.cancel()
        try:
            await expiry_task
        except asyncio.CancelledError:
            pass
        app.state.collations.close()
        await run_in_threadpool(app.state.scans.close)


app = FastAPI(lifespan=lifespan)

app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "0.0.0.0", "testserver"])
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get(
        "MOLLUSC_UI_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
    ).split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/scan-capabilities")
def get_scan_capabilities():
    return capabilities()


@app.get("/related-notes")
def get_saved_related_notes(request: Request):
    return {"notes": request.app.state.scans.saved_related_notes()}


@app.post("/scans", status_code=202)
def start_scan(settings: ScanSettings, request: Request):
    return {"scanId": request.app.state.scans.start(settings)}


@app.get("/scans/{scan_id}")
def get_scan(scan_id: str, request: Request):
    return request.app.state.scans.snapshot(scan_id)


@app.post("/scans/{scan_id}/cancel", status_code=202)
def cancel_scan(scan_id: str, request: Request):
    return request.app.state.scans.cancel(scan_id)


@app.get("/scans/{scan_id}/results")
def get_results(scan_id: str, request: Request):
    return request.app.state.scans.results(scan_id)


@app.get("/scans/{scan_id}/files/{file_id}/text")
def source_text(scan_id: str, file_id: str, request: Request):
    from fastapi import HTTPException
    with request.app.state.scans.lock:
        job = request.app.state.scans.get(scan_id)
        if file_id in job.file_texts:
            return {"text": job.file_texts[file_id]}
        path = job.file_paths.get(file_id)
    if not path:
        raise HTTPException(404, "Original text is unavailable for this file.")
    from pathlib import Path
    from .inference import extract
    try:
        return {"text": extract(Path(path), Path(path).suffix.lstrip(".").lower())}
    except (OSError, ValueError):
        raise HTTPException(404, "Original text is unavailable for this file.") from None


@app.get("/scans/{scan_id}/files/{file_id}/location")
def file_location(scan_id: str, file_id: str, request: Request):
    with request.app.state.scans.lock:
        job = request.app.state.scans.get(scan_id)
        if file_id not in job.file_paths:
            from fastapi import HTTPException
            raise HTTPException(404, "This item cannot be shown in a folder. It may be stored inside its notes app.")
        return {"path": job.file_paths[file_id]}


@app.post("/scans/{scan_id}/files/{file_id}/reveal")
def reveal_file(scan_id: str, file_id: str, request: Request):
    if request.headers.get("origin") not in os.environ.get(
        "MOLLUSC_UI_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173"
    ).split(","):
        from fastapi import HTTPException
        raise HTTPException(403, "Open files from the local Mollusc interface.")
    return reveal(file_location(scan_id, file_id, request)["path"])


@app.get("/scans/{scan_id}/files/{file_id}/metadata")
def source_metadata(scan_id: str, file_id: str, request: Request):
    for preview in request.app.state.scans.snapshot(scan_id)["files"]:
        if preview["fileId"] == file_id and preview.get("createdAt"):
            return {"createdAt": preview["createdAt"]}
    return creation_metadata(file_location(scan_id, file_id, request)["path"])


@app.post("/scans/{scan_id}/notes/{finding_id}/save")
def save_note(scan_id: str, finding_id: str, note: SaveNote, request: Request):
    return request.app.state.scans.save(scan_id, finding_id, note.title)


@app.post("/scans/{scan_id}/decisions")
def review_findings(scan_id: str, review: ReviewDecisions, request: Request):
    return request.app.state.scans.review(scan_id, review.decisions)


@app.get("/messages")
async def get_initial_message():
    return {"message": "Hello!"}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        async with httpx.AsyncClient(timeout=90, trust_env=False) as client:
            while True:
                message = await websocket.receive_text()
                try:
                    async with client.stream("POST", f"{OLLAMA_BASE_URL}/api/generate", json={
                        "model": OLLAMA_MODEL, "prompt": message, "stream": True,
                        "options": {"temperature": 0},
                    }) as response:
                        response.raise_for_status()
                        async for line in response.aiter_lines():
                            if line:
                                packet = json.loads(line)
                                if packet.get("error"):
                                    raise RuntimeError(packet["error"])
                                if packet.get("response"):
                                    await websocket.send_text(packet["response"])
                except (httpx.HTTPError, ValueError, RuntimeError):
                    await websocket.send_text("Could not get a response from local Ollama.")
                await websocket.send_text("**|||END|||**")
    except WebSocketDisconnect:
        pass


from .library import CompletionChoices, prepare_completion, finish_completion, execute_cleanup, container_backend
from pydantic import BaseModel

class CompletionReceipt(BaseModel):
    token: str
    removed: list[str]

@app.post("/scans/{scan_id}/finish")
def prepare_finish(scan_id: str, choices: CompletionChoices, request: Request):
    plan = prepare_completion(request.app.state.scans, scan_id, choices)
    if not container_backend():
        removed = execute_cleanup(plan)
        return {**plan, **finish_completion(request.app.state.scans, scan_id, plan["token"], removed)}
    return plan

@app.get("/scans/{scan_id}/completion-plan")
def completion_plan(scan_id: str, token: str, request: Request):
    from fastapi import HTTPException
    plan = request.app.state.scans.get(scan_id).completion
    if not plan or plan["token"] != token:
        raise HTTPException(403, "Invalid completion token.")
    return plan

@app.post("/scans/{scan_id}/finish/commit")
def commit_finish(scan_id: str, receipt: CompletionReceipt, request: Request):
    return finish_completion(request.app.state.scans, scan_id, receipt.token, receipt.removed)


from .saved_findings import list_findings, get_finding, delete_finding
from pydantic import Field

class DeleteSavedFinding(BaseModel):
    digest: str = Field(pattern=r"^[a-f0-9]{64}$")

@app.get("/library/findings")
def saved_findings():
    return {"findings": list_findings()}

@app.get("/library/findings/{finding_id}")
def saved_finding(finding_id: str):
    return get_finding(finding_id)

@app.post("/library/findings/{finding_id}/delete")
def delete_saved_finding(finding_id: str, selection: DeleteSavedFinding):
    from fastapi import HTTPException
    if container_backend():
        raise HTTPException(409, "Use the local file helper to recycle a saved finding.")
    return delete_finding(finding_id, selection.digest)


from .collation import CollationService, Question, AnswerSelection

def question_service(request):
    if not hasattr(request.app.state, "collations"):
        request.app.state.collations = CollationService()
    return request.app.state.collations

@app.post("/library/collations/search")
def search_collation(question: Question, request: Request):
    return question_service(request).retrieve(question.question)

@app.get("/library/collations/{search_id}/sources/{source_id}")
def collation_source(search_id: str, source_id: str, request: Request):
    return question_service(request).source_text(search_id, source_id)

@app.post("/library/collations/{search_id}/answer")
def answer_collation(search_id: str, selection: AnswerSelection, request: Request):
    from fastapi import HTTPException
    scans = getattr(request.app.state, "scans", None)
    if scans and any(job.status in {"queued", "running"} for job in scans.jobs.values()):
        raise HTTPException(409, "Wait for the current scan to finish before asking Ollama to collate files.")
    return question_service(request).answer(search_id, selection.sourceIds)

@app.post("/library/collations/{search_id}/cancel")
def cancel_collation(search_id: str, request: Request):
    return question_service(request).cancel(search_id)


class CollationFileSelection(BaseModel):
    sourceIds: list[str] = Field(max_length=6)

class CollationDecision(BaseModel):
    decision: str = Field(pattern="^(confirmed|rejected)$")

@app.get("/library/collations/pending")
def pending_collations(request: Request):
    return {"collations": question_service(request).pending()}

@app.get("/library/collations/{search_id}")
def get_collation(search_id: str, request: Request):
    return question_service(request).entry(search_id)

@app.post("/library/collations/{search_id}/selection")
def select_collation_files(search_id: str, selection: CollationFileSelection, request: Request):
    return question_service(request).select_sources(search_id, selection.sourceIds)

@app.post("/library/collations/{search_id}/undo")
def undo_collation_file(search_id: str, request: Request):
    return question_service(request).undo(search_id)

@app.post("/library/collations/{search_id}/decision")
def decide_collation(search_id: str, decision: CollationDecision, request: Request):
    return question_service(request).decide(search_id, decision.decision)


@app.post("/library/collations/{search_id}/delete")
def delete_pending_collation(search_id: str, request: Request):
    return question_service(request).delete_pending(search_id)
