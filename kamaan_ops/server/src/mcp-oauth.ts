/**
 * Sign-in server for the online Claude connector (kamaan-mcp/src/http.ts).
 *
 * Claude connects to https://<site>/mcp. That endpoint answers "sign in first"
 * and points Claude here. This file is a small OAuth 2.1 server (built on the
 * MCP SDK's router, which handles PKCE, client registration and the metadata
 * documents) that shows a Kamaan sign-in page, checks the person's normal Ops
 * email and password, and gives Claude:
 *
 *  - an access token: a 1-hour Ops JWT with `kind: "mcp"`. requireAuth accepts
 *    it like any session, so the connector acts as that person with their
 *    exact permissions;
 *  - a refresh token: random, 90 days, stored only as a SHA-256 hash and
 *    replaced on every use. Reusing an old one cancels that sign-in entirely.
 *
 * Only OWNER and ADMIN accounts may connect. Only Claude's own redirect
 * addresses (plus loopback, for Claude Code) can register, so nobody can
 * register a look-alike app that sends tokens elsewhere.
 *
 * Public paths (the gateway forwards them here from the site root):
 *   /.well-known/oauth-authorization-server
 *   /.well-known/oauth-protected-resource/mcp
 *   /authorize  /token  /register  /revoke  /oauth/approve
 *
 * Off unless MCP_PUBLIC_URL is set (production defaults to the live site).
 */

import crypto from "crypto";
import express, { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import type { AuthorizationParams, OAuthServerProvider } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { OAuthRegisteredClientsStore } from "@modelcontextprotocol/sdk/server/auth/clients.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import {
  InvalidClientMetadataError,
  InvalidGrantError,
  InvalidTokenError,
} from "@modelcontextprotocol/sdk/server/auth/errors.js";
import type {
  OAuthClientInformationFull,
  OAuthTokenRevocationRequest,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import prisma from "./prisma";

const ACCESS_TOKEN_SECONDS = 60 * 60;
const REFRESH_TOKEN_DAYS = 90;
const SIGN_IN_PAGE_MINUTES = 15;
const CODE_SECONDS = 120;
const ALLOWED_ROLES = new Set(["OWNER", "ADMIN"]);
const MAX_REGISTERED_CLIENTS = 200;

/** Where Claude's sign-in may send people back to. Extend with MCP_OAUTH_REDIRECT_HOSTS (comma list). */
const REDIRECT_HOSTS = new Set(
  ["claude.ai", "claude.com", ...(process.env.MCP_OAUTH_REDIRECT_HOSTS || "").split(",")]
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),
);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function publicUrl(): string {
  const raw = process.env.MCP_PUBLIC_URL || (process.env.NODE_ENV === "production" ? "https://kamaansolutions.com" : "");
  return raw.replace(/\/+$/, "");
}

function jwtSecret(): string {
  return process.env.JWT_SECRET!;
}

const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");
const randomToken = () => crypto.randomBytes(32).toString("base64url");

/**
 * The visitor's IP. Ops sits behind the gateway (loopback), which sits behind
 * Render; Render appends the real address as the LAST X-Forwarded-For entry.
 */
function clientIp(req: Request): string {
  const socketIp = req.socket.remoteAddress || "";
  const fromLoopback = socketIp === "127.0.0.1" || socketIp === "::1" || socketIp === "::ffff:127.0.0.1";
  const fwd = req.headers["x-forwarded-for"];
  if (fromLoopback && typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",").pop()!.trim();
  }
  return socketIp;
}

const sdkRateLimit = { keyGenerator: clientIp, validate: false } as const;

// ── In-memory, short-lived state (single Ops process; a restart just means "try again") ──

interface PendingSignIn {
  client: OAuthClientInformationFull;
  params: AuthorizationParams;
  expiresAt: number;
}
interface IssuedCode {
  clientId: string;
  userId: string;
  codeChallenge: string;
  redirectUri: string;
  expiresAt: number;
}

const pendingSignIns = new Map<string, PendingSignIn>();
const issuedCodes = new Map<string, IssuedCode>();

function sweep(): void {
  const now = Date.now();
  for (const [k, v] of pendingSignIns) if (v.expiresAt <= now) pendingSignIns.delete(k);
  for (const [k, v] of issuedCodes) if (v.expiresAt <= now) issuedCodes.delete(k);
}

