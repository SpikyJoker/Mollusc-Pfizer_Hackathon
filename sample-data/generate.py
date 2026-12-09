"""Generate fictional Mollusc scan inputs with reproducible modification dates."""
import argparse
from datetime import date, datetime, time, timedelta
import json
import os
from pathlib import Path
from zoneinfo import ZoneInfo


def generate(reference: date):
    root = Path(__file__).resolve().parent
    files = root / "files"
    def day(offset):
        return (reference + timedelta(days=offset)).isoformat()

    records = [
        ("Harbor/Current/Release planning.md", 0, "utf-8", "notes and event", f"""# Harbor release planning
Fictional demonstration project. All people and organisations in this dataset are invented.

Harbor release readiness review
Date: {day(1)}
Time: 10:00 to 10:45
Time zone: Europe/London
Location: Cedar room
Participants: Maya Patel, Owen Brooks
Purpose: Review the launch checklist and the unresolved export issue.

Maya Patel must confirm the support rota before the readiness review.
Owen Brooks must check whether the CSV export preserves accented characters.
The rollout remains blocked until both checks are complete.
"""),
        ("Harbor/Current/Support handover.txt", 0, "utf-8", "notes", """Harbor support handover
Maya Patel owns the support rota. The afternoon support shift still has no assigned owner.
Owen Brooks is investigating accented characters in CSV exports.
Ask the rollout coordinator to hold the announcement until the export check passes.
The customer-facing help page needs a screenshot of the revised export menu.
"""),
        ("Harbor/Current/Customer feedback – café.md", -1, "utf-8", "notes", """# Harbor export feedback
The fictional café customer Café Lumière reported that a CSV export changed the name José to Jos?.
The preview inside Harbor displayed José correctly. The issue appeared only after export.
Reproduce the issue with accented names before approving the rollout.
No customer meeting or appointment has been booked.
"""),
        ("Harbor/Archive/Original rollout decision.md", -14, "utf-8", "older context notes", """# Harbor original rollout decision
The team agreed to roll out Harbor in two stages: internal users first, then invited customers.
The customer announcement depends on reliable CSV exports and a confirmed support rota.
Maya Patel owns support readiness. Owen Brooks owns export verification.
This is a decision record, not a scheduled meeting.
"""),
        ("Harbor/Archive/Export investigation.txt", -30, "utf-8", "older context notes", """Harbor export investigation
The earlier export issue affected non-ASCII customer names. Plain ASCII names exported correctly.
The proposed fix was to use UTF-8 consistently through the export pipeline.
Before closing the issue, test accented characters and compare the downloaded CSV with the on-screen preview.
"""),
        ("Operations/Workspace walkthrough.txt", 0, "utf-8", "event", f"""Workspace accessibility walkthrough
Date: {day(0)}
Start: 15:00
End: 15:30
Time zone: Europe/London
Location: Elm room
Participants: Aisha Morgan, Leo Chen
Purpose: Check keyboard navigation and readable signage in the fictional office.
"""),
        ("Operations/Equipment collection.md", -2, "utf-8", "incomplete event timing", f"""# Equipment collection
Equipment collection appointment
Date: {day(3)}
Location: Reception desk
Participant: Leo Chen
The appointment time has not been agreed. Do not assume a start time or duration.
"""),
        ("Operations/Training follow-up.txt", -3, "utf-16", "notes; UTF-16 input", """Training follow-up
Aisha Morgan must update the onboarding checklist with the new keyboard shortcuts.
Leo Chen must add a large-print version of the quick-start guide.
The next training session has not been scheduled.
"""),
        ("People/Induction session.md", 0, "utf-8", "event", f"""# Induction session
New starter induction
Date: {day(5)}
Start: 09:30
End: 10:15
Time zone: Europe/London
Location: Maple room
Participants: Nina Reed, Aisha Morgan
Purpose: Introduce the fictional team and explain where to find the onboarding checklist.
"""),
        ("People/Archive/Onboarding lessons.md", -10, "utf-8", "older context notes", """# Onboarding lessons
The previous induction lacked a clear route to the onboarding checklist.
New starters asked for an accessible quick-start guide and a named support contact.
Aisha Morgan agreed to own the revised onboarding material.
"""),
        ("No findings/options.txt", 0, "utf-8", "no findings: configuration", "fullscreen=1\nrender_distance=12\nsound_volume=0.7\n"),
        ("No findings/editor-settings.md", 0, "utf-8", "no findings: configuration", "editor.fontSize=14\neditor.wordWrap=true\nfiles.encoding=utf8\n"),
        ("No findings/diagnostics.txt", 0, "utf-8", "no findings: technical log", "DEBUG cache_init elapsed_ms=4\nINFO worker_id=2 status=idle\nDEBUG checksum=7a91 count=0\n"),
        ("No findings/empty.txt", 0, "utf-8", "no findings: empty", ""),
    ]
    manifest = []
    for relative, age, encoding, purpose, content in records:
        path = files / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding=encoding, newline="")
        modified = datetime.combine(reference + timedelta(days=age), time(9), ZoneInfo("Europe/London"))
        os.utime(path, (modified.timestamp(), modified.timestamp()))
        manifest.append({"file": relative, "modifiedAt": modified.isoformat(), "encoding": encoding, "purpose": purpose})
    (root / "manifest.json").write_text(json.dumps({"referenceDate": reference.isoformat(), "files": manifest}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Created {len(records)} fictional files in {files}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--date", type=date.fromisoformat, default=datetime.now(ZoneInfo("Europe/London")).date())
    generate(parser.parse_args().date)
