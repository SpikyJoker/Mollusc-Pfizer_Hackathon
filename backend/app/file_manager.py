"""Reveal scanned documents in the signed-in user's file manager."""
import os
import re
from pathlib import Path
import subprocess
import sys
from datetime import datetime, timezone

from fastapi import HTTPException


def creation_metadata(path):
    try:
        stat = Path(path).stat()
    except OSError:
        raise HTTPException(404, "The source file is no longer available.") from None
    created = getattr(stat, "st_birthtime", stat.st_ctime if sys.platform == "win32" else None)
    return {"createdAt": datetime.fromtimestamp(created, timezone.utc).isoformat() if created is not None else None}


def reveal(path):
    target = Path(path).resolve()
    if not target.is_file():
        raise HTTPException(404, "This file has moved or is no longer available.")
    if sys.platform == "win32":
        subprocess.Popen(["explorer.exe", f"/select,{target}"])
    elif sys.platform == "darwin":
        subprocess.Popen(["open", "-R", str(target)])
    else:
        raise HTTPException(409, "Start the local file-manager helper to show this file on your computer.")
    return {"opened": True}


def host_file(path, preserve_links=False):
    """Map the Docker home mount without allowing paths outside that mount."""
    if match := re.fullmatch(r"/drives/([A-Za-z])/(.*)", path):
        if sys.platform != "win32":
            raise HTTPException(409, "Drive paths require the Windows file-manager helper.")
        root = Path(match[1] + ":/").resolve()
        target = root / match[2]
        resolved = target.resolve()
        if not resolved.is_relative_to(root):
            raise HTTPException(403, "The file is outside the mounted drive.")
        return target if preserve_links else resolved
    from .library import library_root
    mounts = {
        "/library/": library_root(),
        "/host/": Path(os.environ.get("MOLLUSC_HOST_HOME", Path.home())),
        "/distributed-data/": Path(__file__).resolve().parents[2] / "sample-data/distributed files",
        "/sample-data/": Path(os.environ.get("MOLLUSC_SAMPLE_ROOT", Path(__file__).resolve().parents[2] / "sample-data/files")),
    }
    for prefix, directory in mounts.items():
        if not path.startswith(prefix):
            continue
        root = directory.resolve()
        target = root / path.removeprefix(prefix)
        resolved = target.resolve()
        if not resolved.is_relative_to(root):
            raise HTTPException(403, "File is outside the mounted source folder.")
        return target if preserve_links else resolved
    return Path(path)
