import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import { CS_GOOGLE_STATE_KIND, completeCsGoogleSignIn } from "./cs-google";
import {
  accountMetricsLast30Days,
  buildAuthUrl,
  decryptSecret,
  encryptSecret,
  exchangeCodeForRefreshToken,
  formatCustomerId,
  listClientAccounts,
  normalizeCustomerId,
  type GoogleAdsCredentials,
} from "./google-ads-api";
import { googleLoginAlerts } from "./google-login-status";

/**
 * Marketing › Google Ads.
 *
 * One manager (MCC) connection per company, used to reach every client ad account:
 *   1. The operator saves the manager ID, developer token and OAuth client (PUT /google-ads/connection).
 *   2. They sign in with Google once (/google-ads/oauth/start → /oauth/callback), which
 *      stores a refresh token.
 *   3. We list the client accounts under the manager, pull each one's last-30-day
 *      totals, and cache both on GoogleAdsAccount rows.
 * Secrets are write-only: they are encrypted on save and never returned by any route.
 */
const router = Router();

const viewAds = [requireAuth, attachPermissions, requirePermission("marketing.view")] as const;
const manageAds = [requireAuth, attachPermissions, requirePermission("marketing.manage")] as const;

/** How long cached account data is considered fresh before GET /google-ads/accounts re-syncs. */
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const CALLBACK_PATH = "/google-ads/oauth/callback";
const APP_PAGE_PATH = "/app/marketing/google-ads";
/** Client accounts synced at once, to stay well inside Google's rate limits. */
const SYNC_CONCURRENCY = 5;

type ConnectionRow = NonNullable<Awaited<ReturnType<typeof prisma.googleAdsConnection.findUnique>>>;

function connectionState(conn: ConnectionRow | null) {
  return {
    saved: Boolean(conn),
    connected: conn?.status === "CONNECTED",
    status: conn ? conn.status : "NOT_CONNECTED",
    managerCustomerId: conn ? formatCustomerId(conn.managerCustomerId) : null,
    oauthClientId: conn?.oauthClientId ?? null,
    lastSyncedAt: conn?.lastSyncedAt ? conn.lastSyncedAt.toISOString() : null,
    lastError: conn?.lastError ?? null,
  };
}

function credentialsFor(conn: ConnectionRow): GoogleAdsCredentials {
  if (!conn.refreshTokenEnc) throw new Error("Sign in with Google to finish connecting.");
  return {
    clientId: conn.oauthClientId,
    clientSecret: decryptSecret(conn.oauthClientSecretEnc),
    developerToken: decryptSecret(conn.developerTokenEnc),
    refreshToken: decryptSecret(conn.refreshTokenEnc),
    managerCustomerId: conn.managerCustomerId,
    companyId: conn.companyId,
  };
}

/**
 * Refresh the account list and each account's last-30-day totals for one company.
 * Never throws — a failure is recorded on the connection row as status=ERROR.
 */
async function syncCompany(conn: ConnectionRow): Promise<void> {
  const companyId = conn.companyId;
  try {
    const creds = credentialsFor(conn);
    const remote = await listClientAccounts(creds);

    for (const a of remote) {
      const fields = {
        name: a.name,
        currencyCode: a.currencyCode,
        timeZone: a.timeZone,
        isManager: a.isManager,
        isTestAccount: a.isTestAccount,
        status: a.status,
      };
      await prisma.googleAdsAccount.upsert({
        where: { companyId_customerId: { companyId, customerId: a.customerId } },
        create: { companyId, customerId: a.customerId, ...fields },
        update: fields,
      });
    }
    // Accounts no longer under the manager drop off the list.
    await prisma.googleAdsAccount.deleteMany({
      where: { companyId, customerId: { notIn: remote.map((a) => a.customerId) } },
    });

    // Only live, non-manager accounts have spend to report.
    const reportable = remote.filter((a) => !a.isManager && a.status === "ENABLED");
    for (let i = 0; i < reportable.length; i += SYNC_CONCURRENCY) {
      await Promise.all(
        reportable.slice(i, i + SYNC_CONCURRENCY).map(async (a) => {
          const where = { companyId_customerId: { companyId, customerId: a.customerId } };
          try {
            const metrics = await accountMetricsLast30Days(creds, a.customerId);
            await prisma.googleAdsAccount.update({
              where,
              data: { metricsJson: metrics, metricsError: null },
            });
          } catch (err: any) {
            await prisma.googleAdsAccount.update({
              where,
              data: { metricsError: err?.message || "Couldn't load this account's numbers." },
            });
          }
        })
      );
    }

    await prisma.googleAdsConnection.update({
      where: { companyId },
      data: { status: "CONNECTED", lastError: null, lastSyncedAt: new Date() },
    });
  } catch (err: any) {
    console.error("[google-ads] sync failed:", err?.message || err);
    await prisma.googleAdsConnection
      .update({
        where: { companyId },
        data: { status: "ERROR", lastError: err?.message || "Sync failed" },
      })
      .catch(() => undefined);
  }
}

