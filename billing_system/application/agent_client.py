"""HTTP client for /api/agent/* (Bearer agent token)."""

from __future__ import annotations

import logging
from typing import Any

import requests

import config

log = logging.getLogger(__name__)


def _base() -> str:
    raw = (config.API_BASE_URL or "").strip().rstrip("/")
    if not raw:
        raise ValueError("API_BASE_URL is not set in config.py")
    if not config.ALLOW_INSECURE_HTTP and not raw.lower().startswith("https://"):
        raise ValueError("API_BASE_URL must use https:// unless ALLOW_INSECURE_HTTP is True (dev only)")
    return raw


def post_pair_legacy(
    code: str,
    device_id: str,
    machine_name: str | None,
    platform: str | None,
    app_version: str | None,
) -> str:
    """Legacy pair without Google; returns plain agent token."""
    url = f"{_base()}/agent/pair"
    body: dict[str, Any] = {
        "code": code.strip().upper(),
        "deviceId": device_id,
        "machineName": machine_name,
        "platform": platform,
        "appVersion": app_version,
    }
    r = requests.post(url, json=body, timeout=30)
    r.raise_for_status()
    data = r.json()
    return str(data["token"])


def post_register_password(
    email: str,
    password: str,
    code: str,
    device_id: str,
    machine_name: str | None,
    platform: str | None,
    app_version: str | None,
) -> str:
    """Pairing code + company user email/password; returns agent token."""
    url = f"{_base()}/agent/register-password"
    body: dict[str, Any] = {
        "email": email.strip(),
        "password": password,
        "code": code.strip().upper(),
        "deviceId": device_id,
        "machineName": machine_name,
        "platform": platform,
        "appVersion": app_version,
    }
    r = requests.post(url, json=body, timeout=30)
    r.raise_for_status()
    data = r.json()
    return str(data["token"])


def post_register_google(
    id_token: str,
    code: str,
    device_id: str,
    machine_name: str | None,
    platform: str | None,
    app_version: str | None,
) -> str:
    url = f"{_base()}/agent/register"
    body: dict[str, Any] = {
        "idToken": id_token,
        "code": code.strip().upper(),
        "deviceId": device_id,
        "machineName": machine_name,
        "platform": platform,
        "appVersion": app_version,
    }
    r = requests.post(url, json=body, timeout=30)
    r.raise_for_status()
    data = r.json()
    return str(data["token"])


def post_heartbeat(
    token: str,
    machine_name: str | None,
    platform: str | None,
    app_version: str | None,
) -> bool:
    try:
        r = requests.post(
            f"{_base()}/agent/heartbeat",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "machineName": machine_name,
                "platform": platform,
                "appVersion": app_version,
            },
            timeout=20,
        )
        r.raise_for_status()
        return True
    except requests.RequestException:
        log.exception("heartbeat failed")
        return False


def post_activity(
    token: str,
    activity_type: str,
    payload: dict[str, Any] | None = None,
    started_at: str | None = None,
    ended_at: str | None = None,
) -> bool:
    try:
        body: dict[str, Any] = {"type": activity_type}
        if payload is not None:
            body["payload"] = payload
        if started_at:
            body["startedAt"] = started_at
        if ended_at:
            body["endedAt"] = ended_at
        r = requests.post(
            f"{_base()}/agent/activity",
            headers={"Authorization": f"Bearer {token}"},
            json=body,
            timeout=30,
        )
        r.raise_for_status()
        return True
    except requests.RequestException:
        log.exception("activity post failed")
        return False


def get_agent_config(token: str) -> dict[str, Any] | None:
    try:
        r = requests.get(
            f"{_base()}/agent/config",
            headers={"Authorization": f"Bearer {token}"},
            timeout=20,
        )
        r.raise_for_status()
        return r.json()
    except requests.RequestException:
        log.exception("agent config failed")
        return None


def post_screenshot(
    token: str,
    jpeg_bytes: bytes,
    captured_at_iso: str,
    width: int | None,
    height: int | None,
) -> bool:
    try:
        files = {"file": ("shot.jpg", jpeg_bytes, "image/jpeg")}
        data: dict[str, str] = {"capturedAt": captured_at_iso}
        if width is not None:
            data["width"] = str(width)
        if height is not None:
            data["height"] = str(height)
        r = requests.post(
            f"{_base()}/agent/screenshot",
            headers={"Authorization": f"Bearer {token}"},
            files=files,
            data=data,
            timeout=120,
        )
        r.raise_for_status()
        return True
    except requests.RequestException:
        log.exception("screenshot upload failed")
        return False
