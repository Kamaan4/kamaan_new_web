import crypto from "crypto";
import { OAuth2Client } from "google-auth-library";
import { GOOGLE_ADS_LOGIN_EXPIRED, isInvalidGrant, markGoogleAdsLoginDead } from "./google-login-status";

/**
 * Google Ads access through one manager (MCC) account.
 *
 * Unlike Search Console (a service-account key in env), Google Ads needs:
 *   - a developer token (from the manager account's API Center),
 *   - an OAuth client (ID + secret, from Google Cloud),
 *   - a refresh token (from a one-time Google sign-in by someone with access to the MCC).
 * All of these are stored per-company in the DB (GoogleAdsConnection), with the
 * secret parts encrypted by `encryptSecret` below.
 */

const API_VERSION = (process.env.GOOGLE_ADS_API_VERSION || "v25").trim();
const API_BASE = `https://googleads.googleapis.com/${API_VERSION}`;
export const GOOGLE_ADS_SCOPE = "https://www.googleapis.com/auth/adwords";

// --- Secrets at rest (AES-256-GCM) ---

/** Dedicated key if set; otherwise derived from JWT_SECRET (always present — the server refuses to start without it). */
function encryptionKey(): Buffer {
  const material = (process.env.SECRETS_ENCRYPTION_KEY || process.env.JWT_SECRET || "").trim();
  if (!material) throw new Error("No encryption key available (set SECRETS_ENCRYPTION_KEY or JWT_SECRET).");
  return crypto.createHash("sha256").update(`google-ads:${material}`).digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), body.toString("base64")].join(":");
}