async function listAccounts(companyId: string) {
  const rows = await prisma.googleAdsAccount.findMany({
    where: { companyId },
    orderBy: [{ name: "asc" }],
    include: { client: { select: { id: true, displayName: true } } },
  });
  return rows.map((a) => ({
    id: a.id,
    customerId: formatCustomerId(a.customerId),
    name: a.name,
    currencyCode: a.currencyCode,
    isManager: a.isManager,
    isTestAccount: a.isTestAccount,
    status: a.status,
    clientId: a.clientId,
    clientName: a.client?.displayName ?? null,
    metrics: a.metricsJson,
    metricsError: a.metricsError,
  }));
}

function isPrivateHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

/**
 * The browser tells us where the API is publicly reachable (e.g.
 * "https://kamaansolutions.com/kamaan_ops/api") so Google can send the user back to
 * the same origin they started on. It must be the page's own origin (the browser-set
 * Origin header, which page scripts can't forge) or our configured site (FRONTEND_URL,
 * with or without "www."), and https unless it's localhost. Google additionally only
 * honours redirect addresses registered on the OAuth client.
 * Returns the normalised base, or null if not allowed.
 */
export function allowedApiBase(raw: unknown, requestOrigin: string | undefined): string | null {
  if (typeof raw !== "string") return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (!isPrivateHost(url.hostname) && url.protocol !== "https:") return null;

  const bare = (h: string) => h.replace(/^www\./, "");
  let siteHost = "";
  try {
    siteHost = new URL(process.env.FRONTEND_URL || "").hostname;
  } catch {
    // FRONTEND_URL unset or not a URL — fall back to the Origin check alone.
  }
  const sameOrigin = Boolean(requestOrigin) && url.origin === requestOrigin;
  const ourSite = Boolean(siteHost) && bare(url.hostname) === bare(siteHost);
  if (!sameOrigin && !ourSite) return null;

  const path = url.pathname.replace(/\/+$/, "");
  if (!path.endsWith("/api")) return null;
  return `${url.origin}${path}`;
}

/** GET /google-logins — dead Ads / Client services Google sign-ins for the red banners. */
router.get("/google-logins", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    res.json(await googleLoginAlerts(user.companyId));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load Google login status" });
  }
});

/** GET /google-ads/connection — connection status (never includes secrets). */
router.get("/google-ads/connection", ...viewAds, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const conn = await prisma.googleAdsConnection.findUnique({ where: { companyId: user.companyId } });
    res.json(connectionState(conn));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load connection" });
  }
});

/**
 * PUT /google-ads/connection — save the manager account details.
 * Body: { managerCustomerId, oauthClientId, developerToken?, oauthClientSecret? }
 * The two secrets are required the first time and optional afterwards (blank = keep).
 */
