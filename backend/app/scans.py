"""Background scan lifecycle, history, and plain-text export."""

import hashlib
import json
import os
import re
import shutil
import sqlite3
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event, RLock
from typing import Literal
from xml.etree.ElementTree import ParseError
from zipfile import BadZipFile

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, Field, ValidationError

from .filesearch import discover, host_path
from .inference import extract, infer
from .relationships import detect_relationships, related_groups
from .synthesis import synthesize_related
from .screening import screen_sources

TERMINAL = {"completed", "cancelled", "failed"}
REVIEW_BUDGET_SECONDS = 90


class FolderExclusion(BaseModel):
    path: str = Field(min_length=1)
    label: str


class ScanSettings(BaseModel):
    apps: list[Literal["word", "notepad", "sticky-notes", "apple-notes"]] = Field(
        min_length=1
    )
    fileTypes: list[Literal["docx", "txt", "md"]] = Field(min_length=1)
    excludedFolders: list[FolderExclusion] = Field(default_factory=list)
    recent: bool = True
    skipSeen: bool = True
    mode: Literal["scan", "collate"] = "scan"
    folder: str = ""


class SaveNote(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class ReviewDecisions(BaseModel):
    decisions: dict[str, Literal["pending", "confirmed", "rejected"]]


class Cancelled(Exception):
    pass


def stable_id(*parts):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, "\0".join(parts)))


@dataclass
class Job:
    settings: ScanSettings
    scan_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    status: str = "queued"
    stage: str | None = None
    percent: int | None = None
    files: list[dict] = field(default_factory=list)
    file_paths: dict[str, str] = field(default_factory=dict)
    file_texts: dict[str, str] = field(default_factory=dict)
    findings: list[dict] = field(default_factory=list)
    relationships: list[dict] = field(default_factory=list)
    decisions: dict[str, str] = field(default_factory=dict)
    warnings: list[str] = field(default_factory=list)
    processed: int = 0
    error: str | None = None
    file_digests: dict[str, str] = field(default_factory=dict)
    export_folder: str | None = None
    completion: dict | None = None
    cancelled: Event = field(default_factory=Event)

    def checkpoint(self):
        if self.cancelled.is_set():
            raise Cancelled


