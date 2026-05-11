"""Per-user local data paths (Windows-friendly)."""

from __future__ import annotations

import os
import uuid
from pathlib import Path


def data_dir() -> Path:
    base = os.environ.get("LOCALAPPDATA") or os.environ.get("USERPROFILE") or "."
    p = Path(base) / "BillingSystemAgent"
    p.mkdir(parents=True, exist_ok=True)
    return p


def device_id_file() -> Path:
    return data_dir() / "device_id.txt"


def get_or_create_device_id() -> str:
    p = device_id_file()
    if p.exists():
        return p.read_text(encoding="utf-8").strip()
    d = str(uuid.uuid4())
    p.write_text(d, encoding="utf-8")
    return d


def outbox_db_path() -> Path:
    return data_dir() / "outbox.sqlite3"
