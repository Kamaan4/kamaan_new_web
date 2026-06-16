"""Google OAuth (installed app) — returns ID token for /agent/register."""

from __future__ import annotations

import logging
import os
from pathlib import Path

log = logging.getLogger(__name__)

_SCOPES = [
    "openid",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
]


def resolve_client_secrets_path() -> Path | None:
    env = (os.environ.get("BILLING_AGENT_GOOGLE_CLIENT_JSON") or "").strip()
    if env and Path(env).is_file():
        return Path(env)
    here = Path(__file__).resolve().parent
    cand = here / "google_client_secret.json"
    if cand.is_file():
        return cand
    return None


def obtain_google_id_token() -> str:
    path = resolve_client_secrets_path()
    if not path:
        raise FileNotFoundError(
            "Google OAuth client JSON not found. Set BILLING_AGENT_GOOGLE_CLIENT_JSON "
            "or place google_client_secret.json in the application folder (Desktop OAuth client from Google Cloud)."
        )
    from google_auth_oauthlib.flow import InstalledAppFlow

    flow = InstalledAppFlow.from_client_secrets_file(str(path), _SCOPES)
    creds = flow.run_local_server(port=0, prompt="consent")
    if not creds.id_token:
        raise RuntimeError("Google did not return an ID token (check OAuth scopes and client type).")
    return creds.id_token
