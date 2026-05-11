"""Global mouse click capture (Windows user session)."""

from __future__ import annotations

import logging
import threading
from typing import TYPE_CHECKING

from pynput import mouse

if TYPE_CHECKING:
    from stats_store import StatsStore

log = logging.getLogger(__name__)


def _button_name(button) -> str:
    if button == mouse.Button.left:
        return "left"
    if button == mouse.Button.right:
        return "right"
    if button == mouse.Button.middle:
        return "middle"
    return str(button)


def start_click_monitor(store: StatsStore, stop_event: threading.Event) -> None:
    def on_click(x, y, button, pressed):
        if not pressed:
            return
        try:
            store.add_click(_button_name(button))
        except Exception:
            log.exception("click handler failed")

    listener = mouse.Listener(on_click=on_click)

    def run():
        listener.start()
        stop_event.wait()
        listener.stop()

    threading.Thread(target=run, daemon=True, name="click-monitor").start()
