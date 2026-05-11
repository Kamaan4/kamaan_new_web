"""Application configuration. Adjust for your environment."""

import os

# Full API prefix including /api, e.g. https://your-host/api
# Override without editing: set env BILLING_AGENT_API_BASE_URL
# Default matches local server (npm run dev in /server on port 4000).
_DEFAULT_API = "http://127.0.0.1:4000/api"
API_BASE_URL: str = (os.environ.get("BILLING_AGENT_API_BASE_URL") or "").strip() or _DEFAULT_API

# Allow http:// for local dev. For production HTTPS, set env BILLING_AGENT_ALLOW_HTTP=0
_http_flag = (os.environ.get("BILLING_AGENT_ALLOW_HTTP") or "").strip().lower()
ALLOW_INSECURE_HTTP: bool = _http_flag not in ("0", "false", "no", "off")

APP_VERSION: str = "1.0.0"

# How often the UI refreshes (seconds)
UI_REFRESH_SECONDS: float = 1.0

# How often we scan for new processes (seconds)
PROCESS_POLL_SECONDS: float = 2.0

# Foreground window sampling (eco mode uses a higher value in main)
FOCUS_POLL_SECONDS: float = 0.5

# Background sync
HEARTBEAT_SECONDS: float = 120.0
# One aggregated stats_window per PC per interval (not 2-minute bursts).
STATS_FLUSH_SECONDS: float = 3600.0

# Eco mode: gentler polling and longer screenshot interval multiplier
ECO_MODE: bool = False
