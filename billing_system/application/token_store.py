"""Persist agent API token using OS keyring (DPAPI-backed on Windows)."""

from __future__ import annotations

import logging

import keyring
import keyring.errors

log = logging.getLogger(__name__)

_SERVICE = "billing_system_employee_agent"
_USER = "agent_bearer_token"


def save_agent_token(token: str) -> None:
    keyring.set_password(_SERVICE, _USER, token)


def load_agent_token() -> str | None:
    try:
        return keyring.get_password(_SERVICE, _USER)
    except Exception:
        log.exception("keyring read failed")
        return None


def delete_agent_token() -> None:
    try:
        keyring.delete_password(_SERVICE, _USER)
    except keyring.errors.PasswordDeleteError:
        pass
