"""Thread-safe counters shared between monitors and the UI."""

from __future__ import annotations

import threading
import time
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Any, DefaultDict


@dataclass
class StatsStore:
    """Aggregates activity metrics."""

    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)
    mouse_clicks_total: int = 0
    keystrokes_total: int = 0
    mouse_clicks_by_button: DefaultDict[str, int] = field(
        default_factory=lambda: defaultdict(int)
    )
    # normalized executable name -> launch count (best-effort on Windows)
    process_launches: DefaultDict[str, int] = field(
        default_factory=lambda: defaultdict(int)
    )
    # seconds in foreground per app key (exe path preferred)
    focus_time_seconds: DefaultDict[str, float] = field(
        default_factory=lambda: defaultdict(float)
    )
    _current_focus: dict[str, Any] | None = field(default=None, repr=False)
    # Baselines for stats_window deltas (sync worker)
    _base_mouse: int = field(default=0, repr=False)
    _base_keys: int = field(default=0, repr=False)
    _base_focus: DefaultDict[str, float] = field(
        default_factory=lambda: defaultdict(float), repr=False
    )
    _base_clicks_by_btn: DefaultDict[str, int] = field(
        default_factory=lambda: defaultdict(int), repr=False
    )
    _base_proc: DefaultDict[str, int] = field(
        default_factory=lambda: defaultdict(int), repr=False
    )
    # Start of current upload window (wall clock); advanced after each stats flush.
    _window_started_at: float = field(default_factory=lambda: time.time(), repr=False)

    def add_click(self, button_name: str) -> None:
        with self._lock:
            self.mouse_clicks_total += 1
            self.mouse_clicks_by_button[button_name] += 1

    def add_keystroke(self) -> None:
        with self._lock:
            self.keystrokes_total += 1

    def add_process_launch(self, display_name: str) -> None:
        with self._lock:
            self.process_launches[display_name] += 1

    def add_focus_time(self, app_key: str, seconds: float) -> None:
        if seconds <= 0:
            return
        with self._lock:
            self.focus_time_seconds[app_key] += seconds

    def set_current_focus(self, meta: dict[str, Any]) -> None:
        with self._lock:
            self._current_focus = dict(meta)

    def snapshot(self) -> dict:
        with self._lock:
            return {
                "mouse_clicks_total": self.mouse_clicks_total,
                "keystrokes_total": self.keystrokes_total,
                "mouse_clicks_by_button": dict(self.mouse_clicks_by_button),
                "process_launches": dict(self.process_launches),
                "focus_time_seconds": dict(self.focus_time_seconds),
                "current_focus": dict(self._current_focus)
                if self._current_focus
                else None,
            }

    def take_stats_window_payload(self) -> dict[str, Any] | None:
        """Build delta since last flush for type=stats_window; advance baselines."""
        with self._lock:
            dm = self.mouse_clicks_total - self._base_mouse
            dk = self.keystrokes_total - self._base_keys
            # focus time and per-button deltas
            focus_delta: dict[str, float] = {}
            for k, v in self.focus_time_seconds.items():
                b = self._base_focus[k]
                if v > b:
                    focus_delta[k] = round(v - b, 3)
            btn_delta: dict[str, int] = {}
            for k, v in self.mouse_clicks_by_button.items():
                d = v - self._base_clicks_by_btn[k]
                if d:
                    btn_delta[k] = d
            proc_delta: dict[str, int] = {}
            for k, v in self.process_launches.items():
                d = v - self._base_proc[k]
                if d:
                    proc_delta[k] = d

            if dm == 0 and dk == 0 and not focus_delta and not btn_delta and not proc_delta:
                return None

            started = self._window_started_at
            ended = time.time()
            self._window_started_at = ended
            self._base_mouse = self.mouse_clicks_total
            self._base_keys = self.keystrokes_total
            self._base_focus = defaultdict(float, dict(self.focus_time_seconds))
            self._base_clicks_by_btn = defaultdict(int, dict(self.mouse_clicks_by_button))
            self._base_proc = defaultdict(int, dict(self.process_launches))

        return {
            "mouse_clicks": dm,
            "keystrokes": dk,
            "mouse_clicks_by_button": btn_delta,
            "focus_time_seconds": focus_delta,
            "process_launches": proc_delta,
            "session_started_at": started,
            "window_ended_at": ended,
        }
