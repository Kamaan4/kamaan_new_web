"""SQLite-backed queue for agent payloads when offline."""

from __future__ import annotations

import json
import logging
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any

log = logging.getLogger(__name__)


class Outbox:
    def __init__(self, db_path: Path) -> None:
        self._path = db_path
        self._lock = threading.Lock()
        self._init_db()

    def _init_db(self) -> None:
        with sqlite3.connect(self._path) as cx:
            cx.execute(
                """
                CREATE TABLE IF NOT EXISTS outbox (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  kind TEXT NOT NULL,
                  body TEXT NOT NULL,
                  attempts INTEGER NOT NULL DEFAULT 0,
                  last_error TEXT,
                  created_at REAL NOT NULL
                )
                """
            )
            cx.commit()

    def enqueue(self, kind: str, body: dict[str, Any]) -> None:
        payload = json.dumps(body, separators=(",", ":"))
        now = time.time()
        with self._lock, sqlite3.connect(self._path) as cx:
            cx.execute(
                "INSERT INTO outbox (kind, body, created_at) VALUES (?, ?, ?)",
                (kind, payload, now),
            )
            cx.commit()

    def peek_batch(self, limit: int = 20) -> list[tuple[int, str, str]]:
        with self._lock, sqlite3.connect(self._path) as cx:
            cur = cx.execute(
                "SELECT id, kind, body FROM outbox ORDER BY id ASC LIMIT ?",
                (limit,),
            )
            return [(int(r[0]), str(r[1]), str(r[2])) for r in cur.fetchall()]

    def delete(self, row_id: int) -> None:
        with self._lock, sqlite3.connect(self._path) as cx:
            cx.execute("DELETE FROM outbox WHERE id = ?", (row_id,))
            cx.commit()

    def mark_fail(self, row_id: int, err: str) -> None:
        with self._lock, sqlite3.connect(self._path) as cx:
            cx.execute(
                """
                UPDATE outbox SET attempts = attempts + 1, last_error = ?
                WHERE id = ?
                """,
                (err[:500], row_id),
            )
            cx.commit()
