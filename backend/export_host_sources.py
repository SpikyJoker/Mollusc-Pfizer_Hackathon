"""Export Windows drive mounts and recent-file metadata for the Docker launcher."""
import argparse
import json
import os
from pathlib import Path

from app.filesearch import local_drive_roots, linked_path
from app.history import recent_files


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True)
    parser.add_argument("--export-directory")
    parser.add_argument("--profile-directory")
    options = parser.parse_args()
    output = Path(options.output).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    roots = [{"hostPath": str(root), "containerPath": "/drives/" + root.drive[0].upper()} for root in local_drive_roots() if root.is_dir()]
    def mapped(path):
        for root in roots:
            try:
                relative = path.relative_to(Path(root["hostPath"]))
                return root["containerPath"] + "/" + relative.as_posix()
            except ValueError:
                continue
        return None
    warnings, files = [], []
    for entry in recent_files(warnings.append, lambda: None):
        path = entry.path
        if linked_path(path) or any(linked_path(parent) for parent in path.parents):
            continue
        target = mapped(path)
        if not target:
            continue
        try:
            stat = path.stat()
            if not path.is_file():
                continue
        except OSError:
            continue
        aliases = []
        try:
            aliases.append("/host/" + path.relative_to(Path(options.profile_directory) if options.profile_directory else Path.home()).as_posix())
        except ValueError:
            pass
        files.append({"path": target, "aliases": aliases, "appId": entry.app_id, "origin": entry.origin,
                      "lastUsed": entry.last_used, "created": getattr(stat, "st_birthtime", stat.st_ctime)})
    export_directory = Path(options.export_directory or os.environ.get("MOLLUSC_EXPORT_DIR", str(Path(__file__).resolve().parents[1] / "exports"))).resolve()
    manifest = {"roots": roots, "files": files, "excludedPaths": [target] if (target := mapped(export_directory)) else [], "warnings": warnings}
    temporary = output.with_suffix(".tmp")
    temporary.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    temporary.replace(output)
    print(f"Prepared {len(roots)} drive mounts and {len(files)} recent-file records.")


if __name__ == "__main__":
    main()
