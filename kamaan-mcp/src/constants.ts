/** Shared configuration + constants for the Kamaan MCP server. */

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Base origin of the Billing/Ops API. Requests are sent to `<base>/api/...`. */
export const API_BASE_URL = (process.env.KAMAAN_API_URL || "http://localhost:4000").replace(/\/+$/, "");

export const SERVICE_EMAIL = process.env.KAMAAN_SERVICE_EMAIL || "";
export const SERVICE_PASSWORD = process.env.KAMAAN_SERVICE_PASSWORD || "";
export const SERVICE_TOKEN = process.env.KAMAAN_SERVICE_TOKEN || "";

/** Max characters returned by a single tool before we truncate large lists. */
export const CHARACTER_LIMIT = envInt("KAMAAN_CHARACTER_LIMIT", 25000);

/** Per-request HTTP timeout. */
export const REQUEST_TIMEOUT_MS = envInt("KAMAAN_REQUEST_TIMEOUT_MS", 30000);

export const SERVER_NAME = "kamaan-mcp-server";
export const SERVER_VERSION = "0.1.0";
