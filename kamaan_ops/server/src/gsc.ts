import { GoogleAuth } from "google-auth-library";

/**
 * Google Search Console access via a service account ("robot" Google login).
 *
 * Setup (one-time, by the operator):
 *   1. Create a Google Cloud service account, enable the Search Console API,
 *      download its JSON key.
 *   2. In Search Console → Settings → Users and permissions, add the service
 *      account's `client_email` as a Full/Restricted user on the property.
 *   3. Put the JSON key in the env var `GSC_SERVICE_ACCOUNT_KEY` (raw JSON, or
 *      base64-encoded to avoid newline issues in PaaS dashboards).
 *
 * The property URL itself is stored per-company in the DB (SeoConnection), not here.
 */

const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const API_BASE = "https://searchconsole.googleapis.com/webmasters/v3";

type ServiceAccountKey = {
  client_email?: string;
  private_key?: string;
  [k: string]: unknown;
};

/** Parse the key from env. Accepts raw JSON or base64-encoded JSON. Returns null if absent/invalid. */
function loadServiceAccountKey(): ServiceAccountKey | null {
  const raw = (process.env.GSC_SERVICE_ACCOUNT_KEY || "").trim();
  if (!raw) return null;

  let text = raw;
  if (!text.startsWith("{")) {
    // Likely base64 — decode. (PaaS env editors often mangle multi-line JSON.)
    try {
      text = Buffer.from(text, "base64").toString("utf8");
    } catch {
      return null;
    }
  }

  try {
    const json = JSON.parse(text) as ServiceAccountKey;
    // When pasted into an env var the private key often arrives with literal "\n".
    if (typeof json.private_key === "string") {
      json.private_key = json.private_key.replace(/\\n/g, "\n");
    }
    return json;
  } catch {
    return null;
  }
}

/** True when a usable service-account key is configured on the server. */
export function isGscConfigured(): boolean {
  const key = loadServiceAccountKey();
  return Boolean(key?.client_email && key?.private_key);
}

/** The robot email the operator must add as a user in Search Console (null if unconfigured). */
export function gscServiceAccountEmail(): string | null {
  return loadServiceAccountKey()?.client_email ?? null;
}

let cachedAuth: GoogleAuth | null = null;
function getAuth(): GoogleAuth {
  if (cachedAuth) return cachedAuth;
  const credentials = loadServiceAccountKey();
  if (!credentials) {
    throw new Error("Search Console key is not configured (set GSC_SERVICE_ACCOUNT_KEY).");
  }
  cachedAuth = new GoogleAuth({ credentials, scopes: [SCOPE] });
  return cachedAuth;
}

export type GscRow = {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

/**
 * Run a Search Analytics query against a property.
 * Throws with a friendly message on auth/permission failures.
 */
export async function searchAnalyticsQuery(
  propertyUrl: string,
  body: Record<string, unknown>
): Promise<GscRow[]> {
  const client = await getAuth().getClient();
  const url = `${API_BASE}/sites/${encodeURIComponent(propertyUrl)}/searchAnalytics/query`;
  try {
    const res = await client.request<{ rows?: GscRow[] }>({ url, method: "POST", data: body });
    return res.data.rows ?? [];
  } catch (err: any) {
    const status = err?.response?.status;
    const apiMsg = err?.response?.data?.error?.message;
    if (status === 403) {
      throw new Error(
        "Permission denied. Add the service-account email as a user on this property in Search Console, and check the property URL is exactly right."
      );
    }
    if (status === 404) {
      throw new Error("Property not found in Search Console. Check the property URL.");
    }
    throw new Error(apiMsg || err?.message || "Search Console request failed.");
  }
}
