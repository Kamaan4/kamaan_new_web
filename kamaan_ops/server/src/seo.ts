import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import {
  isGscConfigured,
  gscServiceAccountEmail,
  searchAnalyticsQuery,
  type GscRow,
} from "./gsc";
import { guardArea } from "./permission-middleware";

/**
 * Marketing › SEO.
 *
 * Keyword watchlist (CRUD) plus a live Google Search Console connection:
 *   - The operator configures one service-account key (env GSC_SERVICE_ACCOUNT_KEY).
 *   - Each company connects its own property URL (stored in SeoConnection).
 *   - On connect / refresh we pull 28 days of Search Analytics, cache the summary
 *     on the connection row, and stamp live positions onto each tracked keyword.
 */
const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/seo", ...guardArea(["marketing.view"], ["marketing.manage"]));

type SeoSummary = {
  connected: boolean;
  configured: boolean; // whether the server has a Search Console key at all
  provider: "google-search-console";
  status: "PENDING" | "CONNECTED" | "ERROR" | "NOT_CONFIGURED" | "NOT_CONNECTED";
  range: { from: string | null; to: string | null };
  metrics: {
    clicks: number | null;
    impressions: number | null;
    ctr: number | null; // 0..1
    avgPosition: number | null;
  };
  topQueries: Array<{ query: string; clicks: number; impressions: number; position: number }>;
  topPages: Array<{ page: string; clicks: number; impressions: number }>;
  note: string;
};

/** How long a cached summary is considered fresh before /seo/summary re-syncs. */
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
/** Search Console data lags a couple of days; end the window a little before "today". */
const DATA_LAG_DAYS = 3;
const WINDOW_DAYS = 28;

function ymd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function dateRange(): { from: string; to: string } {
  const to = new Date();
  to.setUTCDate(to.getUTCDate() - DATA_LAG_DAYS);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - (WINDOW_DAYS - 1));
  return { from: ymd(from), to: ymd(to) };
}

function round(n: number, dp = 1): number {
  const f = Math.pow(10, dp);
  return Math.round(n * f) / f;
}

type CachedSummary = {
  range: { from: string; to: string };
  metrics: SeoSummary["metrics"];
  topQueries: SeoSummary["topQueries"];
  topPages: SeoSummary["topPages"];
};

/**
 * Pull fresh data from Search Console for one company and persist it.
 * Updates the SeoConnection row (status/cache) and each tracked keyword's live metrics.
 * Returns the connection's status after the attempt. Never throws — failures are
 * recorded on the row as status=ERROR with lastError.
 */
async function syncCompany(companyId: string, propertyUrl: string): Promise<"CONNECTED" | "ERROR"> {
  const range = dateRange();
  try {
    const [totalsRows, queryRows, pageRows] = await Promise.all([
      searchAnalyticsQuery(propertyUrl, {
        startDate: range.from,
        endDate: range.to,
        dimensions: [],
        rowLimit: 1,
      }),
      searchAnalyticsQuery(propertyUrl, {
        startDate: range.from,
        endDate: range.to,
        dimensions: ["query"],
        rowLimit: 1000,
      }),
      searchAnalyticsQuery(propertyUrl, {
        startDate: range.from,
        endDate: range.to,
        dimensions: ["page"],
        rowLimit: 10,
      }),
    ]);

    const totals = totalsRows[0];
    const metrics: SeoSummary["metrics"] = totals
      ? {
          clicks: Math.round(totals.clicks),
          impressions: Math.round(totals.impressions),
          ctr: round(totals.ctr, 4),
          avgPosition: round(totals.position, 1),
        }
      : { clicks: 0, impressions: 0, ctr: 0, avgPosition: null };

    const topQueries = queryRows.slice(0, 10).map((r) => ({
      query: r.keys?.[0] ?? "",
      clicks: Math.round(r.clicks),
      impressions: Math.round(r.impressions),
      position: round(r.position, 1),
    }));

    const topPages = pageRows.slice(0, 10).map((r) => ({
      page: r.keys?.[0] ?? "",
      clicks: Math.round(r.clicks),
      impressions: Math.round(r.impressions),
    }));

    const cache: CachedSummary = { range, metrics, topQueries, topPages };

    // Map tracked keywords onto the full query result (case-insensitive exact match).
    const byQuery = new Map<string, GscRow>();
    for (const r of queryRows) {
      const k = r.keys?.[0];
      if (k) byQuery.set(k.toLowerCase(), r);
    }
    const tracked = await prisma.seoKeyword.findMany({ where: { companyId } });
    const now = new Date();
    await Promise.all(
      tracked.map((kw) => {
        const hit = byQuery.get(kw.keyword.toLowerCase());
        return prisma.seoKeyword.update({
          where: { id: kw.id },
          data: hit
            ? {
                position: round(hit.position, 1),
                clicks: Math.round(hit.clicks),
                impressions: Math.round(hit.impressions),
                dataUpdatedAt: now,
              }
            : { position: null, clicks: null, impressions: null, dataUpdatedAt: now },
        });
      })
    );

    await prisma.seoConnection.update({
      where: { companyId },
      data: {
        status: "CONNECTED",
        lastError: null,
        lastSyncedAt: now,
        cacheJson: cache as unknown as object,
      },
    });
    return "CONNECTED";
  } catch (err: any) {
    console.error("[seo] sync failed:", err?.message || err);
    await prisma.seoConnection
      .update({
        where: { companyId },
        data: { status: "ERROR", lastError: err?.message || "Sync failed" },
      })
      .catch(() => undefined);
    return "ERROR";
  }
}

