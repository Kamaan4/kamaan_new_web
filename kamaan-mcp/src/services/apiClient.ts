/**
 * HTTP client for the Kamaan Billing/Ops API.
 *
 * Local (stdio) mode authenticates as the scoped "Claude" service account:
 * either a pre-issued JWT (KAMAAN_SERVICE_TOKEN) or email/password that we
 * exchange for a JWT and refresh automatically on 401 (tokens expire after 7
 * days server-side).
 *
 * Online (HTTP) mode runs each request inside `withRequestToken`, so calls use
 * the signed-in person's own token instead. That token is never refreshed
 * here: Claude refreshes it through the sign-in server when it expires.
 */

import { AsyncLocalStorage } from "node:async_hooks";
import axios, { AxiosError, type AxiosInstance, type Method } from "axios";
import {
  API_BASE_URL,
  REQUEST_TIMEOUT_MS,
  SERVICE_EMAIL,
  SERVICE_PASSWORD,
  SERVICE_TOKEN,
} from "../constants.js";

const http: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { Accept: "application/json" },
  // We handle non-2xx ourselves so error messages stay actionable.
  validateStatus: () => true,
});

let cachedToken: string | null = SERVICE_TOKEN || null;

const requestToken = new AsyncLocalStorage<string>();

/** Run `fn` so every API call made inside it uses `token` (online mode). */
export function withRequestToken<T>(token: string, fn: () => T): T {
  return requestToken.run(token, fn);
}

/** True when we can re-authenticate without operator intervention. */
function canRefresh(): boolean {
  return Boolean(SERVICE_EMAIL && SERVICE_PASSWORD);
}

async function login(): Promise<string> {
  if (!canRefresh()) {
    throw new ApiError(
      "Not authenticated and no credentials to log in with. Set KAMAAN_SERVICE_TOKEN, " +
        "or KAMAAN_SERVICE_EMAIL + KAMAAN_SERVICE_PASSWORD in the MCP environment.",
      401,
    );
  }
  const res = await http.post("/api/auth/login", {
    email: SERVICE_EMAIL,
    password: SERVICE_PASSWORD,
  });
  if (res.status >= 200 && res.status < 300 && typeof res.data?.token === "string") {
    cachedToken = res.data.token;
    return cachedToken!;
  }
  throw new ApiError(
    `Login failed for service account "${SERVICE_EMAIL}" (status ${res.status}). ` +
      `Check the credentials and that the account exists in the ops platform.`,
    res.status,
  );
}

async function ensureToken(): Promise<string> {
  if (cachedToken) return cachedToken;
  return login();
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface RequestOptions {
  params?: Record<string, unknown>;
  data?: unknown;
}

/**
 * Make an authenticated request to `/api/<path>`. Retries once after a fresh
 * login if the token was rejected (and we have credentials to refresh).
 */
export async function apiRequest<T = unknown>(
  method: Method,
  path: string,
  opts: RequestOptions = {},
): Promise<T> {
  const url = `/api/${path.replace(/^\/+/, "")}`;

  const send = async (token: string) =>
    http.request<T>({
      method,
      url,
      params: opts.params,
      data: opts.data,
      headers: { Authorization: `Bearer ${token}` },
    });

  const perRequest = requestToken.getStore();
  let token = perRequest ?? (await ensureToken());
  let res = await send(token);

  if (res.status === 401 && !perRequest && canRefresh()) {
    cachedToken = null;
    token = await login();
    res = await send(token);
  }

  if (res.status >= 200 && res.status < 300) {
    return res.data;
  }

  const body = res.data as { message?: string; code?: string; error?: string } | undefined;
  const detail = body?.message || body?.error || `Request failed with status ${res.status}`;
  throw new ApiError(detail, res.status, body?.code);
}

/** Convert any thrown error into a clear, agent-actionable string. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    const codeSuffix = error.code ? ` [${error.code}]` : "";
    switch (error.status) {
      case 400:
        return `Error: ${error.message}${codeSuffix} (bad request — check required fields and formats).`;
      case 401:
        return `Error: ${error.message} (authentication failed).`;
      case 403:
        return `Error: ${error.message}${codeSuffix} (the Claude service account lacks permission/role for this action).`;
      case 404:
        return `Error: ${error.message} (not found — verify the id belongs to your company).`;
      case 409:
        return `Error: ${error.message}${codeSuffix} (conflict — the resource already exists).`;
      default:
        return `Error: ${error.message}${codeSuffix} (status ${error.status}).`;
    }
  }
  if (error instanceof AxiosError) {
    if (error.code === "ECONNREFUSED" || error.code === "ENOTFOUND") {
      return `Error: Cannot reach the ops API at ${API_BASE_URL}. Is the billing server running and KAMAAN_API_URL correct?`;
    }
    if (error.code === "ECONNABORTED") {
      return "Error: Request timed out. Try again or narrow the query.";
    }
  }
  return `Error: Unexpected error: ${error instanceof Error ? error.message : String(error)}`;
}
