"""Track the foreground window: which app is active and time spent in each (Windows)."""

from __future__ import annotations

import ctypes
import logging
import threading
import time
from ctypes import wintypes
from typing import TYPE_CHECKING, Any

import psutil

import config

if TYPE_CHECKING:
    from stats_store import StatsStore

log = logging.getLogger(__name__)

user32 = ctypes.WinDLL("user32", use_last_error=True)

user32.GetForegroundWindow.argtypes = ()
user32.GetForegroundWindow.restype = wintypes.HWND

user32.GetWindowThreadProcessId.argtypes = (wintypes.HWND, ctypes.POINTER(wintypes.DWORD))
user32.GetWindowThreadProcessId.restype = wintypes.DWORD

user32.GetWindowTextLengthW.argtypes = (wintypes.HWND,)
user32.GetWindowTextLengthW.restype = ctypes.c_int

user32.GetWindowTextW.argtypes = (wintypes.HWND, wintypes.LPWSTR, ctypes.c_int)
user32.GetWindowTextW.restype = ctypes.c_int


def _foreground_meta() -> dict[str, Any] | None:
    hwnd = user32.GetForegroundWindow()
    if not hwnd:
        return None

    pid = wintypes.DWORD()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    pid_val = int(pid.value)

    n = user32.GetWindowTextLengthW(hwnd)
    title = ""
    if n > 0:
        buf = ctypes.create_unicode_buffer(n + 1)
        user32.GetWindowTextW(hwnd, buf, n + 1)
        title = buf.value

    try:
        proc = psutil.Process(pid_val)
        name = proc.name()
        try:
            exe = proc.exe()
        except (psutil.Error, OSError):
            exe = ""
    except (psutil.Error, OSError):
        name = f"pid:{pid_val}"
        exe = ""

    return {
        "pid": pid_val,
        "name": name,
        "exe": exe,
        "title": title,
    }


def _app_key(meta: dict[str, Any]) -> str:
    exe = (meta.get("exe") or "").strip()
    if exe:
        return exe
    return meta.get("name") or "unknown"


def start_focus_monitor(store: StatsStore, stop_event: threading.Event) -> None:
    """
    Poll the foreground window. Time between samples is credited to the *previous*
    foreground app (standard polling heuristic; use a small interval for accuracy).
    """

    def run():
        last_key: str | None = None
        last_mono = time.monotonic()
        try:
            while not stop_event.is_set():
                if stop_event.wait(timeout=config.FOCUS_POLL_SECONDS):
                    break
                now = time.monotonic()
                meta = _foreground_meta()
                if meta is None:
                    continue
                current_key = _app_key(meta)

                if last_key is not None:
                    store.add_focus_time(last_key, now - last_mono)

                store.set_current_focus(meta)
                last_key = current_key
                last_mono = now
        finally:
            if last_key is not None:
                store.add_focus_time(last_key, time.monotonic() - last_mono)

    threading.Thread(target=run, daemon=True, name="focus-monitor").start()
