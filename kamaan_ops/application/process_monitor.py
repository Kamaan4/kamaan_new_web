"""Detect newly started processes by polling PID set (lightweight, no kernel driver)."""

from __future__ import annotations

import logging
import threading
import time
from typing import TYPE_CHECKING

import psutil

import config

if TYPE_CHECKING:
    from stats_store import StatsStore

log = logging.getLogger(__name__)


def _process_label(proc: psutil.Process) -> str:
    try:
        name = proc.name()
        exe = proc.exe()
        if exe:
            return f"{name} ({exe})"
        return name or f"pid:{proc.pid}"
    except (psutil.Error, OSError):
        return f"pid:{proc.pid}"


def start_process_monitor(store: StatsStore, stop_event: threading.Event) -> None:
    def run():
        previous: set[int] = set()
        try:
            previous = {p.pid for p in psutil.process_iter()}
        except Exception:
            log.exception("initial process snapshot failed")

        while not stop_event.wait(timeout=config.PROCESS_POLL_SECONDS):
            try:
                current = {p.pid for p in psutil.process_iter()}
            except Exception:
                log.exception("process_iter failed")
                continue

            new_pids = current - previous
            previous = current

            for pid in new_pids:
                try:
                    proc = psutil.Process(pid)
                    label = _process_label(proc)
                    store.add_process_launch(label)
                except (psutil.Error, OSError):
                    continue

    threading.Thread(target=run, daemon=True, name="process-monitor").start()
