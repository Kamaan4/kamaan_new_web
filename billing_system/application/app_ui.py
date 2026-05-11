"""Dashboard window (CustomTkinter)."""

from __future__ import annotations

import os
import threading
import tkinter as tk
from collections.abc import Callable
from typing import TYPE_CHECKING

import customtkinter as ctk

import config

if TYPE_CHECKING:
    from stats_store import StatsStore


def _fmt_duration(seconds: float) -> str:
    s = int(round(seconds))
    h, rem = divmod(s, 3600)
    m, sec = divmod(rem, 60)
    if h:
        return f"{h}h {m:02d}m {sec:02d}s"
    if m:
        return f"{m}m {sec:02d}s"
    return f"{sec}s"


def run_ui(
    store: StatsStore,
    stop_event: threading.Event,
    *,
    has_token: Callable[[], bool] | None = None,
    on_register_password: Callable[[str, str, str], None] | None = None,
    on_register_google: Callable[[str], None] | None = None,
    on_register_legacy: Callable[[str], None] | None = None,
) -> None:
    ctk.set_appearance_mode("dark")
    ctk.set_default_color_theme("blue")

    root = ctk.CTk()
    root.title("PC Activity Tracker — EMS agent")
    root.geometry("820x640")
    root.minsize(600, 440)

    title = ctk.CTkLabel(
        root,
        text="Workforce activity agent (foreground, clicks, keys, processes)",
        font=ctk.CTkFont(size=18, weight="bold"),
    )
    title.pack(pady=(14, 6))

    hint = ctk.CTkLabel(
        root,
        text="Monitoring notice: this app reports aggregated activity to your employer’s EMS server. "
        "Keystrokes are counted only — typed text is not recorded. Your organization should provide a written policy.",
        text_color="gray70",
        wraplength=760,
        justify="left",
    )
    hint.pack(pady=(0, 10))

    tabs = ctk.CTkTabview(root, height=520)
    tabs.pack(fill="both", expand=True, padx=18, pady=(0, 8))

    tab_setup = tabs.add("Setup & sync")
    tab_apps = tabs.add("Apps (active)")
    tab_other = tabs.add("Clicks & launches")
    # Open Setup first so pairing code is visible immediately (EXE users often miss other tabs).
    try:
        tabs.set("Setup & sync")
    except Exception:
        pass

    # --- Setup tab
    setup_frame = ctk.CTkFrame(tab_setup)
    setup_frame.pack(fill="both", expand=True, padx=8, pady=8)
    ctk.CTkLabel(
        setup_frame,
        text="Step 1 — Pairing code (your admin creates this in the web app: Settings → employee agent)",
        font=ctk.CTkFont(size=15, weight="bold"),
        text_color=("gray10", "gray90"),
    ).pack(anchor="w", padx=10, pady=(4, 10))

    code_box = ctk.CTkFrame(setup_frame, fg_color=("gray85", "gray25"), corner_radius=8)
    code_box.pack(fill="x", padx=10, pady=(0, 12))
    ctk.CTkLabel(
        code_box,
        text="Pairing code (letters/numbers, no spaces)",
        font=ctk.CTkFont(weight="bold"),
    ).pack(anchor="w", padx=12, pady=(10, 4))
    pairing_var = tk.StringVar()
    pairing_entry = ctk.CTkEntry(
        code_box,
        textvariable=pairing_var,
        width=400,
        height=44,
        font=ctk.CTkFont(size=18),
        corner_radius=6,
        border_width=2,
    )
    pairing_entry.pack(anchor="w", padx=12, pady=(0, 6))
    ctk.CTkLabel(
        code_box,
        text="Click in the box above, then type the code. Example format: AB12CD34",
        text_color="gray65",
        font=ctk.CTkFont(size=12),
        wraplength=700,
        justify="left",
    ).pack(anchor="w", padx=12, pady=(0, 10))

    ctk.CTkLabel(
        setup_frame,
        text="API base URL (config.py):",
        font=ctk.CTkFont(weight="bold"),
    ).pack(anchor="w", padx=10, pady=(8, 2))
    api_lbl = ctk.CTkLabel(
        setup_frame,
        text=(config.API_BASE_URL or "(empty — set API_BASE_URL)"),
        text_color="gray70",
        wraplength=720,
        justify="left",
    )
    api_lbl.pack(anchor="w", padx=10, pady=(0, 8))

    acct_box = ctk.CTkFrame(setup_frame, fg_color=("gray88", "gray22"), corner_radius=8)
    acct_box.pack(fill="x", padx=10, pady=(0, 12))
    ctk.CTkLabel(
        acct_box,
        text="Step 2 — Your company account (email + password the owner/admin created for you)",
        font=ctk.CTkFont(size=14, weight="bold"),
    ).pack(anchor="w", padx=12, pady=(12, 8))

    email_var = tk.StringVar()
    ctk.CTkLabel(acct_box, text="Email").pack(anchor="w", padx=12, pady=(0, 2))
    email_entry = ctk.CTkEntry(
        acct_box,
        textvariable=email_var,
        width=400,
        height=40,
        font=ctk.CTkFont(size=15),
        corner_radius=6,
        border_width=2,
    )
    email_entry.pack(anchor="w", padx=12, pady=(0, 10))

    password_var = tk.StringVar()
    ctk.CTkLabel(acct_box, text="Password").pack(anchor="w", padx=12, pady=(0, 2))
    password_entry = ctk.CTkEntry(
        acct_box,
        textvariable=password_var,
        show="*",
        width=400,
        height=40,
        font=ctk.CTkFont(size=15),
        corner_radius=6,
        border_width=2,
    )
    password_entry.pack(anchor="w", padx=12, pady=(0, 10))

    def _do_password() -> None:
        if on_register_password:
            on_register_password(email_var.get().strip(), password_var.get(), pairing_var.get())

    ctk.CTkButton(
        acct_box,
        text="Connect device (register with company account)",
        width=380,
        height=42,
        font=ctk.CTkFont(size=15, weight="bold"),
        command=_do_password,
    ).pack(anchor="w", padx=12, pady=(0, 12))

    def _do_g() -> None:
        if on_register_google:
            on_register_google(pairing_var.get())

    def _do_l() -> None:
        if on_register_legacy:
            on_register_legacy(pairing_var.get())

    ctk.CTkLabel(
        setup_frame,
        text="Optional — other sign-in methods",
        font=ctk.CTkFont(size=12, weight="bold"),
        text_color="gray65",
    ).pack(anchor="w", padx=10, pady=(4, 4))
    reg_row = ctk.CTkFrame(setup_frame, fg_color="transparent")
    reg_row.pack(fill="x", padx=10, pady=(0, 8))
    ctk.CTkButton(reg_row, text="Register with Google", width=200, height=32, command=_do_g).pack(
        side="left", padx=(0, 8)
    )
    ctk.CTkButton(
        reg_row,
        text="Legacy pair (no user link)",
        width=200,
        height=32,
        fg_color="gray40",
        command=_do_l,
    ).pack(side="left")

    ctk.CTkLabel(
        setup_frame,
        text="Google option needs BILLING_AGENT_GOOGLE_CLIENT_JSON or google_client_secret.json. "
        "Legacy pairing does not attach activity to an employee in EMS.",
        text_color="gray60",
        wraplength=720,
        justify="left",
        font=ctk.CTkFont(size=11),
    ).pack(anchor="w", padx=10, pady=(4, 4))

    ctk.CTkLabel(
        setup_frame,
        text=f"Eco mode: {'ON' if config.ECO_MODE else 'OFF'}  ·  App version: {config.APP_VERSION}",
        text_color="gray60",
    ).pack(anchor="w", padx=10, pady=(8, 8))

    # --- Apps tab
    now_frame = ctk.CTkFrame(tab_apps)
    now_frame.pack(fill="x", padx=8, pady=8)
    ctk.CTkLabel(now_frame, text="Active now", font=ctk.CTkFont(weight="bold")).pack(
        anchor="w", padx=10, pady=(8, 2)
    )
    active_label = ctk.CTkLabel(
        now_frame,
        text="(waiting for sample…)",
        justify="left",
        anchor="w",
        wraplength=700,
    )
    active_label.pack(fill="x", padx=10, pady=(0, 8))

    time_frame = ctk.CTkFrame(tab_apps)
    time_frame.pack(fill="both", expand=True, padx=8, pady=(0, 8))
    ctk.CTkLabel(
        time_frame,
        text="Time in foreground (this session, by executable)",
        font=ctk.CTkFont(weight="bold"),
    ).pack(anchor="w", padx=10, pady=(8, 4))

    focus_text = ctk.CTkTextbox(
        time_frame, wrap="word", font=ctk.CTkFont(family="Consolas", size=13)
    )
    focus_text.pack(fill="both", expand=True, padx=10, pady=(0, 8))

    # --- Other tab
    clicks_frame = ctk.CTkFrame(tab_other)
    clicks_frame.pack(fill="x", padx=8, pady=8)
    ctk.CTkLabel(clicks_frame, text="Mouse clicks", font=ctk.CTkFont(weight="bold")).pack(
        anchor="w", padx=12, pady=(10, 4)
    )
    clicks_label = ctk.CTkLabel(clicks_frame, text="", justify="left", anchor="w")
    clicks_label.pack(fill="x", padx=12, pady=(0, 10))

    proc_frame = ctk.CTkFrame(tab_other)
    proc_frame.pack(fill="both", expand=True, padx=8, pady=(0, 8))
    ctk.CTkLabel(
        proc_frame, text="Process launches (this session)", font=ctk.CTkFont(weight="bold")
    ).pack(anchor="w", padx=12, pady=(10, 4))

    proc_text = ctk.CTkTextbox(
        proc_frame, wrap="word", font=ctk.CTkFont(family="Consolas", size=13)
    )
    proc_text.pack(fill="both", expand=True, padx=12, pady=(0, 10))

    def _sync_status() -> str:
        if has_token and has_token():
            return "Sync: agent token stored — heartbeat and stats sync in background"
        return "Sync: not registered — use Setup & sync tab"

    status_var = tk.StringVar(value=_sync_status())
    status = ctk.CTkLabel(root, textvariable=status_var, text_color="gray60")
    status.pack(pady=(4, 6))

    btn_row = ctk.CTkFrame(root, fg_color="transparent")
    btn_row.pack(pady=(0, 14))

    def refresh_display():
        snap = store.snapshot()

        cf = snap.get("current_focus")
        if cf:
            exe = cf.get("exe") or ""
            name = cf.get("name") or ""
            title = (cf.get("title") or "").strip() or "(no title)"
            pid = cf.get("pid")
            bits = [f"PID {pid}", name]
            if exe:
                bits.append(os.path.basename(exe))
                bits.append(exe)
            bits.append(f"Window: {title}")
            active_label.configure(text="\n".join(bits))
        else:
            active_label.configure(text="(no foreground window)")

        ft = snap.get("focus_time_seconds") or {}
        lines = sorted(ft.items(), key=lambda x: (-x[1], x[0].lower()))
        focus_text.configure(state="normal")
        focus_text.delete("1.0", "end")
        for path, sec in lines[:400]:
            label = os.path.basename(path) if path and path != "unknown" else path
            if path and os.path.dirname(path):
                line = f"{_fmt_duration(sec):>12}  {label}  —  {path}\n"
            else:
                line = f"{_fmt_duration(sec):>12}  {path}\n"
            focus_text.insert("end", line)
        focus_text.configure(state="disabled")

        total = snap["mouse_clicks_total"]
        by_btn = snap["mouse_clicks_by_button"]
        keys = snap.get("keystrokes_total", 0)
        parts = [f"Total clicks: {total}", f"Key presses (count only): {keys}"]
        for k in sorted(by_btn.keys()):
            parts.append(f"{k}: {by_btn[k]}")
        clicks_label.configure(text="  |  ".join(parts))

        launches = snap["process_launches"]
        plines = sorted(launches.items(), key=lambda x: (-x[1], x[0].lower()))
        proc_text.configure(state="normal")
        proc_text.delete("1.0", "end")
        for name, count in plines[:500]:
            proc_text.insert("end", f"{count:5d}  {name}\n")
        proc_text.configure(state="disabled")

    def tick():
        if stop_event.is_set():
            root.destroy()
            return
        refresh_display()
        status_var.set(_sync_status())
        root.after(int(config.UI_REFRESH_SECONDS * 1000), tick)

    ctk.CTkButton(btn_row, text="Refresh now", width=120, command=refresh_display).pack(
        side="left", padx=6
    )
    ctk.CTkButton(btn_row, text="Quit", width=100, fg_color="#8B0000", command=root.quit).pack(
        side="left", padx=6
    )

    root.protocol("WM_DELETE_WINDOW", root.quit)
    tick()
    # Focus pairing field after window is shown (helps EXE / first launch).
    root.after(200, lambda: pairing_entry.focus_set())
    root.mainloop()
    stop_event.set()
