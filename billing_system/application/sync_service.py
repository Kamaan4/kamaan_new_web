"""Background heartbeat, stats_window flush, and outbox replay."""

from __future__ import annotations

import json
import logging
import platform
import threading
import time
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

import agent_client
import config
import token_store
from outbox import Outbox

if TYPE_CHECKING:
    from stats_store import StatsStore
    from shift_scheduler import ShiftScheduler

log = logging.getLogger(__name__)


def _iso_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class SyncService:
    def __init__(
        self,
        store: StatsStore,
        outbox: Outbox,
        stop_event: threading.Event,
        shift_scheduler: ShiftScheduler | None = None,
    ) -> None:
        self._store = store
        self._outbox = outbox
        self._stop = stop_event
        self._shift = shift_scheduler
        self._last_config: dict[str, Any] | None = None
        self._last_screenshot_at = 0.0
        self._last_upload_duration = 0.0

    def _machine_name(self) -> str:
        return platform.node() or "unknown"

    def _flush_outbox(self, token: str) -> None:
        for oid, kind, body in self._outbox.peek_batch(25):
            try:
                data = json.loads(body)
                if kind == "activity":
                    ok = agent_client.post_activity(
                        token,
                        str(data.get("type", "unknown")),
                        payload=data.get("payload"),
                        started_at=data.get("startedAt"),
                        ended_at=data.get("endedAt"),
                    )
                    if ok:
                        self._outbox.delete(oid)
                    else:
                        self._outbox.mark_fail(oid, "post_activity failed")
                else:
                    self._outbox.delete(oid)
            except Exception as e:
                self._outbox.mark_fail(oid, str(e))

    def _maybe_screenshot(self, token: str) -> None:
        cfg = self._last_config or {}
        interval_min = float(cfg.get("screenshotIntervalMinutes") or 10)
        if config.ECO_MODE:
            interval_min *= 1.5
        if self._last_upload_duration > 45:
            interval_min *= 1.25
        interval_s = max(60.0, interval_min * 60.0)
        now = time.monotonic()
        if now - self._last_screenshot_at < interval_s:
            return
        if self._shift and not self._shift.in_shift:
            return
        try:
            from screenshot_capture import capture_primary_jpeg

            t0 = time.monotonic()
            jpeg, w, h = capture_primary_jpeg()
            cap = _iso_now()
            ok = agent_client.post_screenshot(token, jpeg, cap, w, h)
            self._last_upload_duration = time.monotonic() - t0
            if ok:
                self._last_screenshot_at = now
        except Exception:
            log.exception("screenshot cycle skipped")

    def run_loop(self) -> None:
        next_hb = 0.0
        next_flush = 0.0
        next_cfg = 0.0
        while not self._stop.is_set():
            token = token_store.load_agent_token()
            now = time.monotonic()
            if token:
                if now >= next_hb:
                    agent_client.post_heartbeat(
                        token,
                        self._machine_name(),
                        platform.system(),
                        config.APP_VERSION,
                    )
                    next_hb = now + float(config.HEARTBEAT_SECONDS)
                if now >= next_flush:
                    payload = self._store.take_stats_window_payload()
                    if payload:
                        started = datetime.fromtimestamp(
                            payload["session_started_at"], tz=timezone.utc
                        ).isoformat().replace("+00:00", "Z")
                        ended = datetime.fromtimestamp(
                            payload["window_ended_at"], tz=timezone.utc
                        ).isoformat().replace("+00:00", "Z")
                        body = {k: v for k, v in payload.items() if k not in ("session_started_at", "window_ended_at")}
                        ok = agent_client.post_activity(
                            token,
                            "stats_window",
                            payload=body,
                            started_at=started,
                            ended_at=ended,
                        )
                        if not ok:
                            self._outbox.enqueue(
                                "activity",
                                {
                                    "type": "stats_window",
                                    "payload": body,
                                    "startedAt": started,
                                    "endedAt": ended,
                                },
                            )
                    next_flush = now + float(config.STATS_FLUSH_SECONDS)
                if now >= next_cfg:
                    cfg = agent_client.get_agent_config(token)
                    if cfg:
                        self._last_config = cfg
                        if self._shift:
                            self._shift.update_from_config(
                                cfg,
                                lambda t, p: self._outbox.enqueue(
                                    "activity",
                                    {"type": t, "payload": p, "startedAt": _iso_now(), "endedAt": _iso_now()},
                                ),
                            )
                    next_cfg = now + 300.0
                self._maybe_screenshot(token)
                self._flush_outbox(token)
            time.sleep(1.0)

    def start(self) -> None:
        threading.Thread(target=self.run_loop, daemon=True, name="sync-service").start()
