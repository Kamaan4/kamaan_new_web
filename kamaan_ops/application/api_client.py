"""Optional remote sync — wire your backend URL in config.py."""

from __future__ import annotations

import logging
from typing import Any

import requests

import config

log = logging.getLogger(__name__)


def push_stats_snapshot(payload: dict[str, Any]) -> bool:
    """
    POST aggregated stats to your API when API_BASE_URL is set.
    Expects your server to accept JSON; adjust path/headers as needed.
    """
    base = (config.API_BASE_URL or "").strip().rstrip("/")
    if not base:
        log.debug("API_BASE_URL empty; skip sync")
        return False

    url = f"{base}/activity"
    headers = {"Content-Type": "application/json"}
    if config.API_KEY:
        headers["Authorization"] = f"Bearer {config.API_KEY}"

    try:
        r = requests.post(url, json=payload, headers=headers, timeout=15)
        r.raise_for_status()
        return True
    except requests.RequestException:
        log.exception("API sync failed")
        return False
