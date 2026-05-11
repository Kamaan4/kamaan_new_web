"""
PC Activity Tracker — Windows desktop agent for EMS.

Syncs to the billing_system API (/api/agent/*): company email/password + pairing (primary), optional Google,
heartbeat, stats_window activity, optional screenshots, SQLite outbox.

Build exe: pyinstaller activity-tracker.spec
"""

from __future__ import annotations

import logging
import sys
import threading
import tkinter.messagebox as messagebox

import click_monitor
import config
import focus_monitor
import key_monitor
import paths
import process_monitor
import token_store
from app_ui import run_ui
from outbox import Outbox
from shift_scheduler import ShiftScheduler
from stats_store import StatsStore
from sync_service import SyncService

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
log = logging.getLogger(__name__)


def _apply_eco() -> None:
    if config.ECO_MODE:
        config.FOCUS_POLL_SECONDS = max(config.FOCUS_POLL_SECONDS, 1.0)
        config.PROCESS_POLL_SECONDS = max(config.PROCESS_POLL_SECONDS, 3.0)
        config.STATS_FLUSH_SECONDS = max(config.STATS_FLUSH_SECONDS, 5400.0)


def main() -> int:
    _apply_eco()
    stop_event = threading.Event()
    store = StatsStore()
    outbox = Outbox(paths.outbox_db_path())
    shift_sched = ShiftScheduler()
    sync = SyncService(store, outbox, stop_event, shift_scheduler=shift_sched)
    sync.start()

    click_monitor.start_click_monitor(store, stop_event)
    key_monitor.start_key_monitor(store, stop_event)
    process_monitor.start_process_monitor(store, stop_event)
    focus_monitor.start_focus_monitor(store, stop_event)

    def register_password(email: str, password: str, pairing_code: str) -> None:
        code = (pairing_code or "").strip()
        if len(code) < 4:
            messagebox.showerror("Registration", "Enter the pairing code from your admin.")
            return
        if not email:
            messagebox.showerror("Registration", "Enter the email your company created for you.")
            return
        if not password:
            messagebox.showerror("Registration", "Enter your password.")
            return
        try:
            import agent_client

            dev_id = paths.get_or_create_device_id()
            tok = agent_client.post_register_password(
                email,
                password,
                code,
                dev_id,
                __import__("platform").node(),
                __import__("platform").system(),
                config.APP_VERSION,
            )
            token_store.save_agent_token(tok)
            messagebox.showinfo(
                "Registration",
                "Device connected. Your activity will show under your user in EMS. Sync runs in the background.",
            )
        except Exception as e:
            log.exception("password registration failed")
            messagebox.showerror("Registration", str(e))

    def register_google(pairing_code: str) -> None:
        code = (pairing_code or "").strip()
        if len(code) < 4:
            messagebox.showerror("Registration", "Enter a valid pairing code from the web app.")
            return
        try:
            import agent_client
            import oauth_desktop

            id_tok = oauth_desktop.obtain_google_id_token()
            dev_id = paths.get_or_create_device_id()
            tok = agent_client.post_register_google(
                id_tok,
                code,
                dev_id,
                __import__("platform").node(),
                __import__("platform").system(),
                config.APP_VERSION,
            )
            token_store.save_agent_token(tok)
            messagebox.showinfo("Registration", "Device registered. Sync will start in the background.")
        except Exception as e:
            log.exception("google registration failed")
            messagebox.showerror("Registration", str(e))

    def register_legacy(pairing_code: str) -> None:
        code = (pairing_code or "").strip()
        if len(code) < 4:
            messagebox.showerror("Registration", "Enter a valid pairing code.")
            return
        try:
            import agent_client

            dev_id = paths.get_or_create_device_id()
            tok = agent_client.post_pair_legacy(
                code,
                dev_id,
                __import__("platform").node(),
                __import__("platform").system(),
                config.APP_VERSION,
            )
            token_store.save_agent_token(tok)
            messagebox.showinfo("Registration", "Paired (legacy). Link a Google user in EMS for full attribution.")
        except Exception as e:
            log.exception("legacy pair failed")
            messagebox.showerror("Registration", str(e))

    try:
        run_ui(
            store,
            stop_event,
            has_token=lambda: bool(token_store.load_agent_token()),
            on_register_password=register_password,
            on_register_google=register_google,
            on_register_legacy=register_legacy,
        )
    except KeyboardInterrupt:
        stop_event.set()
    log.info("Shutdown complete")
    return 0


if __name__ == "__main__":
    sys.exit(main())