router.put("/google-ads/connection", ...manageAds, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

    const managerCustomerId = normalizeCustomerId(str(body.managerCustomerId));
    if (!managerCustomerId) {
      return res.status(400).json({ message: "Manager account ID should be 10 digits, like 123-456-7890." });
    }
    const oauthClientId = str(body.oauthClientId);
    if (!oauthClientId) return res.status(400).json({ message: "Client ID is required." });
    const developerToken = str(body.developerToken);
    const oauthClientSecret = str(body.oauthClientSecret);

    const existing = await prisma.googleAdsConnection.findUnique({ where: { companyId: user.companyId } });
    if (!existing && (!developerToken || !oauthClientSecret)) {
      return res.status(400).json({ message: "Developer token and client secret are required." });
    }

    // A different Google sign-in app invalidates the old sign-in; a different
    // manager or token just needs a re-sync.
    const oauthChanged = Boolean(existing && (existing.oauthClientId !== oauthClientId || oauthClientSecret));
    const keepSignIn = Boolean(existing?.refreshTokenEnc) && !oauthChanged;

    const conn = await prisma.googleAdsConnection.upsert({
      where: { companyId: user.companyId },
      create: {
        companyId: user.companyId,
        managerCustomerId,
        oauthClientId,
        developerTokenEnc: encryptSecret(developerToken),
        oauthClientSecretEnc: encryptSecret(oauthClientSecret),
      },
      update: {
        managerCustomerId,
        oauthClientId,
        ...(developerToken ? { developerTokenEnc: encryptSecret(developerToken) } : {}),
        ...(oauthClientSecret ? { oauthClientSecretEnc: encryptSecret(oauthClientSecret) } : {}),
        ...(keepSignIn ? {} : { refreshTokenEnc: null, status: "PENDING" }),
        lastError: null,
      },
    });

    if (keepSignIn) await syncCompany(conn);
    const fresh = await prisma.googleAdsConnection.findUnique({ where: { companyId: user.companyId } });
    res.json(connectionState(fresh));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save connection" });
  }
});

/**
 * POST /google-ads/oauth/start — get the Google sign-in link. Body: { apiBaseUrl }
 * The browser then navigates to the returned URL.
 */
router.post("/google-ads/oauth/start", ...manageAds, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const conn = await prisma.googleAdsConnection.findUnique({ where: { companyId: user.companyId } });
    if (!conn) return res.status(400).json({ message: "Save your Google Ads details first." });

    const apiBase = allowedApiBase(req.body?.apiBaseUrl, req.headers.origin);
    if (!apiBase) return res.status(400).json({ message: "Sign-in can only be started from the Ops site." });

    const state = jwt.sign(
      { kind: "gads-oauth", sub: user.id, companyId: user.companyId, apiBase },
      process.env.JWT_SECRET!,
      { expiresIn: "10m" }
    );
    const url = buildAuthUrl(
      { clientId: conn.oauthClientId, clientSecret: decryptSecret(conn.oauthClientSecretEnc) },
      `${apiBase}${CALLBACK_PATH}`,
      state
    );
    res.json({ url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to start Google sign-in" });
  }
});

/**
 * GET /google-ads/oauth/callback — where Google sends the browser after sign-in.
 * No session header here (it's a plain redirect), so the signed `state` identifies
 * the company. Always ends by redirecting back to the Google Ads page.
 */
