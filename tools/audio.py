"""Keeps the recorded speech outside git: one archive per language, stored in GitHub Releases.

`content/audio.json` says which archive belongs to this version of the texts. Its name contains its
checksum, so an archive is never replaced: old versions of the app keep finding theirs.

    python3 tools/audio.py fetch     # download what is missing; the Docker build does it too
    python3 tools/audio.py pack      # after tools/record_speech.py: make archives, update audio.json
    gh release upload audio .audio/* # then publish the new ones, before the pull request

Needs only Python: no packages, and no sign-in to download.
"""

import hashlib
import io
import json
import re
import shutil
import sys
import tarfile
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content"
PACKS = CONTENT / "audio.json"
OUT = ROOT / ".audio"
SOURCE = "https://github.com/l1ghbe/langlify/releases/download/audio"
RECORDING = re.compile(r"[0-9a-f]{20}\.m4a")
# Tells which archive the folder was filled from.
MARK = "pack.txt"


def download(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as response:
                return response.read()
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2**attempt)


def fetch():
    for language, checksum in json.loads(PACKS.read_text()).items():
        folder = CONTENT / language / "audio"
        mark = folder / MARK
        if mark.exists() and mark.read_text() == checksum:
            continue
        data = download(f"{SOURCE}/{language}-{checksum}.tar")
        if hashlib.sha256(data).hexdigest() != checksum:
            raise SystemExit(f"{language}: the archive is not the one named in {PACKS.name}")
        shutil.rmtree(folder, ignore_errors=True)
        folder.mkdir(parents=True)
        with tarfile.open(fileobj=io.BytesIO(data)) as archive:
            for item in archive:
                if not (item.isfile() and RECORDING.fullmatch(item.name)):
                    raise SystemExit(f"{language}: unexpected file {item.name!r}")
                (folder / item.name).write_bytes(archive.extractfile(item).read())
        mark.write_text(checksum)
        print(f"{language}: {len(list(folder.glob('*.m4a')))} recordings")


def pack():
    """The same recordings always give the same archive: no dates and no owners inside."""
    OUT.mkdir(exist_ok=True)
    known = json.loads(PACKS.read_text()) if PACKS.exists() else {}
    for folder in sorted(CONTENT.glob("*/audio")):
        language = folder.parent.name
        data = io.BytesIO()
        with tarfile.open(fileobj=data, mode="w", format=tarfile.USTAR_FORMAT) as archive:
            for path in sorted(folder.glob("*.m4a")):
                item = tarfile.TarInfo(path.name)
                item.size = path.stat().st_size
                archive.addfile(item, io.BytesIO(path.read_bytes()))
        checksum = hashlib.sha256(data.getvalue()).hexdigest()
        (folder / MARK).write_text(checksum)
        if known.get(language) != checksum:
            known[language] = checksum
            (OUT / f"{language}-{checksum}.tar").write_bytes(data.getvalue())
            print(f"{language}: new archive, {len(data.getvalue()) // 1_000_000} MB")
    PACKS.write_text(json.dumps(known, indent=2, sort_keys=True) + "\n")


if __name__ == "__main__":
    {"fetch": fetch, "pack": pack}[sys.argv[1]]()