function placeholderSummary(
  configured: boolean,
  status: SeoSummary["status"],
  note: string
): SeoSummary {
  return {
    connected: false,
    configured,
    provider: "google-search-console",
    status,
    range: { from: null, to: null },
    metrics: { clicks: null, impressions: null, ctr: null, avgPosition: null },
    topQueries: [],
    topPages: [],
    note,
  };
}

/** GET /seo/summary — live KPIs from Search Console (cached, auto-refreshed when stale). */
router.get("/seo/summary", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const configured = isGscConfigured();

    if (!configured) {
      return res.json(
        placeholderSummary(
          false,
          "NOT_CONFIGURED",
          "Search Console isn't set up on the server yet. Add the service-account key to finish the one-time setup."
        )
      );
    }

    const conn = await prisma.seoConnection.findUnique({ where: { companyId: user.companyId } });
    if (!conn) {
      return res.json(
        placeholderSummary(
          true,
          "NOT_CONNECTED",
          "Connect your Search Console property to see live rankings, clicks, and impressions."
        )
      );
    }

    // Refresh if we've never synced or the cache is stale.
    const stale =
      !conn.lastSyncedAt || Date.now() - new Date(conn.lastSyncedAt).getTime() > CACHE_TTL_MS;
    if (stale || conn.status !== "CONNECTED") {
      await syncCompany(conn.companyId, conn.propertyUrl);
    }

    const fresh = await prisma.seoConnection.findUnique({ where: { companyId: user.companyId } });
    const cache = (fresh?.cacheJson as unknown as CachedSummary | null) || null;

    if (fresh?.status === "ERROR" || !cache) {
      return res.json(
        placeholderSummary(
          true,
          "ERROR",
          fresh?.lastError || "Couldn't reach Search Console. Check the connection settings."
        )
      );
    }

    const summary: SeoSummary = {
      connected: true,
      configured: true,
      provider: "google-search-console",
      status: "CONNECTED",
      range: cache.range,
      metrics: cache.metrics,
      topQueries: cache.topQueries,
      topPages: cache.topPages,
      note: "",
    };
    res.json(summary);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load SEO summary" });
  }
});

type ConnectionState = {
  configured: boolean;
  serviceAccountEmail: string | null;
  connected: boolean;
  status: string;
  propertyUrl: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
};

function connectionState(
  conn: { status: string; propertyUrl: string; lastSyncedAt: Date | null; lastError: string | null } | null
): ConnectionState {
  const configured = isGscConfigured();
  return {
    configured,
    serviceAccountEmail: gscServiceAccountEmail(),
    connected: conn?.status === "CONNECTED",
    status: !configured ? "NOT_CONFIGURED" : conn?.status ?? "NOT_CONNECTED",
    propertyUrl: conn?.propertyUrl ?? null,
    lastSyncedAt: conn?.lastSyncedAt ? conn.lastSyncedAt.toISOString() : null,
    lastError: conn?.lastError ?? null,
  };
}

