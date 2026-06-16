"""Global keyboard press counter only (no key content, no key codes exposed in payload)."""

from __future__ import annotations

import logging
import threading
from typing import TYPE_CHECKING

from pynput import keyboard

if TYPE_CHECKING:
    from stats_store import StatsStore

log = logging.getLogger(__name__)


def start_key_monitor(store: StatsStore, stop_event: threading.Event) -> None:
    def on_press(_key):
        try:
            store.add_keystroke()
        except Exception:
            log.exception("key handler failed")

    listener = keyboard.Listener(on_press=on_press)

    def run():
        listener.start()
        stop_event.wait()
        listener.stop()

    threading.Thread(target=run, daemon=True, name="key-monitor").start()