/** Wrong-password limiter: 8 per address and 40 overall per 15 minutes. */
const failures = new Map<string, { count: number; resetAt: number }>();
const FAIL_WINDOW_MS = 15 * 60 * 1000;
function tooManyFailures(ip: string): boolean {
  const now = Date.now();
  const mine = failures.get(ip);
  const all = failures.get("*");
  return Boolean((mine && mine.resetAt > now && mine.count >= 8) || (all && all.resetAt > now && all.count >= 40));
}
function recordFailure(ip: string): void {
  const now = Date.now();
  for (const key of [ip, "*"]) {
    const cur = failures.get(key);
    if (!cur || cur.resetAt <= now) failures.set(key, { count: 1, resetAt: now + FAIL_WINDOW_MS });
    else cur.count += 1;
  }
}

// ── Registered apps ──

function checkRedirectUri(uri: string): void {
  let u: URL;
  try {
    u = new URL(uri);
  } catch {
    throw new InvalidClientMetadataError(`Invalid redirect URI: ${uri}`);
  }
  if (LOOPBACK_HOSTS.has(u.hostname) && (u.protocol === "http:" || u.protocol === "https:")) return;
  if (u.protocol === "https:" && REDIRECT_HOSTS.has(u.hostname.toLowerCase())) return;
  throw new InvalidClientMetadataError(`Redirect URI not allowed for the Kamaan connector: ${u.origin}`);
}

const clientsStore: OAuthRegisteredClientsStore = {
  async getClient(clientId) {
    const row = await prisma.oAuthClient.findUnique({ where: { id: clientId } });
    return row ? (row.data as unknown as OAuthClientInformationFull) : undefined;
  },
  async registerClient(client) {
    const full = client as OAuthClientInformationFull;
    if (!full.client_id) throw new InvalidClientMetadataError("Missing client_id");
    if (!full.redirect_uris?.length) throw new InvalidClientMetadataError("At least one redirect URI is required");
    full.redirect_uris.forEach((uri) => checkRedirectUri(String(uri)));
    if ((await prisma.oAuthClient.count()) >= MAX_REGISTERED_CLIENTS) {
      throw new InvalidClientMetadataError("Too many registered apps");
    }
    await prisma.oAuthClient.create({ data: { id: full.client_id, data: full as object } });
    return full;
  },
};

// ── Tokens ──