/** GET /seo/connection — current Search Console connection status for this company. */
router.get("/seo/connection", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const conn = await prisma.seoConnection.findUnique({ where: { companyId: user.companyId } });
    res.json(connectionState(conn));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load connection" });
  }
});

/** PUT /seo/connection — save/replace the property URL, then sync immediately. Body: { propertyUrl } */
router.put("/seo/connection", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    if (!isGscConfigured()) {
      return res.status(400).json({
        message: "Search Console isn't set up on the server yet (missing service-account key).",
        code: "SEO_NOT_CONFIGURED",
      });
    }
    const raw = typeof req.body?.propertyUrl === "string" ? req.body.propertyUrl.trim() : "";
    if (!raw) return res.status(400).json({ message: "propertyUrl is required" });

    // Normalise: a domain property looks like "sc-domain:example.com"; a URL-prefix
    // property must be a full origin ending in "/".
    let propertyUrl = raw;
    if (!propertyUrl.startsWith("sc-domain:")) {
      if (!/^https?:\/\//i.test(propertyUrl)) propertyUrl = `https://${propertyUrl}`;
      if (!propertyUrl.endsWith("/")) propertyUrl += "/";
    }

    await prisma.seoConnection.upsert({
      where: { companyId: user.companyId },
      create: { companyId: user.companyId, propertyUrl, status: "PENDING" },
      update: { propertyUrl, status: "PENDING", lastError: null },
    });

    await syncCompany(user.companyId, propertyUrl);
    const conn = await prisma.seoConnection.findUnique({ where: { companyId: user.companyId } });
    res.json(connectionState(conn));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save connection" });
  }
});

/** POST /seo/sync — force a refresh now. */
router.post("/seo/sync", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const conn = await prisma.seoConnection.findUnique({ where: { companyId: user.companyId } });
    if (!conn) return res.status(400).json({ message: "Not connected yet" });
    await syncCompany(conn.companyId, conn.propertyUrl);
    const fresh = await prisma.seoConnection.findUnique({ where: { companyId: user.companyId } });
    res.json(connectionState(fresh));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to sync" });
  }
});

/** DELETE /seo/connection — disconnect Search Console (keeps tracked keywords). */
router.delete("/seo/connection", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    await prisma.seoConnection.deleteMany({ where: { companyId: user.companyId } });
    await prisma.seoKeyword.updateMany({
      where: { companyId: user.companyId },
      data: { position: null, clicks: null, impressions: null, dataUpdatedAt: null },
    });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to disconnect" });
  }
});

/** GET /seo/keywords — the company's tracked keyword watchlist. */
router.get("/seo/keywords", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const items = await prisma.seoKeyword.findMany({
      where: { companyId: user.companyId },
      orderBy: [{ keyword: "asc" }],
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list SEO keywords" });
  }
});

/** POST /seo/keywords — add a keyword to track. Body: { keyword, market? } */
router.post("/seo/keywords", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const keyword = typeof body.keyword === "string" ? body.keyword.trim() : "";
    if (!keyword) return res.status(400).json({ message: "keyword is required" });
    const market = typeof body.market === "string" ? body.market.trim() || null : null;

    const existing = await prisma.seoKeyword.findFirst({
      where: { companyId: user.companyId, keyword },
      select: { id: true },
    });
    if (existing) {
      return res.status(409).json({ message: "You're already tracking this keyword", code: "SEO_KEYWORD_DUPLICATE" });
    }

    const created = await prisma.seoKeyword.create({
      data: { companyId: user.companyId, keyword, market },
    });
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add SEO keyword" });
  }
});

/** DELETE /seo/keywords/:id — stop tracking a keyword. */
router.delete("/seo/keywords/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const existing = await prisma.seoKeyword.findFirst({
      where: { id, companyId: user.companyId },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ message: "Keyword not found" });
    await prisma.seoKeyword.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete SEO keyword" });
  }
});

export default router;