router.get(CALLBACK_PATH, async (req: Request, res: Response) => {
  let apiBase = "";
  let companyId = "";
  let kind = "";
  try {
    const decoded = jwt.verify(String(req.query.state || ""), process.env.JWT_SECRET!) as {
      kind?: string;
      companyId?: string;
      apiBase?: string;
    };
    const known = decoded.kind === "gads-oauth" || decoded.kind === CS_GOOGLE_STATE_KIND;
    if (!known || !decoded.companyId || !decoded.apiBase) throw new Error("bad state");
    apiBase = decoded.apiBase;
    companyId = decoded.companyId;
    kind = decoded.kind!;
  } catch {
    return res.status(400).type("text/plain").send("This sign-in link has expired. Go back to Ops and try again.");
  }

  // Client services signs in through this same registered address (Drive, Search Console, Analytics).
  if (kind === CS_GOOGLE_STATE_KIND) {
    const done = (result: string) => res.redirect(`${apiBase.replace(/\/api$/, "")}/app/cs/settings?google=${result}`);
    try {
      const code = typeof req.query.code === "string" ? req.query.code : "";
      if (!code) return done("denied");
      return done(await completeCsGoogleSignIn(companyId, `${apiBase}${CALLBACK_PATH}`, code));
    } catch (err: any) {
      console.error("[client-services] google sign-in failed:", err?.message || err);
      return done("failed");
    }
  }

  const back = (result: string) => res.redirect(`${apiBase.replace(/\/api$/, "")}${APP_PAGE_PATH}?gads=${result}`);

  try {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (!code) return back("denied");

    const conn = await prisma.googleAdsConnection.findUnique({ where: { companyId } });
    if (!conn) return back("failed");

    const refreshToken = await exchangeCodeForRefreshToken(
      { clientId: conn.oauthClientId, clientSecret: decryptSecret(conn.oauthClientSecretEnc) },
      `${apiBase}${CALLBACK_PATH}`,
      code
    );
    if (!refreshToken) return back("failed");

    const updated = await prisma.googleAdsConnection.update({
      where: { companyId },
      data: { refreshTokenEnc: encryptSecret(refreshToken), status: "PENDING", lastError: null },
    });
    await syncCompany(updated);
    const after = await prisma.googleAdsConnection.findUnique({ where: { companyId } });
    return back(after?.status === "CONNECTED" ? "connected" : "sync_failed");
  } catch (err: any) {
    console.error("[google-ads] oauth callback failed:", err?.message || err);
    return back("failed");
  }
});

/** GET /google-ads/accounts — client accounts with cached totals (auto-refreshed when stale). */
router.get("/google-ads/accounts", ...viewAds, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const conn = await prisma.googleAdsConnection.findUnique({ where: { companyId: user.companyId } });
    if (conn?.status === "CONNECTED") {
      const stale = !conn.lastSyncedAt || Date.now() - conn.lastSyncedAt.getTime() > CACHE_TTL_MS;
      if (stale) await syncCompany(conn);
    }
    res.json(await listAccounts(user.companyId));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load Google Ads accounts" });
  }
});

/** POST /google-ads/sync — force a refresh now. */
router.post("/google-ads/sync", ...viewAds, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const conn = await prisma.googleAdsConnection.findUnique({ where: { companyId: user.companyId } });
    if (!conn?.refreshTokenEnc) return res.status(400).json({ message: "Not connected yet" });
    await syncCompany(conn);
    const fresh = await prisma.googleAdsConnection.findUnique({ where: { companyId: user.companyId } });
    res.json(connectionState(fresh));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to sync" });
  }
});

/** PUT /google-ads/accounts/:id — link an ad account to a client (or unlink). Body: { clientId | null } */
router.put("/google-ads/accounts/:id", ...manageAds, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = String(req.params.id || "");
    const account = await prisma.googleAdsAccount.findFirst({
      where: { id, companyId: user.companyId },
      select: { id: true },
    });
    if (!account) return res.status(404).json({ message: "Account not found" });

    const clientId = typeof req.body?.clientId === "string" && req.body.clientId ? req.body.clientId : null;
    if (clientId) {
      const client = await prisma.client.findFirst({
        where: { id: clientId, companyId: user.companyId },
        select: { id: true },
      });
      if (!client) return res.status(400).json({ message: "Client not found" });
    }
    await prisma.googleAdsAccount.update({ where: { id }, data: { clientId } });
    res.json(await listAccounts(user.companyId));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to link account" });
  }
});

/** DELETE /google-ads/connection — disconnect and forget the stored credentials and accounts. */
router.delete("/google-ads/connection", ...manageAds, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    await prisma.googleAdsAccount.deleteMany({ where: { companyId: user.companyId } });
    await prisma.googleAdsConnection.deleteMany({ where: { companyId: user.companyId } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to disconnect" });
  }
});

export default router;