async function issueTokens(clientId: string, userId: string): Promise<OAuthTokens> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, companyId: true, role: true, email: true },
  });
  if (!user || !ALLOWED_ROLES.has(user.role)) {
    throw new InvalidGrantError("This account can no longer connect Claude");
  }

  const accessToken = jwt.sign(
    { sub: user.id, companyId: user.companyId, role: user.role, email: user.email, kind: "mcp", client_id: clientId },
    jwtSecret(),
    { expiresIn: ACCESS_TOKEN_SECONDS, audience: `${publicUrl()}/mcp` },
  );

  const refreshToken = randomToken();
  await prisma.$transaction([
    prisma.oAuthRefreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } }),
    prisma.oAuthRefreshToken.create({
      data: {
        tokenHash: sha256(refreshToken),
        clientId,
        userId: user.id,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_SECONDS,
    refresh_token: refreshToken,
  };
}

const provider: OAuthServerProvider = {
  get clientsStore() {
    return clientsStore;
  },

  async authorize(client, params, res) {
    sweep();
    const requestId = randomToken();
    pendingSignIns.set(requestId, { client, params, expiresAt: Date.now() + SIGN_IN_PAGE_MINUTES * 60 * 1000 });
    sendSignInPage(res, { requestId, client, redirectUri: params.redirectUri });
  },

  async challengeForAuthorizationCode(client, authorizationCode) {
    const code = issuedCodes.get(authorizationCode);
    if (!code || code.clientId !== client.client_id || code.expiresAt <= Date.now()) {
      throw new InvalidGrantError("Invalid or expired authorization code");
    }
    return code.codeChallenge;
  },

  async exchangeAuthorizationCode(client, authorizationCode, _codeVerifier, redirectUri) {
    const code = issuedCodes.get(authorizationCode);
    // One use only, whatever happens next.
    issuedCodes.delete(authorizationCode);
    if (!code || code.clientId !== client.client_id || code.expiresAt <= Date.now()) {
      throw new InvalidGrantError("Invalid or expired authorization code");
    }
    if (redirectUri !== undefined && redirectUri !== code.redirectUri) {
      throw new InvalidGrantError("redirect_uri does not match the sign-in request");
    }
    return issueTokens(client.client_id, code.userId);
  },

  async exchangeRefreshToken(client, refreshToken) {
    const row = await prisma.oAuthRefreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) } });
    if (!row || row.clientId !== client.client_id) {
      throw new InvalidGrantError("Invalid refresh token");
    }
    if (row.revokedAt) {
      // An already-replaced token came back: assume it leaked and end this sign-in everywhere.
      await prisma.oAuthRefreshToken.updateMany({
        where: { userId: row.userId, clientId: row.clientId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new InvalidGrantError("Refresh token was already used; please connect again");
    }
    if (row.expiresAt <= new Date()) {
      throw new InvalidGrantError("Refresh token has expired; please connect again");
    }
    const claimed = await prisma.oAuthRefreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count !== 1) throw new InvalidGrantError("Refresh token was already used");
    return issueTokens(client.client_id, row.userId);
  },

  async verifyAccessToken(token): Promise<AuthInfo> {
    try {
      const claims = jwt.verify(token, jwtSecret()) as jwt.JwtPayload;
      if (claims.kind !== "mcp" || typeof claims.exp !== "number") throw new Error("wrong kind");
      return {
        token,
        clientId: String(claims.client_id ?? ""),
        scopes: [],
        expiresAt: claims.exp,
      };
    } catch {
      throw new InvalidTokenError("Invalid or expired access token");
    }
  },

  async revokeToken(client, request: OAuthTokenRevocationRequest) {
    await prisma.oAuthRefreshToken.updateMany({
      where: { tokenHash: sha256(request.token), clientId: client.client_id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
};

// ── Sign-in page ──

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}

interface PageOptions {
  requestId?: string;
  client?: OAuthClientInformationFull;
  redirectUri?: string;
  email?: string;
  error?: string;
  message?: string;
}

function sendSignInPage(res: Response, opts: PageOptions, status = 200): void {
  const appName = opts.client?.client_name || "Claude";
  let returnHost = "";
  try {
    if (opts.redirectUri) returnHost = new URL(opts.redirectUri).host;
  } catch {
    /* shown blank */
  }

  const body = opts.requestId
    ? `
      <p class="lede"><strong>${escapeHtml(appName)}</strong> wants to connect to Kamaan Ops as you.
      It will be able to see and do what your account can, using the same safety checks as the dashboard.</p>
      ${opts.error ? `<p class="error" role="alert">${escapeHtml(opts.error)}</p>` : ""}
      <form method="post" action="/oauth/approve" autocomplete="on">
        <input type="hidden" name="request_id" value="${escapeHtml(opts.requestId)}" />
        <label>Email<input type="email" name="email" required autocomplete="username" value="${escapeHtml(opts.email || "")}" /></label>
        <label>Password<input type="password" name="password" required autocomplete="current-password" /></label>
        <button type="submit" name="decision" value="allow">Sign in and allow</button>
        <button type="submit" name="decision" value="deny" class="secondary" formnovalidate>Cancel</button>
      </form>
      ${returnHost ? `<p class="fine">You'll be sent back to <strong>${escapeHtml(returnHost)}</strong>.</p>` : ""}`
    : `<p class="lede">${escapeHtml(opts.message || "Something went wrong.")}</p>`;

  res
    .status(status)
    .set({
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'; base-uri 'none'",
      "Referrer-Policy": "no-referrer",
    })
    .send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>Connect Claude · Kamaan</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600&family=Playfair+Display:wght@600&display=swap" />
  <style>
    :root { --brand-ink:#0a0a0a; --brand-ivory:#fffddb; --brand-charcoal:#141414; --brand-graphite:#3a3a3a;
            --brand-orange:#ff4d1c; --brand-orange-deep:#e84030; --brand-slate:#70819e; }
    * { box-sizing: border-box; }
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px 16px;
           background:var(--brand-ink); color:var(--brand-ivory); font-family:'DM Sans',system-ui,sans-serif; }
    main { width:100%; max-width:420px; background:var(--brand-charcoal); border:1px solid var(--brand-graphite);
           border-radius:16px; padding:32px 28px; }
    .mark { font-family:'DM Sans',system-ui,sans-serif; font-weight:600; letter-spacing:.18em; font-size:12px;
            color:var(--brand-orange); text-transform:uppercase; margin:0 0 12px; }
    h1 { font-family:'Playfair Display',Georgia,serif; font-weight:600; font-size:28px; margin:0 0 12px; }
    .lede { line-height:1.5; margin:0 0 20px; color:#e8e4dc; }
    label { display:block; font-size:14px; margin:0 0 14px; }
    input { display:block; width:100%; margin-top:6px; padding:12px 14px; border-radius:10px; font:inherit;
            border:1px solid var(--brand-graphite); background:var(--brand-ink); color:var(--brand-ivory); }
    input:focus { outline:2px solid var(--brand-orange); outline-offset:1px; }
    button { display:block; width:100%; padding:13px; margin-top:10px; border:0; border-radius:10px; font:inherit;
             font-weight:600; cursor:pointer; background:var(--brand-orange); color:var(--brand-ink); }
    button:hover { background:var(--brand-orange-deep); }
    button.secondary { background:transparent; color:var(--brand-ivory); border:1px solid var(--brand-graphite); }
    .error { background:rgba(232,64,48,.15); border:1px solid var(--brand-orange-deep); padding:10px 12px;
             border-radius:10px; margin:0 0 16px; }
    .fine { font-size:13px; color:var(--brand-slate); margin:18px 0 0; }
  </style>
</head>
<body>
  <main>
    <p class="mark">Kamaan Ops</p>
    <h1>Connect Claude</h1>
    ${body}
  </main>
</body>
</html>`);
}

function redirectWith(res: Response, redirectUri: string, params: Record<string, string | undefined>): void {
  const target = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) target.searchParams.set(k, v);
  res.redirect(302, target.href);
}

/** POST /oauth/approve — the sign-in page's form. */
async function handleApprove(req: Request, res: Response): Promise<void> {
  sweep();
  const requestId = typeof req.body?.request_id === "string" ? req.body.request_id : "";
  const pending = pendingSignIns.get(requestId);
  if (!pending) {
    sendSignInPage(res, { message: "This sign-in page has expired. Go back to Claude and choose Connect again." }, 400);
    return;
  }
  const { client, params } = pending;

  if (req.body?.decision === "deny") {
    pendingSignIns.delete(requestId);
    redirectWith(res, params.redirectUri, { error: "access_denied", error_description: "Sign-in was cancelled", state: params.state });
    return;
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const page = { requestId, client, redirectUri: params.redirectUri, email };
  const ip = clientIp(req);

  if (tooManyFailures(ip)) {
    sendSignInPage(res, { ...page, error: "Too many wrong attempts. Wait 15 minutes and try again." }, 429);
    return;
  }

  const user = email ? await prisma.user.findUnique({ where: { email }, select: { id: true, role: true, passwordHash: true } }) : null;
  const valid = Boolean(user?.passwordHash && password && (await bcrypt.compare(password, user.passwordHash)));
  if (!user || !valid) {
    recordFailure(ip);
    sendSignInPage(res, { ...page, error: "That email and password didn't match." }, 401);
    return;
  }
  if (!ALLOWED_ROLES.has(user.role)) {
    sendSignInPage(res, { ...page, error: "Only Owner and Admin accounts can connect Claude." }, 403);
    return;
  }

  pendingSignIns.delete(requestId);
  const code = randomToken();
  issuedCodes.set(code, {
    clientId: client.client_id,
    userId: user.id,
    codeChallenge: params.codeChallenge,
    redirectUri: params.redirectUri,
    expiresAt: Date.now() + CODE_SECONDS * 1000,
  });
  redirectWith(res, params.redirectUri, { code, state: params.state });
}

/** Router to mount at the Ops app root. Returns null when the connector is switched off. */
export function createMcpOAuthRouter(): Router | null {
  const base = publicUrl();
  if (!base) return null;

  const router = Router();
  router.use(
    mcpAuthRouter({
      provider,
      issuerUrl: new URL(base),
      resourceServerUrl: new URL(`${base}/mcp`),
      resourceName: "Kamaan Ops",
      authorizationOptions: { rateLimit: sdkRateLimit },
      tokenOptions: { rateLimit: sdkRateLimit },
      revocationOptions: { rateLimit: sdkRateLimit },
      // Claude keeps its registration indefinitely, so its secret must not expire.
      clientRegistrationOptions: { rateLimit: sdkRateLimit, clientSecretExpirySeconds: 0 },
    }),
  );
  router.post("/oauth/approve", express.urlencoded({ extended: false }), (req, res) => {
    handleApprove(req, res).catch((err) => {
      console.error("[mcp-oauth] approve failed:", err);
      sendSignInPage(res, { message: "Something went wrong signing in. Go back to Claude and try again." }, 500);
    });
  });
  // Any other discovery address Claude probes (e.g. the root protected-resource document) must be a
  // real 404, not the Ops app's HTML page, which would read as a broken 200 response.
  router.use("/.well-known", (_req, res) => {
    res.status(404).json({ error: "not_found" });
  });
  console.info(`[mcp-oauth] Claude connector sign-in enabled for ${base}/mcp`);
  return router;
}
