/** Shared helpers for agent activity paths and durations (used by timeline + payload UI). */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Last path segment or filename for long Windows paths. */
export function shortenAppKey(key: string): string {
  const t = key.trim();
  if (!t) return "—";
  const lower = t.toLowerCase();
  if (lower.endsWith(".exe")) {
    const parts = t.replace(/\\/g, "/").split("/");
    const file = parts[parts.length - 1] || t;
    if (parts.length >= 2) {
      const parent = parts[parts.length - 2];
      if (parent && parent.length <= 24) return `${parent}/${file}`;
    }
    return file;
  }
  if (t.includes("(") && t.includes(")")) {
    const m = t.match(/^(.+?)\s*\(/);
    if (m) return m[1].length > 48 ? `${m[1].slice(0, 45)}…` : m[1];
  }
  return t.length > 52 ? `${t.slice(0, 49)}…` : t;
}

/**
 * Canonical key used for aggregation so app variants (path/case/title noise)
 * collapse into one timeline entry.
 */
export function normalizeAppKey(key: string): string {
  const raw = key.trim();
  if (!raw) return "unknown";
  const slash = raw.replace(/\\/g, "/");
  const lower = slash.toLowerCase();

  // Typical executable path: keep only executable filename (without extension).
  const exeMatch = lower.match(/([^/]+)\.exe$/);
  if (exeMatch && exeMatch[1]) return exeMatch[1];

  // Labels like "Cursor (12345)" or "Cursor - Workspace".
  const parenMatch = lower.match(/^(.+?)\s*\(\d+\)\s*$/);
  if (parenMatch && parenMatch[1]) return parenMatch[1].trim();

  // Remove common title suffix separators to keep app-only identity.
  const split = lower.split(/\s[-–|:]\s/)[0];
  const cleaned = split.trim();
  return cleaned || lower.trim();
}

export function formatDurationSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0s";
  if (sec < 60) return `${sec < 10 ? sec.toFixed(1) : Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

export function readNumberMap(obj: unknown): Record<string, number> {
  if (!isRecord(obj)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj)) {
    const n = typeof v === "number" ? v : Number(v);
    if (Number.isFinite(n) && n !== 0) out[k] = n;
  }
  return out;
}

export function isStatsWindowPayload(payload: unknown): payload is Record<string, unknown> {
  if (!isRecord(payload)) return false;
  return (
    "mouse_clicks" in payload ||
    "keystrokes" in payload ||
    "mouse_clicks_by_button" in payload ||
    "focus_time_seconds" in payload ||
    "process_launches" in payload
  );
}