export function decryptSecret(stored: string): string {
  const [version, iv, tag, body] = stored.split(":");
  if (version !== "v1" || !iv || !tag || !body) throw new Error("Stored Google Ads credential is unreadable.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString("utf8");
}

// --- OAuth (one-time Google sign-in) ---

export type OAuthClientConfig = { clientId: string; clientSecret: string };

export function buildAuthUrl(cfg: OAuthClientConfig, redirectUri: string, state: string): string {
  const client = new OAuth2Client({ ...cfg, redirectUri });
  return client.generateAuthUrl({
    access_type: "offline",
    // Force the consent screen so Google always returns a refresh token.
    prompt: "consent",
    scope: [GOOGLE_ADS_SCOPE],
    state,
  });
}

/** Exchange the sign-in code for a refresh token. Returns null if Google didn't issue one. */
export async function exchangeCodeForRefreshToken(
  cfg: OAuthClientConfig,
  redirectUri: string,
  code: string
): Promise<string | null> {
  const client = new OAuth2Client({ ...cfg, redirectUri });
  const { tokens } = await client.getToken(code);
  return tokens.refresh_token ?? null;
}

// --- API calls ---

export type GoogleAdsCredentials = OAuthClientConfig & {
  developerToken: string;
  refreshToken: string;
  /** Manager (MCC) customer ID, digits only. */
  managerCustomerId: string;
  /** Set by callers so a dead refresh token can be recorded on the company row. */
  companyId?: string;
};

/** "123-456-7890" / "1234567890" → "1234567890"; null if it isn't a 10-digit ID. */
export function normalizeCustomerId(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  return digits.length === 10 ? digits : null;
}

export function formatCustomerId(digits: string): string {
  return digits.length === 10 ? `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}` : digits;
}

function friendlyError(err: any): Error {
  const status = err?.response?.status;
  const apiError = err?.response?.data?.error;
  const detail = apiError?.details?.[0]?.errors?.[0];
  const code = detail?.errorCode ? String(Object.values(detail.errorCode)[0] ?? "") : "";

  if (isInvalidGrant(err)) {
    return new Error(GOOGLE_ADS_LOGIN_EXPIRED);
  }
  if (code === "DEVELOPER_TOKEN_NOT_APPROVED") {
    return new Error("The developer token only has test access, so it can't reach real accounts yet.");
  }
  if (code === "DEVELOPER_TOKEN_INVALID" || code === "INVALID_DEVELOPER_TOKEN") {
    return new Error("Google rejected the developer token. Check it was copied exactly from API Center.");
  }
  if (code === "USER_PERMISSION_DENIED") {
    return new Error(
      "Permission denied. The Google account that signed in needs access to this manager account, and the manager ID must be exactly right."
    );
  }
  if (status === 401) {
    return new Error(GOOGLE_ADS_LOGIN_EXPIRED);
  }
  // Anything else: pass Google's own explanation through, with its error code.
  const message = detail?.message || apiError?.message || err?.message || "Google Ads request failed.";
  return new Error(code ? `${message} (${code})` : message);
}

/** Record a dead Ads refresh token when Google says invalid_grant. */
export async function rememberDeadAdsLogin(creds: GoogleAdsCredentials, err: unknown): Promise<void> {
  if (isInvalidGrant(err) && creds.companyId) {
    await markGoogleAdsLoginDead(creds.companyId);
  }
}

/** Run a GAQL query against one customer (through the manager account), following pagination. */
export async function search<T>(creds: GoogleAdsCredentials, customerId: string, query: string): Promise<T[]> {
  const client = new OAuth2Client({ clientId: creds.clientId, clientSecret: creds.clientSecret });
  client.setCredentials({ refresh_token: creds.refreshToken });

  const out: T[] = [];
  let pageToken: string | undefined;
  try {
    do {
      const res = await client.request<{ results?: T[]; nextPageToken?: string }>({
        url: `${API_BASE}/customers/${customerId}/googleAds:search`,
        method: "POST",
        headers: {
          "developer-token": creds.developerToken,
          "login-customer-id": creds.managerCustomerId,
        },
        data: pageToken ? { query, pageToken } : { query },
      });
      out.push(...(res.data.results ?? []));
      pageToken = res.data.nextPageToken || undefined;
    } while (pageToken);
  } catch (err) {
    await rememberDeadAdsLogin(creds, err);
    throw friendlyError(err);
  }
  return out;
}

export type GoogleAdsClientAccount = {
  customerId: string;
  name: string;
  currencyCode: string | null;
  timeZone: string | null;
  isManager: boolean;
  isTestAccount: boolean;
  status: string | null;
};

/** Every account under the manager account (any depth), excluding the manager itself. */
export async function listClientAccounts(creds: GoogleAdsCredentials): Promise<GoogleAdsClientAccount[]> {
  type Row = {
    customerClient?: {
      id?: string;
      descriptiveName?: string;
      currencyCode?: string;
      timeZone?: string;
      manager?: boolean;
      testAccount?: boolean;
      status?: string;
    };
  };
  const rows = await search<Row>(
    creds,
    creds.managerCustomerId,
    "SELECT customer_client.id, customer_client.descriptive_name, customer_client.currency_code, " +
      "customer_client.time_zone, customer_client.manager, customer_client.test_account, " +
      "customer_client.status FROM customer_client WHERE customer_client.level > 0"
  );

  const byId = new Map<string, GoogleAdsClientAccount>();
  for (const r of rows) {
    const c = r.customerClient;
    const customerId = c?.id ? String(c.id) : "";
    if (!customerId) continue;
    byId.set(customerId, {
      customerId,
      name: c?.descriptiveName || formatCustomerId(customerId),
      currencyCode: c?.currencyCode ?? null,
      timeZone: c?.timeZone ?? null,
      isManager: Boolean(c?.manager),
      isTestAccount: Boolean(c?.testAccount),
      status: c?.status ?? null,
    });
  }
  return [...byId.values()];
}

export type GoogleAdsAccountMetrics = {
  /** Spend in the account's own currency. */
  cost: number;
  clicks: number;
  impressions: number;
  conversions: number;
};

/** Account totals for the last 30 days. */
export async function accountMetricsLast30Days(
  creds: GoogleAdsCredentials,
  customerId: string
): Promise<GoogleAdsAccountMetrics> {
  type Row = {
    metrics?: { costMicros?: string; clicks?: string; impressions?: string; conversions?: number };
  };
  const rows = await search<Row>(
    creds,
    customerId,
    "SELECT metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions " +
      "FROM customer WHERE segments.date DURING LAST_30_DAYS"
  );
  const totals: GoogleAdsAccountMetrics = { cost: 0, clicks: 0, impressions: 0, conversions: 0 };
  for (const r of rows) {
    totals.cost += Number(r.metrics?.costMicros ?? 0) / 1_000_000;
    totals.clicks += Number(r.metrics?.clicks ?? 0);
    totals.impressions += Number(r.metrics?.impressions ?? 0);
    totals.conversions += Number(r.metrics?.conversions ?? 0);
  }
  totals.cost = Math.round(totals.cost * 100) / 100;
  totals.conversions = Math.round(totals.conversions * 10) / 10;
  return totals;
}
