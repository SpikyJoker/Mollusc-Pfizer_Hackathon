"""Loopback-only desktop companion for a containerised Mollusc backend."""
import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .file_manager import host_file, reveal, creation_metadata

app = FastAPI()
origins = [f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (3000, 5173)]
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["POST"], allow_headers=["Content-Type"])


@app.post("/scans/{scan_id}/files/{file_id}/reveal")
def reveal_scanned_file(scan_id: str, file_id: str, request: Request):
    return reveal(resolve_scanned_path(scan_id, file_id, request))


@app.post("/scans/{scan_id}/files/{file_id}/metadata")
def file_metadata(scan_id: str, file_id: str, request: Request):
    return creation_metadata(resolve_scanned_path(scan_id, file_id, request))


def resolve_scanned_path(scan_id, file_id, request):
    if request.headers.get("origin") not in origins:
        raise HTTPException(403, "Open files from the local Mollusc interface.")
    # Only accept IDs. The backend supplies the original scanned path.
    from uuid import UUID
    try:
        UUID(scan_id)
        UUID(file_id)
    except ValueError:
        raise HTTPException(422, "Invalid scan or file identifier.") from None
    try:
        response = httpx.get(f"http://127.0.0.1:8177/scans/{scan_id}/files/{file_id}/location", trust_env=False, timeout=5)
        if response.status_code != 200:
            raise HTTPException(response.status_code, response.json().get("detail", "File unavailable."))
        return host_file(response.json()["path"])
    except httpx.HTTPError:
        raise HTTPException(503, "The local backend is unavailable.") from None


from pydantic import BaseModel

class CleanupToken(BaseModel):
    token: str

@app.post("/scans/{scan_id}/cleanup")
def cleanup_scanned_files(scan_id: str, token: CleanupToken, request: Request):
    if request.headers.get("origin") not in origins:
        raise HTTPException(403, "Finish from the local Mollusc interface.")
    from uuid import UUID
    try:
        UUID(scan_id)
        UUID(token.token)
    except ValueError:
        raise HTTPException(422, "Invalid completion identifier.") from None
    from .library import execute_cleanup
    with httpx.Client(trust_env=False, timeout=10) as client:
        response = client.get(f"http://127.0.0.1:8177/scans/{scan_id}/completion-plan", params={"token": token.token})
        if response.status_code != 200:
            raise HTTPException(response.status_code, "The completion plan is unavailable.")
        plan = response.json()
        removed = execute_cleanup(plan, lambda value: host_file(value, preserve_links=True))
        committed = client.post(f"http://127.0.0.1:8177/scans/{scan_id}/finish/commit", json={"token": token.token, "removed": removed})
        if committed.status_code != 200:
            raise HTTPException(committed.status_code, "Cleanup finished, but recording it failed. Retry to complete.")
        return committed.json()

# Run retention on startup and hourly while the desktop companion is running.
import asyncio
from contextlib import asynccontextmanager

@asynccontextmanager
async def companion_lifespan(app):
    from .library import retention_loop
    task = asyncio.create_task(retention_loop())
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass

app.router.lifespan_context = companion_lifespan


from pydantic import Field

class DeleteSavedFinding(BaseModel):
    digest: str = Field(pattern=r"^[a-f0-9]{64}$")

@app.post("/library/findings/{finding_id}/delete")
def recycle_saved_finding(finding_id: str, selection: DeleteSavedFinding, request: Request):
    if request.headers.get("origin") not in origins:
        raise HTTPException(403, "Delete findings from the local Mollusc interface.")
    from .saved_findings import delete_finding
    return delete_finding(finding_id, selection.digest)
