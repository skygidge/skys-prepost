"""Owner-reviewed offline artifact lock. No network or package manager."""
import hashlib
import os
from pathlib import Path
import re
import shutil
import tempfile

FF = "https://github.com/FFmpeg/FFmpeg"
VLM = "https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF"
ORIGINS = {
    "ffmpeg": FF, "ffprobe": FF,
    "whisper-cli": "https://github.com/ggml-org/whisper.cpp",
    "whisper-model": "https://huggingface.co/ggerganov/whisper.cpp",
    "llama-mtmd-cli": "https://github.com/ggml-org/llama.cpp",
    "model": VLM, "projector": VLM,
}
PROGRAMS = {"ffmpeg", "ffprobe", "whisper-cli", "llama-mtmd-cli"}
WHISPER = (1533774781, "cc37e93478338ec7700281a7ac30a10128929eb8f427dda2e865faa8f6da4356")


def validate(lock):
    if not isinstance(lock, dict):
        raise ValueError("Expected a reviewed artifact lock object")
    for name, row in lock.items():
        if name not in ORIGINS or not isinstance(row, dict) or set(row) != {
            "source", "publisher", "revision", "sha256", "size"
        }:
            raise ValueError("Unrecognized lock entry or fields")
        if (row["publisher"] != ORIGINS[name]
                or not re.fullmatch("[a-f0-9]{40}", str(row["revision"]))
                or not re.fullmatch("[a-f0-9]{64}", str(row["sha256"]))
                or type(row["size"]) is not int or row["size"] <= 0
                or not isinstance(row["source"], str) or not Path(row["source"]).is_absolute()
                or row["source"].startswith("//")):
            raise ValueError(f"Untrusted publisher, revision, integrity or source for {name}")
        if name == "whisper-model" and (row["size"], row["sha256"]) != WHISPER:
            raise ValueError("Expected the approved full-precision medium.en Whisper model")
    for left, right in [("model", "projector"), ("ffmpeg", "ffprobe")]:
        if left in lock and right in lock and lock[left]["revision"] != lock[right]["revision"]:
            raise ValueError(f"{left} and {right} must come from the same revision")
    return lock


def verified(path, row):
    if path.is_symlink() or not path.is_file() or path.stat().st_size != row["size"]:
        raise ValueError(f"Missing file or size integrity mismatch: {path.name}")
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != row["sha256"]:
        raise ValueError(f"SHA-256 integrity mismatch: {path.name}")
    return path


def asset(name, lock, kit):
    if name not in lock:
        raise ValueError(f"Missing dependency {name}; see setup/manual")
    path = verified(kit/name, lock[name])
    if name in PROGRAMS and not os.access(path, os.X_OK):
        raise ValueError(f"Missing execute permission for {name}")
    return path


def setup(lock, kit):
    validate(lock)
    if kit.is_symlink() or not kit.parent.is_dir():
        raise ValueError("Choose a local kit in an existing parent directory")
    folder = kit if kit.is_dir() else kit.parent
    free = shutil.disk_usage(folder).free
    print(f"Free disk: {free} bytes free. Requires read permission on local source files,"
          f" write permission on {folder} ({os.access(folder, os.W_OK)}); no sudo or network.")
    print("ffprobe inspects streams; ffmpeg samples frames and decodes audio; whisper-cli and"
          " whisper-model transcribe English audio only when present. llama-mtmd-cli uses"
          " model and projector together to read images and answer your questions locally.")
    if not lock:
        for name, publisher in ORIGINS.items():
            size = WHISPER[0] if name == "whisper-model" else "unknown"
            print(f"{name}: publisher {publisher}, source/version not yet locked, size {size}"
                  f" bytes, destination {kit/name}")
        print("Install selected is disabled without an approved lock. Nothing will be downloaded.")
        if input("manual / cancel [cancel]: ").strip().lower() == "manual":
            print("See OWNER.md for offline kit preparation and publisher verification.")
        return
    for name, row in lock.items():
        print(f"{name}: {row['size']} bytes; publisher {row['publisher']} @ {row['revision']};"
              f" source {row['source']}; destination {kit/name}; SHA-256 {row['sha256']}")
    print("Install only copies selected verified local artifacts; nothing will be downloaded.")
    choice = input("install selected / manual / cancel [cancel]: ").strip().lower()
    if choice == "manual":
        print("See OWNER.md. Place verified files under the displayed destination names, then run.")
        return
    if choice != "install selected":
        return
    names = list(dict.fromkeys(input("Space-separated component names (blank cancels): ").split()))
    if not names:
        return
    if any(n not in lock for n in names) or sum(lock[n]["size"] for n in names) > free:
        raise ValueError("Unknown component or insufficient free disk")
    for n in names:
        if os.path.lexists(kit/n):
            raise ValueError(f"Destination exists: {n}; nothing overwritten")
        verified(Path(lock[n]["source"]), lock[n])
    if input("Type COPY to install exactly " + ", ".join(names) + ": ") != "COPY":
        return
    kit.mkdir(mode=0o700, exist_ok=True)
    for n in names:
        with tempfile.NamedTemporaryFile(dir=kit) as stage:
            with Path(lock[n]["source"]).open("rb") as src:
                shutil.copyfileobj(src, stage)
            stage.flush()
            verified(Path(stage.name), lock[n])
            os.fchmod(stage.fileno(), 0o500 if n in PROGRAMS else 0o400)
            os.link(stage.name, kit/n)  # exclusive publication; never replace
            print(f"Copied and verified: {n}")
