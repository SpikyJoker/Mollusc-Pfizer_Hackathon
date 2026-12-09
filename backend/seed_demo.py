"""Create the fictional Manav demo once, without recreating processed files."""
import argparse
from datetime import datetime, timedelta
import hashlib
import json
import os
import shutil
import uuid
from pathlib import Path


def fingerprint(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def filtering_examples(notes_directory, work_directory, personal_directory):
    return [
        (work_directory.parent / "App preferences/Mollusc demo/Screen preferences.txt",
         "Application display configuration. These are saved software preferences, not personal notes.\nfullscreen=1\nwindow_width=1440\nwindow_height=900\nvsync=true\nrender_scale=1.0\n", "Software configuration: initial AI filtering"),
        (notes_directory.parent / "Reference pile/Mollusc demo/Garden journal.txt",
         "Garden observations: I am keeping notes about the plants on my balcony and how they respond to watering.\n\n" +
         "The basil leaves look healthier near the window. The soil dries faster in the small pot, so I check it before watering. The rosemary needs less water and prefers the sunnier corner.\n\n" * 55,
         "Longer than approximately three pages"),
        (personal_directory.parent / "Unsorted/Mollusc demo/Untitled note.txt", "", "Empty file"),
    ]


def seed_demo(notes_directory, library_directory, state_file, now=None, work_directory=None, personal_directory=None, reset=False):
    notes_directory = Path(notes_directory).resolve()
    library_directory = Path(library_directory).resolve()
    state_file = Path(state_file).resolve()
    work_directory = Path(work_directory).resolve() if work_directory else notes_directory / "Work"
    personal_directory = Path(personal_directory).resolve() if personal_directory else notes_directory / "Personal"
    previous = json.loads(state_file.read_text(encoding="utf-8")) if state_file.exists() else None
    recovered = bool(previous and not (Path(previous["libraryDirectory"]) / ".retention.json").is_file())
    if previous and not reset and not recovered:
        if previous.get("version", 1) < 3:
            examples = filtering_examples(notes_directory, work_directory, personal_directory)
            if any(path.exists() for path, _, _ in examples):
                raise ValueError("New demo filtering paths already contain files; nothing was overwritten.")
            for path, content, _ in examples:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding="utf-8")
                previous["files"].append({"path": str(path), "digest": fingerprint(path)})
                if str(path.parent) not in previous["scanDirectories"]:
                    previous["scanDirectories"].append(str(path.parent))
            previous["version"] = 3
            previous["filterExamples"] = [{"path": str(path), "reason": reason} for path, _, reason in examples]
            temporary = state_file.with_suffix(".tmp")
            temporary.write_text(json.dumps(previous, indent=2), encoding="utf-8")
            temporary.replace(state_file)
            print("Added three filtering examples without resetting the current demo run.")
        return {**previous, "created": False}
    now = now or datetime.now().astimezone()
    run_id = uuid.uuid4().hex[:12]
    library_directory = library_directory / ("run-" + run_id)
    requested = now - timedelta(days=14)
    processed = now - timedelta(days=7)
    folder = library_directory / ("findingset-" + processed.strftime("%Y%m%d-%H%M%S") + "-demo-manav")
    meeting = notes_directory / "Meeting with Manav.txt"
    original = folder / "Originals/Manav pay-rise request.txt"
    finding = folder / "1-Manav pay-rise request.txt"
    work_note = work_directory / "RTB budget notes.txt"
    personal_note = personal_directory / "Bike repair.txt"
    examples = filtering_examples(notes_directory, work_directory, personal_directory)
    paths = (meeting, original, finding, work_note, personal_note, *(path for path, _, _ in examples))
    owned = {str(Path(item["path"]).resolve()): item["digest"] for item in (previous or {}).get("files", [])}
    for path in paths:
        if path.exists() and str(path) not in owned:
            raise ValueError("Demo paths already contain unrecognised files. Nothing was overwritten; choose a different notes directory or seed state.")
    # Preserve edited presets before an explicit reset; previous library runs are kept too.
    for path in paths:
        if path.exists() and fingerprint(path) != owned[str(path)]:
            backup = state_file.parent / "demo-backups" / run_id / path.name
            backup.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, backup)
    manifest = library_directory / ".retention.json"
    records = json.loads(manifest.read_text(encoding="utf-8")) if manifest.exists() else {}
    contents = (
        "Meet Manav tomorrow at midday.\n",
        "Manav asked whether we could review his salary. He would like a pay rise. I have not responded to his request yet.\n",
        "Manav's pay-rise request\n\nManav requested a salary review and a pay rise. His request is still awaiting a response.\n",
        "RTB project: Priya needs the latest supplier quotation before she can approve our budget. Once finance confirms the supplier costs, send Priya the updated budget estimate.\n",
        "The bike's rear brake is rubbing against the wheel. The mechanic said it probably needs the cable tension adjusted rather than new brake pads. Keep this in mind before buying replacement parts.\n",
    )
    contents += tuple(content for _, content, _ in examples)
    for path, content, stamp in zip(paths, contents, (now, requested, processed, now, now, now, now, now)):
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w" if path.exists() else "x", encoding="utf-8", newline="\n") as output:
            output.write(content)
        os.utime(path, (stamp.timestamp(), stamp.timestamp()))
    for path in (original, finding):
        record = {"savedAt": processed.timestamp(), "createdAt": requested.timestamp(), "digest": fingerprint(path)}
        if path == finding:
            record.update(type="organised_note", sourceDigests=[fingerprint(original)])
        records[path.relative_to(library_directory).as_posix()] = record
    temporary = manifest.with_suffix(".demo.tmp")
    temporary.write_text(json.dumps(records, indent=2), encoding="utf-8")
    temporary.replace(manifest)
    result = {"version": 3, "runId": run_id, "createdAt": now.isoformat(), "meetingAt": (now + timedelta(days=1)).replace(hour=12, minute=0, second=0, microsecond=0).isoformat(),
        "requestCreatedAt": requested.isoformat(), "requestProcessedAt": processed.isoformat(),
        "notesDirectory": str(notes_directory), "scanDirectories": [str(notes_directory), str(work_directory), str(personal_directory), *(str(path.parent) for path, _, _ in examples)], "libraryDirectory": str(library_directory),
        "filterExamples": [{"path": str(path), "reason": reason} for path, _, reason in examples],
        "files": [{"path": str(path), "digest": fingerprint(path)} for path in paths]}
    state_file.parent.mkdir(parents=True, exist_ok=True)
    with state_file.with_suffix(".tmp").open("w", encoding="utf-8") as output:
        json.dump(result, output, indent=2)
    state_file.with_suffix(".tmp").replace(state_file)
    return {**result, "created": True, "recovered": recovered}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--notes-directory", required=True)
    parser.add_argument("--library-directory", required=True)
    parser.add_argument("--state-file", required=True)
    parser.add_argument("--work-directory")
    parser.add_argument("--personal-directory")
    parser.add_argument("--reset", action="store_true", help="Prepare a fresh recording run; preserve previous libraries and back up edited presets.")
    options = parser.parse_args()
    result = seed_demo(options.notes_directory, options.library_directory, options.state_file, work_directory=options.work_directory, personal_directory=options.personal_directory, reset=options.reset)
    print("Created Manav demo files." if result["created"] else "Manav demo already seeded; processed or edited files were left alone.")
    print("Current meeting note: " + result["files"][0]["path"])
    print("Library: " + result["libraryDirectory"])
    print("Scan locations: " + ", ".join(result["scanDirectories"]))
    print("Demo meeting: " + result["meetingAt"])


if __name__ == "__main__":
    main()
