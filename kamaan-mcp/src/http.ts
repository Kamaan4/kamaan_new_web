#!/usr/bin/env node
/**
 * Online entry point: the same Kamaan tools as index.ts, served over Streamable
 * HTTP at `/mcp` so Claude can use them from any device (claude.ai, desktop,
 * mobile) as a custom connector.
 *
 * Sign-in: there is no shared service account here. Claude sends the person's
 * own OAuth access token (issued by the Ops server's sign-in pages, see
 * kamaan_ops/server/src/mcp-oauth.ts) and every API call runs as that person,
 * so Ops permissions apply exactly as they do in the dashboard.
 *
 * Stateless: each POST builds a fresh server, so nothing is kept between
 * requests and the process can restart at any time.
 */

import { createHash } from "node:crypto";
import express, { type Request, type Response } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { requireBearerAuth } from "@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js";
import { InvalidTokenError, ServerError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import { getOAuthProtectedResourceMetadataUrl } from "@modelcontextprotocol/sdk/server/auth/router.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";

import { API_BASE_URL, REQUEST_TIMEOUT_MS, SERVER_NAME, SERVER_VERSION } from "./constants.js";
import { withRequestToken } from "./services/apiClient.js";
import { buildServer } from "./server.js";

/** Public origin people reach the site on. Must match MCP_PUBLIC_URL in the Ops server. */
const PUBLIC_URL = (
  process.env.MCP_PUBLIC_URL || (process.env.NODE_ENV === "production" ? "https://kamaansolutions.com" : "")
).replace(/\/+$/, "");
const PORT = Number.parseInt(process.env.MCP_HTTP_PORT || "4101", 10);
const HOST = process.env.MCP_HTTP_HOST || "127.0.0.1";

/** How long a token that Ops accepted is trusted before asking Ops again. */
const VERIFY_CACHE_MS = 60_000;

if (!PUBLIC_URL) {
  console.error("[kamaan-mcp] ERROR: MCP_PUBLIC_URL is not set (e.g. https://kamaansolutions.com).");
  process.exit(1);
}

const resourceUrl = new URL(`${PUBLIC_URL}/mcp`);
const resourceMetadataUrl = getOAuthProtectedResourceMetadataUrl(resourceUrl);

/** Read a JWT's claims without checking the signature (Ops does that). */
function readClaims(token: string): { exp?: number; kind?: string; client_id?: string } | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

const verified = new Map<string, { until: number; info: AuthInfo }>();

async function verifyAccessToken(token: string): Promise<AuthInfo> {
  const key = createHash("sha256").update(token).digest("hex");
  const hit = verified.get(key);
  if (hit && hit.until > Date.now()) return hit.info;

  const claims = readClaims(token);
  // Only tokens issued through the Claude sign-in flow, not dashboard sessions.
  if (!claims || claims.kind !== "mcp" || typeof claims.exp !== "number") {
    throw new InvalidTokenError("Not a Kamaan connector token");
  }
  if (claims.exp * 1000 <= Date.now()) {
    throw new InvalidTokenError("Token has expired");
  }

  let status: number;
  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    status = res.status;
  } catch {
    throw new ServerError("Could not reach the Ops server to check the sign-in");
  }
  if (status === 401 || status === 404) throw new InvalidTokenError("Sign-in is no longer valid");
  if (status < 200 || status >= 300) throw new ServerError(`Ops sign-in check failed (status ${status})`);

  const info: AuthInfo = {
    token,
    clientId: claims.client_id ?? "",
    scopes: [],
    expiresAt: claims.exp,
    resource: resourceUrl,
  };
  if (verified.size > 1000) verified.clear();
  verified.set(key, { until: Math.min(Date.now() + VERIFY_CACHE_MS, claims.exp * 1000), info });
  return info;
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "5mb" }));

app.get("/healthz", (_req, res) => {
  res.json({ ok: true, name: SERVER_NAME, version: SERVER_VERSION });
});

const auth = requireBearerAuth({ verifier: { verifyAccessToken }, resourceMetadataUrl });

app.post("/mcp", auth, async (req: Request & { auth?: AuthInfo }, res: Response) => {
  const server = buildServer({ localFiles: false });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", () => {
    void transport.close();
    void server.close();
  });
  try {
    await server.connect(transport);
    await withRequestToken(req.auth!.token, () => transport.handleRequest(req, res, req.body));
  } catch (err) {
    console.error("[kamaan-mcp] request failed:", err);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null });
    }
  }
});

// Stateless server: no standalone event stream and no sessions to end.
const methodNotAllowed = (_req: Request, res: Response) => {
  res
    .status(405)
    .set("Allow", "POST")
    .json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed." }, id: null });
};
app.get("/mcp", auth, methodNotAllowed);
app.delete("/mcp", auth, methodNotAllowed);

app.listen(PORT, HOST, () => {
  console.error(`[kamaan-mcp] ${SERVER_NAME} v${SERVER_VERSION} online at ${resourceUrl.href} (listening ${HOST}:${PORT}, API: ${API_BASE_URL})`);
});
