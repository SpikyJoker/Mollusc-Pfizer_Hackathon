"""Opt-in real Ollama check for a multipart question, using temporary files only."""
from datetime import datetime, timedelta
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from app.collation import CollationService
from app.library import register_files

with TemporaryDirectory() as directory:
    root = Path(directory)
    os.environ["MOLLUSC_LIBRARY_ROOT"] = str(root / "library")
    meeting = root / "library/findingset-current/Originals/Meeting.txt"
    request = root / "library/findingset-old/Originals/Request.txt"
    meeting.parent.mkdir(parents=True)
    request.parent.mkdir(parents=True)
    meeting.write_text("Meet Casey tomorrow at midday.")
    request.write_text("Casey asked whether we could review his salary. He would like a pay rise. I have not responded to his request yet.")
    now = datetime.now().astimezone()
    register_files([meeting, request], {str(meeting): now.isoformat(), str(request): (now-timedelta(days=14)).isoformat()})
    service = CollationService(root / "history.sqlite3")
    try:
        search = service.retrieve("When am I next meeting with Casey and what about?")
        result = service.answer(search["searchId"], search["selectedIds"])
        print(json.dumps(result, ensure_ascii=False), flush=True)
        assert result["facts"], "Timing fact was lost"
        assert result["assumptions"], "Tentative purpose was lost"
        body = result["finding"]["body"].lower()
        assert "12pm" in body or "midday" in body
        assert (now+timedelta(days=1)).strftime("%d/%m") in body
        assert "salary" in body or "pay rise" in body or "pay-rise" in body
        assert any(word in body for word in ("might", "likely", "could", "may"))
    finally:
        service.close()