class ScanService:
    def __init__(self, history_path):
        self.history_path = history_path
        self.jobs = {}
        self.lock = RLock()
        self.executor = ThreadPoolExecutor(
            max_workers=1, thread_name_prefix="mollusc-scan"
        )

    def close(self):
        with self.lock:
            for job in self.jobs.values():
                job.cancelled.set()
        self.executor.shutdown(wait=True)

    def start(self, settings):
        with self.lock:
            job = Job(settings)
            self.jobs[job.scan_id] = job
            self.executor.submit(self.run, job)
            return job.scan_id

    def get(self, scan_id):
        try:
            return self.jobs[scan_id]
        except KeyError:
            raise HTTPException(404, "Scan not found.") from None

    def snapshot(self, scan_id):
        with self.lock:
            job = self.get(scan_id)
            return {
                "scanId": job.scan_id,
                "mode": job.settings.mode,
                "status": job.status,
                "stage": job.stage,
                "stagePercent": job.percent,
                "foundCount": sum(item["status"] not in {"filtered", "seen"} for item in job.files),
                "ignoredCount": sum(item["status"] == "seen" for item in job.files),
                "filteredCount": sum(item["status"] == "filtered" for item in job.files),
                "processedCount": job.processed,
                "files": [dict(preview) for preview in job.files if preview["status"] != "seen"],
                "warnings": list(job.warnings),
                "error": job.error,
            }

    def cancel(self, scan_id):
        with self.lock:
            job = self.get(scan_id)
            if job.status not in TERMINAL:
                job.cancelled.set()
                if job.status == "queued":
                    job.status = "cancelled"
            return self.snapshot(scan_id)

    def results(self, scan_id):
        with self.lock:
            job = self.get(scan_id)
            if job.status != "completed":
                raise HTTPException(
                    409, "Results are only available for completed scans."
                )
            findings = self.review_findings(job)
            return {
                "scanId": scan_id,
                "findings": [
                    {
                        **item,
                        "decision": job.decisions.get(item["findingId"], "pending"),
                    }
                    for item in findings
                ],
                "relationships": job.relationships,
            }

    def review_findings(self, job):
        members = {
            identifier
            for item in job.findings
            if item.get("relationshipDetected")
            for identifier in item["memberFindingIds"]
        }
        return [item for item in job.findings if item["findingId"] not in members and not item.get("contextOnly")]

    def review(self, scan_id, decisions):
        with self.lock:
            self.results(scan_id)
            job = self.get(scan_id)
            if job.export_folder:
                raise HTTPException(409, "Saving has started. Finish the file choices before starting another review.")
            known = {item["findingId"] for item in self.review_findings(job)}
            if not set(decisions).issubset(known):
                raise HTTPException(404, "A finding was not found in this scan.")
            with closing(self.history()) as history, history:
                history.execute(
                    "CREATE TABLE IF NOT EXISTS finding_decisions (scan_id TEXT, finding_id TEXT, decision TEXT NOT NULL, PRIMARY KEY(scan_id, finding_id))"
                )
                history.executemany(
                    "INSERT OR REPLACE INTO finding_decisions VALUES (?, ?, ?)",
                    [
                        (scan_id, identifier, decision)
                        for identifier, decision in decisions.items()
                    ],
                )
            job.decisions.update(decisions)
            return {
                "decisions": {
                    item: job.decisions.get(item, "pending") for item in known
                }
            }

    def warn(self, job, message, preview=None):
        with self.lock:
            if preview is not None:
                preview["status"] = "skipped"
            job.warnings.append(message)

    def progress(self, job, stage, percent):
        with self.lock:
            job.stage, job.percent = stage, percent

    def history(self):
        self.history_path.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(self.history_path)
        connection.execute("PRAGMA secure_delete = ON")
        try:
            connection.execute(
                "CREATE TABLE IF NOT EXISTS processed (digest TEXT PRIMARY KEY)"
            )
            connection.execute("CREATE TABLE IF NOT EXISTS history_policy (name TEXT PRIMARY KEY, version INTEGER NOT NULL)")
            if not connection.execute("SELECT 1 FROM history_policy WHERE name = 'reviewed_hashes' AND version = 1").fetchone():
                # Legacy entries were marked before review. Do not skip unreviewed work.
                connection.execute("DELETE FROM processed")
                connection.execute("INSERT OR REPLACE INTO history_policy VALUES ('reviewed_hashes', 1)")
                connection.commit()
        except BaseException:
            connection.close()
            raise
        return connection

    def run(self, job):
        try:
            with self.lock:
                job.checkpoint()
                job.status = "running"
                job.stage = "discover"
            with closing(self.history()) as history:
                with TemporaryDirectory(prefix="mollusc-scan-") as directory:
                    self.scan(job, Path(directory), history)
                with self.lock:
                    job.checkpoint()
                    history.commit()
                    job.status = "completed"
                    job.stage, job.percent = None, 100
        except Exception as exc:
            with self.lock:
                job.status = "cancelled" if job.cancelled.is_set() else "failed"
                job.stage, job.percent = None, None
                if job.status == "failed":
                    job.error = str(exc) or type(exc).__name__

    def scan(self, job, directory, history):
        cutoff = (
            time.time() - 7 * 24 * 60 * 60 if job.settings.recent else float("-inf")
        )
        from .library import library_sources, stored_exclusions
        if job.settings.mode == "collate":
            discovered = library_sources(job.checkpoint)
        else:
            effective = job.settings.model_copy(update={"excludedFolders": [*job.settings.excludedFolders, *[FolderExclusion(path=path, label=path) for path in stored_exclusions(history)]]})
            discovered = discover(effective, lambda message: self.warn(job, message), job.checkpoint, cutoff)
        seen_digests = {row[0] for row in history.execute("SELECT digest FROM processed")} if job.settings.skipSeen and job.settings.mode != "collate" else set()
        def register(source):
            file_id = stable_id(source.app_id, source.key)
            if source.body is not None:
                job.file_texts[file_id] = source.body
            if source.path:
                with self.lock:
                    job.file_paths[file_id] = str(source.path.resolve())
            preview = {
                "fileId": file_id,
                "filename": source.filename,
                "appId": source.app_id,
                "canReveal": source.path is not None,
                "excerpt": None,
                "status": "found",
                "discoverySource": source.history_source or "Folder scan",
                "lastUsedAt": datetime.fromtimestamp(source.last_used, timezone.utc).isoformat() if source.last_used else None,
                "folder": str(source.path.parent)
                if source.path
                else source.folder or source.app_id,
                "modifiedAt": datetime.fromtimestamp(
                    source.modified, timezone.utc
                ).isoformat(),
                "createdAt": datetime.fromtimestamp(
                    source.created, timezone.utc
                ).isoformat()
                if source.created is not None
                else None,
            }
            with self.lock:
                job.files.append(preview)
            try:
                if source.path:
                    with source.path.open("rb") as content:
                        fingerprint = hashlib.file_digest(content, "sha256").hexdigest()
                else:
                    fingerprint = hashlib.sha256((source.body or "").encode("utf-8")).hexdigest()
                with self.lock:
                    job.file_digests[file_id] = fingerprint
                if fingerprint in seen_digests:
                    with self.lock:
                        preview["status"] = "seen"
            except OSError:
                pass
            return preview

        def update(preview, **values):
            with self.lock:
                preview.update(values)

        sources = screen_sources(discovered, register, job.checkpoint, update, lambda message: self.warn(job, message))
        self.progress(job, "check", 0)
        checked = []
        for index, (source, preview) in enumerate(sources, 1):
            job.checkpoint()
            staged = directory / (preview["fileId"] + "." + source.extension)
            try:
                if source.path is not None and source.path.stat().st_size == 0:
                    with self.lock:
                        preview.update(status="skipped", skipReason="Empty file")
                        job.file_texts[preview["fileId"]] = ""
                    self.progress(job, "check", index * 100 // len(sources))
                    continue
                if source.path is None:
                    staged.write_text(source.body, encoding="utf-8", newline="")
                else:
                    shutil.copyfile(source.path, staged)
                with staged.open("rb") as content:
                    digest = hashlib.file_digest(content, "sha256").hexdigest()
                job.file_digests[preview["fileId"]] = digest
                seen = (
                    job.settings.skipSeen and job.settings.mode != "collate"
                    and history.execute(
                        "SELECT 1 FROM processed WHERE digest = ?", (digest,)
                    ).fetchone()
                )
                if seen:
                    with self.lock:
                        preview["status"] = "seen"
                else:
                    original_text = extract(staged, source.extension)
                    text = original_text.strip()
                    with self.lock:
                        job.file_texts[preview["fileId"]] = original_text
                    if text:
                        with self.lock:
                            preview["excerpt"] = " ".join(text.split())[:240]
                    if len(text.split()) > 1500 or len(text) > 12000:
                        with self.lock:
                            preview.update(status="skipped", skipReason="Longer than approximately three pages")
                        self.progress(job, "check", index * 100 // len(sources))
                        continue
                    if not text:
                        with self.lock:
                            preview.update(status="skipped", skipReason="No readable text")
                    else:
                        checked.append((source, preview, digest, text))
            except (OSError, ValueError, KeyError, BadZipFile, ParseError) as exc:
                self.warn(
                    job,
                    f"{source.filename}: could not extract content ({exc}).",
                    preview,
                )
            self.progress(job, "check", index * 100 // len(sources))

        self.progress(job, "organise", 0)
        processed = set()
        results = []
        for index, (source, preview, digest, text) in enumerate(checked, 1):
            job.checkpoint()
            try:
                findings = infer(text, source, job.checkpoint) if text else []
            except ValidationError:
                self.warn(
                    job,
                    f"{source.filename}: the local model returned invalid findings.",
                    preview,
                )
            except httpx.TimeoutException as exc:
                raise RuntimeError(
                    f"Ollama did not respond in time while analysing {source.filename}. "
                    "The model may still be loading or the computer may be short of memory. "
                    "Check Ollama, enable the GPU Compose override if supported, then retry the scan."
                ) from exc
            except httpx.HTTPError as exc:
                raise RuntimeError(
                    f"Could not get findings from local Ollama: {exc}"
                ) from exc
            else:
                processed.add(digest)
                results.extend((preview, finding) for finding in findings)
                with self.lock:
                    preview["status"] = "processed"
                    job.processed += 1
            self.progress(job, "organise", index * 100 // len(checked))

        if job.settings.mode == "scan" and results:
            from .library import matching_context
            for source, text in matching_context([finding for _, finding in results], job.checkpoint):
                file_id = stable_id("library-context", source.key)
                job.file_paths[file_id] = str(source.path)
                job.file_texts[file_id] = text
                preview = {"fileId": file_id, "filename": source.filename, "appId": source.app_id, "folder": str(source.path.parent), "modifiedAt": datetime.fromtimestamp(source.modified, timezone.utc).isoformat(), "createdAt": None, "contextOnly": True}
                try:
                    results.extend((preview, {**finding, "contextOnly": True}) for finding in infer(text, source, job.checkpoint))
                except (httpx.HTTPError, ValueError):
                    self.warn(job, "Some library context could not be analysed.")
        self.progress(job, "prepare_review", 0)
        review_started = time.monotonic()
        def review_checkpoint():
            job.checkpoint()
            if time.monotonic() - review_started >= REVIEW_BUDGET_SECONDS:
                raise RuntimeError("The final AI review time limit was reached")
        for index, (preview, finding) in enumerate(results, 1):
            job.checkpoint()
            job.findings.append(
                {
                    **finding,
                    "findingId": stable_id(
                        preview["fileId"], json.dumps(finding, sort_keys=True)
                    ),
                    "fileId": preview["fileId"],
                    "filename": preview["filename"],
                    "sources": [
                        {
                            key: preview[key]
                            for key in (
                                "fileId",
                                "filename",
                                "appId",
                                "folder",
                                "modifiedAt",
                                "createdAt",
                            )
                        }
                    ],
                }
            )
            self.progress(job, "prepare_review", index * 30 // len(results))
        try:
            from .calendar_duplicates import prefer_calendars
            job.findings = prefer_calendars(job.findings, None, review_checkpoint)
        except RuntimeError as exc:
            job.checkpoint()
            self.warn(job, f"Calendar duplicate checking could not finish; original findings were kept ({exc}).")
        try:
            relationships = detect_relationships(
                job.findings,
                history,
                review_checkpoint,
                lambda percent: self.progress(
                    job, "prepare_review", 30 + percent * 60 // 100
                ),
            )
        except (httpx.HTTPError, ValueError, RuntimeError) as exc:
            job.checkpoint()
            self.warn(
                job,
                f"Related-note detection could not finish; individual findings are available ({exc}).",
            )
        else:
            job.checkpoint()
            job.relationships = relationships
            for link in relationships:
                for note in job.findings:
                    if note["findingId"] in (link["leftId"], link["rightId"]):
                        other = (
                            link["rightId"]
                            if note["findingId"] == link["leftId"]
                            else link["leftId"]
                        )
                        related = note.setdefault("relatedFindingIds", [])
                        if other not in related:
                            related.append(other)
            for members in related_groups(relationships):
                originals = [item for item in job.findings if item["findingId"] in members]
                try:
                    note = synthesize_related(originals, history, review_checkpoint)
                except (httpx.HTTPError, ValueError, RuntimeError) as exc:
                    job.checkpoint()
                    self.warn(job, f"A finding could not be consolidated; originals retained ({exc}).")
                    continue
                sources = {source["fileId"]: source for item in originals for source in item["sources"]}
                first = next(iter(sources.values()))
                note.update(findingId=stable_id(job.scan_id, "synthesis", *members),
                            fileId=first["fileId"], filename=first["filename"], sources=list(sources.values()),
                            memberFindingIds=members, relationshipDetected=True)
                projects = [item.get("project") for item in originals if item.get("project")]
                if projects:
                    note["project"] = projects[0]
                note["contextOnly"] = all(item.get("contextOnly") for item in originals)
                job.findings.append(note)
                history.execute(
                    "CREATE TABLE IF NOT EXISTS related_notes (group_id TEXT PRIMARY KEY, note TEXT NOT NULL)"
                )
                record = {
                    "note": note,
                    "members": [
                        item
                        for item in job.findings
                        if item["findingId"] in members
                    ],
                    "relationships": [
                        link
                        for link in relationships
                        if link["leftId"] in members and link["rightId"] in members
                    ],
                }
                history.execute(
                    "INSERT OR REPLACE INTO related_notes VALUES (?, ?)",
                    (stable_id("related", *members), json.dumps(record)),
                )
        self.progress(job, "prepare_review", 100)
        return processed

    def saved_related_notes(self):
        with self.lock, closing(self.history()) as history:
            if not history.execute(
                "SELECT 1 FROM sqlite_master WHERE name = 'related_notes'"
            ).fetchone():
                return []
            return [
                json.loads(row[0])
                for row in history.execute(
                    "SELECT note FROM related_notes ORDER BY group_id"
                )
            ]

    def save(self, scan_id, finding_id, title):
        results = self.results(scan_id)
        finding = next(
            (
                item
                for item in results["findings"]
                if item["findingId"] == finding_id and item["type"] == "organised_note"
            ),
            None,
        )
        if finding is None:
            raise HTTPException(404, "Organised note not found.")
        if finding.get("decision") != "confirmed":
            raise HTTPException(409, "Confirm this finding before exporting it.")
        configured = self.get(scan_id).settings.folder.strip()
        if not configured:
            raise HTTPException(
                422, "Configure a destination folder before saving a note."
            )

        title = " ".join(title.split())
        filename = (
            re.sub(r'[<>:"/\\|?*\x00-\x1f]', "-", title).strip(" .")[:60].rstrip(" .")
        )
        if not filename:
            raise HTTPException(422, "Choose a title containing a usable filename.")
        if re.fullmatch(
            r"(?i:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])",
            filename.split(".")[0].rstrip(),
        ):
            filename = "_" + filename
        try:
            folder = host_path(configured)
            folder.mkdir(parents=True, exist_ok=True)
            for number in range(1, 1001):
                candidate = folder / (
                    f"{filename}.txt" if number == 1 else f"{filename} ({number}).txt"
                )
                try:
                    output = candidate.open("x", encoding="utf-8")
                except FileExistsError:
                    continue
                try:
                    with output:
                        output.write(f"{title}\n\n{finding['body'].strip()}\n")
                except (OSError, UnicodeError):
                    candidate.unlink(missing_ok=True)
                    raise
                return {"path": str(candidate)}
        except (OSError, ValueError, RuntimeError) as exc:
            raise HTTPException(
                422, f"Could not write to the configured folder: {exc}"
            ) from exc
        raise HTTPException(
            409, "Choose a different title. All available filenames already exist."
        )


def default_history():
    if configured := os.environ.get("MOLLUSC_STATE_DIR"):
        return Path(configured) / "history.sqlite3"
    return Path.home() / ".mollusc" / "history.sqlite3"
