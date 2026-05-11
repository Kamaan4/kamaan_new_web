"""Local shift tracking vs server /agent/config shifts — emits state transitions."""

from __future__ import annotations

import logging
import threading
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable

log = logging.getLogger(__name__)


@dataclass
class ShiftScheduler:
    """Tracks whether current time falls in any assigned shift window."""

    _lock: threading.Lock = threading.Lock()
    _in_shift: bool = False

    def update_from_config(
        self,
        cfg: dict[str, Any] | None,
        on_transition: Callable[[str, dict[str, Any]], None],
    ) -> None:
        shifts = (cfg or {}).get("shifts") if isinstance(cfg, dict) else None
        if not isinstance(shifts, list):
            shifts = []
        now = datetime.now(timezone.utc)
        in_shift = False
        for s in shifts:
            if not isinstance(s, dict):
                continue
            try:
                start = datetime.fromisoformat(str(s.get("startsAt", "")).replace("Z", "+00:00"))
                end = datetime.fromisoformat(str(s.get("endsAt", "")).replace("Z", "+00:00"))
                if start <= now <= end:
                    in_shift = True
                    break
            except (ValueError, TypeError):
                continue

        with self._lock:
            prev = self._in_shift
            self._in_shift = in_shift
        if prev != in_shift:
            payload = {
                "in_shift": in_shift,
                "checked_at": now.isoformat().replace("+00:00", "Z"),
            }
            log.info("shift state -> %s", in_shift)
            try:
                on_transition("shift_state", payload)
            except Exception:
                log.exception("shift transition callback failed")

    @property
    def in_shift(self) -> bool:
        with self._lock:
            return self._in_shift
