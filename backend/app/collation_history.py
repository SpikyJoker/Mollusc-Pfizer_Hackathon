"""Three-day pending workflows, stored separately from accepted library findings."""
import asyncio
import json
import sqlite3
import time
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from fastapi import HTTPException

from .library import library_root, finding_text, clean_name, register_files
from .collation_wording import readable_prose, readable_finding

PENDING_SECONDS = 3 * 24 * 60 * 60


class CollationHistory:
    def init_history(self, state_path):
        if state_path is None:
            from .scans import default_history
            state_path = default_history()
        self.state_path = Path(state_path)
        with closing(self.history_db()) as db, db:
            rows = db.execute("SELECT id, payload FROM pending_collations").fetchall()
            for identifier, payload in rows:
                record = json.loads(payload)
                if record.get("stage") == "processing":
                    record["stage"] = "files"
                    db.execute("UPDATE pending_collations SET payload = ? WHERE id = ?", (json.dumps(record), identifier))
        self.purge_expired()

    def history_db(self):
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        db = sqlite3.connect(self.state_path, timeout=10)
        db.execute("PRAGMA secure_delete = ON")
        db.execute("CREATE TABLE IF NOT EXISTS pending_collations (id TEXT PRIMARY KEY, created REAL NOT NULL, payload TEXT NOT NULL)")
        db.execute("CREATE TABLE IF NOT EXISTS collation_receipts (id TEXT PRIMARY KEY, created REAL NOT NULL, decision TEXT NOT NULL, path TEXT)")
        return db

    def purge_expired(self):
        cutoff = time.time() - PENDING_SECONDS
        with self.lock, closing(self.history_db()) as db, db:
            db.execute("DELETE FROM pending_collations WHERE created <= ?", (cutoff,))
            db.execute("DELETE FROM collation_receipts WHERE created <= ?", (cutoff,))
            for key, session in list(self.sessions.items()):
                if session.created <= cutoff:
                    session.cancelled.set()
                    self.sessions.pop(key, None)

    async def expiry_loop(self):
        while True:
            await asyncio.to_thread(self.purge_expired)
            await asyncio.sleep(3600)

    def persist(self, identifier, session):
        record = {"question": session.question, "documents": {key: {name: str(value) if name == "path" else value for name, value in doc.items() if name != "counts"} for key, doc in session.documents.items()},
                  "selectedIds": session.selected_ids, "removed": session.removed, "stage": session.stage,
                  "answer": session.answer_result, "finding": session.finding, "sourceCreatedAt": session.source_created_at}
        with self.lock, closing(self.history_db()) as db, db:
            if db.execute("SELECT 1 FROM collation_receipts WHERE id = ?", (identifier,)).fetchone():
                return
            db.execute("INSERT OR REPLACE INTO pending_collations VALUES (?, ?, ?)", (identifier, session.created, json.dumps(record)))

    def restore(self, identifier):
        from .collation import SearchSession
        with closing(self.history_db()) as db:
            row = db.execute("SELECT created, payload FROM pending_collations WHERE id = ? AND created > ?", (identifier, time.time() - PENDING_SECONDS)).fetchone()
        if not row:
            return None
        value = json.loads(row[1])
        for doc in value["documents"].values():
            doc["path"] = Path(doc["path"])
            doc["stamp"] = tuple(doc["stamp"])
        session = SearchSession(value["question"], value["documents"], created=row[0])
        session.selected_ids = value["selectedIds"]
        session.removed = value["removed"]
        session.stage = value["stage"]
        session.answer_result = value["answer"]
        session.finding = readable_finding(value["finding"])
        session.source_created_at = value.get("sourceCreatedAt")
        return session

    def entry(self, identifier):
        session = self.get(identifier)
        if session.stage == "files" and not getattr(session, "coverage_checked", False):
            from .saved_findings import read_records
            redundant = self.redundant_candidates(list(session.documents.values()), read_records())
            session.coverage_checked = True
            if redundant:
                session.documents = {key: doc for key, doc in session.documents.items() if key not in redundant}
                session.selected_ids = [key for key in session.selected_ids if key not in redundant]
                session.removed = [key for key in session.removed if key not in redundant]
                self.persist(identifier, session)
        return {"searchId": identifier, "question": session.question, "sources": [self.preview(doc) for doc in session.documents.values()],
                "selectedIds": session.selected_ids, "canUndo": bool(session.removed), "stage": session.stage,
                "answer": session.answer_result, "finding": readable_finding(session.finding), "sourceCreatedAt": session.source_created_at,
                "createdAt": datetime.fromtimestamp(session.created, timezone.utc).isoformat(),
                "expiresAt": datetime.fromtimestamp(session.created + PENDING_SECONDS, timezone.utc).isoformat()}

    def pending(self):
        self.purge_expired()
        with closing(self.history_db()) as db:
            rows = db.execute("SELECT id, created, payload FROM pending_collations ORDER BY created DESC").fetchall()
        return [{"searchId": key, "question": json.loads(payload)["question"], "stage": json.loads(payload)["stage"],
                 "createdAt": datetime.fromtimestamp(created, timezone.utc).isoformat(),
                 "expiresAt": datetime.fromtimestamp(created + PENDING_SECONDS, timezone.utc).isoformat()} for key, created, payload in rows]

    def select_sources(self, identifier, source_ids):
        with self.lock:
            session = self.get(identifier)
            if session.stage == "processing":
                raise HTTPException(409, "Wait for processing to finish or stop it before changing files.")
            if len(set(source_ids)) != len(source_ids) or any(key not in session.documents for key in source_ids):
                raise HTTPException(422, "Choose only files from this collation.")
            session.removed.extend(key for key in session.selected_ids if key not in source_ids)
            session.removed = [key for key in session.removed if key not in source_ids]
            session.selected_ids = source_ids
            session.answer_result = session.finding = None
            session.stage = "files"
            session.cancelled.clear()
            self.persist(identifier, session)
            return self.entry(identifier)

    def delete_pending(self, identifier):
        with self.lock, closing(self.history_db()) as db, db:
            receipt = db.execute("SELECT decision FROM collation_receipts WHERE id = ?", (identifier,)).fetchone()
            if receipt:
                if receipt[0] == "deleted":
                    return {"deleted": True}
                raise HTTPException(404, "This collation is no longer pending.")
            session = self.get(identifier)
            session.cancelled.set()
            db.execute("INSERT INTO collation_receipts VALUES (?, ?, 'deleted', NULL)", (identifier, time.time()))
            db.execute("DELETE FROM pending_collations WHERE id = ?", (identifier,))
            self.sessions.pop(identifier, None)
            return {"deleted": True}

    def undo(self, identifier):
        with self.lock:
            session = self.get(identifier)
            if session.stage == "processing":
                raise HTTPException(409, "Stop processing before undoing file choices.")
            if session.removed:
                key = session.removed.pop()
                selected = set(session.selected_ids + [key])
                session.selected_ids = [key for key in session.documents if key in selected]
                session.answer_result = session.finding = None
                session.stage = "files"
                self.persist(identifier, session)
            return self.entry(identifier)

    def make_finding(self, identifier, session, answer):
        facts = "\n\n".join(claim["statement"] for claim in answer["facts"])
        assumptions = "\n\n".join(claim["statement"] for claim in answer["assumptions"])
        body = "\n\n".join(part for part in (facts, assumptions) if part)
        if body and answer.get("missingAgenda"):
            body += " The selected files do not say what the meeting is about."
        if not body:
            return None, None
        common = {"findingId": identifier, "fileId": identifier, "filename": "Collated finding.txt", "sources": [], "collated": True}
        title = answer.get("title") or session.question.rstrip("? .")[:100]
        created = next((session.documents[key].get("createdAt") for key in session.selected_ids if session.documents[key].get("createdAt")), None)
        return {**common, "type": "organised_note", "body": readable_prose(body), "suggestedTitles": [readable_prose(title), "Collated finding", session.question[:100]], "suggestedTags": [], "decision": "pending"}, created

    def decide(self, identifier, decision):
        with self.lock, closing(self.history_db()) as db:
            previous = db.execute("SELECT decision, path FROM collation_receipts WHERE id = ?", (identifier,)).fetchone()
            if previous:
                if previous[0] != decision:
                    raise HTTPException(409, "This collation has already been decided.")
                return {"decision": previous[0], "path": previous[1]}
            session = self.get(identifier)
            if session.stage != "review" or (decision == "confirmed" and not session.finding):
                raise HTTPException(409, "Generate and review a supported finding first.")
            session.finding = readable_finding(session.finding)
            path = None
            if decision == "confirmed":
                title = session.finding.get("title") or session.finding["suggestedTitles"][0]
                folder = library_root() / ("findingset-" + datetime.fromtimestamp(session.created).strftime("%Y%m%d-%H%M%S") + "-" + identifier[:8])
                folder.mkdir(parents=True, exist_ok=True)
                path = folder / ("1-" + clean_name(title) + ".txt")
                path.write_text(finding_text(readable_finding(session.finding)), encoding="utf-8")
                cited = {citation["sourceId"] for claim in (session.answer_result or {}).get("facts", []) + (session.answer_result or {}).get("assumptions", []) for citation in claim["citations"]}
                source_digests = sorted({session.documents[key]["digest"] for key in cited}) if cited and all(session.documents.get(key, {}).get("digest") for key in cited) else []
                register_files([path], {str(path): session.source_created_at}, {str(path): {"type": session.finding["type"], "collated": True, "sourceDigests": source_digests}})
            with db:
                db.execute("INSERT INTO collation_receipts VALUES (?, ?, ?, ?)", (identifier, time.time(), decision, str(path) if path else None))
                db.execute("DELETE FROM pending_collations WHERE id = ?", (identifier,))
            self.sessions.pop(identifier, None)
            return {"decision": decision, "path": str(path) if path else None}
