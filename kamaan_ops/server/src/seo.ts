import { Router, Request, Response } from "express";
import type { OAuth2Client } from "google-auth-library";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { getSettings, googleClient, googleErrorMessage } from "./cs-google";
import { guardArea } from "./permission-middleware";

/**
 * Marketing › SEO.
 *
 * Keyword watchlist plus live Search Console for the agency's own site.
 * Uses the Client services Google sign-in (cs-google.ts) and the GSC property
 * linked on the Kamaan Solutions service client (sc-domain:kamaansolutions.com).
 * There is no separate SEO login and no service-account key.
 */
const router = Router();

router.use("/seo", ...guardArea(["marketing.view"], ["marketing.manage"]));

const GSC_API = "https://searchconsole.googleapis.com/webmasters/v3";
const AGENCY_PROPERTY = "sc-domain:kamaansolutions.com";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const DATA_LAG_DAYS = 3;
const WINDOW_DAYS = 28;

type SeoSummary = {
  connected: boolean;
  configured: boolean;
  provider: "google-search-console";
  status: "CONNECTED" | "ERROR" | "NOT_CONNECTED";
  range: { from: string | null; to: string | null };
  metrics: {
    clicks: number | null;
    impressions: number | null;
    ctr: number | null;
    avgPosition: number | null;
  };
  topQueries: Array<{ query: string; clicks: number; impressions: number; position: number }>;
  topPages: Array<{ page: string; clicks: number; impressions: number }>;
  note: string;
};

type GscRow = {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

type CachedSummary = {
  range: { from: string; to: string };
  metrics: SeoSummary["metrics"];
  topQueries: SeoSummary["topQueries"];
  topPages: SeoSummary["topPages"];
};

type MemoryCache = {
  propertyUrl: string;
  syncedAt: number;
  status: "CONNECTED" | "ERROR";
  lastError: string | null;
  summary: CachedSummary | null;
};

const cacheByCompany = new Map<string, MemoryCache>();

type AgencyGsc = {
  signedIn: boolean;
  propertyUrl: string | null;
  note: string;
};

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

function isAgencyGscId(externalId: string): boolean {
  return /kamaansolutions\.com/i.test(externalId);
}

function pickAgencyGsc(
  connections: Array<{ externalId: string }>
): { externalId: string } | undefined {
  const exact = connections.find((c) => c.externalId.toLowerCase() === AGENCY_PROPERTY);
  if (exact) return exact;
  return connections.find((c) => isAgencyGscId(c.externalId));
}

/** Client services Google sign-in + the Kamaan Solutions GSC link, if both exist. */
async function resolveAgencyGsc(companyId: string): Promise<AgencyGsc> {
  const settings = await getSettings(companyId);
  const signedIn = Boolean(settings.googleRefreshTokenEnc) && !settings.googleLastError;
  const clients = await prisma.serviceClient.findMany({
    where: { companyId, status: "ACTIVE" },
    select: {
      name: true,
      connections: { where: { service: "GSC" }, select: { externalId: true } },
    },
  });

  const named = clients.find((c) => /^kamaan\s+solutions$/i.test(c.name.trim()));
  const namedLink = named ? pickAgencyGsc(named.connections) : undefined;
  if (namedLink) {
    return {
      signedIn,
      propertyUrl: namedLink.externalId,
      note: signedIn
        ? ""
        : "Sign in with Google under Client services → Settings. This tab uses that same login.",
    };
  }

  for (const c of clients) {
    const hit = pickAgencyGsc(c.connections);
    if (hit) {
      return {
        signedIn,
        propertyUrl: hit.externalId,
        note: signedIn
          ? ""
          : "Sign in with Google under Client services → Settings. This tab uses that same login.",
      };
    }
  }

  if (named) {
    return {
      signedIn,
      propertyUrl: null,
      note: `Link Search Console on the Kamaan Solutions client as ${AGENCY_PROPERTY} under Client services → Connections.`,
    };
  }

  return {
    signedIn,
    propertyUrl: null,
    note: signedIn
      ? `Add a Kamaan Solutions client in Client services and link Search Console as ${AGENCY_PROPERTY}.`
      : "Sign in with Google under Client services → Settings, then link Search Console on the Kamaan Solutions client.",
  };
}

async function searchAnalyticsQuery(
  client: OAuth2Client,
  propertyUrl: string,
  body: Record<string, unknown>
): Promise<GscRow[]> {
  try {
    const res = await client.request<{ rows?: GscRow[] }>({
      url: `${GSC_API}/sites/${encodeURIComponent(propertyUrl)}/searchAnalytics/query`,
      method: "POST",
      data: body,
    });
    return res.data.rows ?? [];
  } catch (err: unknown) {
    throw new Error(googleErrorMessage(err));
  }
}

async function stampKeywords(companyId: string, queryRows: GscRow[]): Promise<void> {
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
}

async function syncCompany(companyId: string, propertyUrl: string): Promise<MemoryCache> {
  const range = dateRange();
  try {
    const client = await googleClient(companyId);
    const [totalsRows, queryRows, pageRows] = await Promise.all([
      searchAnalyticsQuery(client, propertyUrl, {
        startDate: range.from,
        endDate: range.to,
        dimensions: [],
        rowLimit: 1,
      }),
      searchAnalyticsQuery(client, propertyUrl, {
        startDate: range.from,
        endDate: range.to,
        dimensions: ["query"],
        rowLimit: 1000,
      }),
      searchAnalyticsQuery(client, propertyUrl, {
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

    await stampKeywords(companyId, queryRows);

    const entry: MemoryCache = {
      propertyUrl,
      syncedAt: Date.now(),
      status: "CONNECTED",
      lastError: null,
      summary: { range, metrics, topQueries, topPages },
    };
    cacheByCompany.set(companyId, entry);
    return entry;
  } catch (err: any) {
    const lastError = String(err?.message || err);
    console.error("[seo] sync failed:", lastError);
    const entry: MemoryCache = {
      propertyUrl,
      syncedAt: Date.now(),
      status: "ERROR",
      lastError,
      summary: cacheByCompany.get(companyId)?.summary ?? null,
    };
    cacheByCompany.set(companyId, entry);
    return entry;
  }
}

function placeholderSummary(note: string): SeoSummary {
  return {
    connected: false,
    configured: false,
    provider: "google-search-console",
    status: "NOT_CONNECTED",
    range: { from: null, to: null },
    metrics: { clicks: null, impressions: null, ctr: null, avgPosition: null },
    topQueries: [],
    topPages: [],
    note,
  };
}

function connectionState(source: AgencyGsc, cached: MemoryCache | undefined) {
  const ready = source.signedIn && Boolean(source.propertyUrl);
  return {
    configured: source.signedIn,
    connected: ready && cached?.status !== "ERROR",
    status: !ready ? "NOT_CONNECTED" : cached?.status ?? "NOT_CONNECTED",
    propertyUrl: source.propertyUrl,
    lastSyncedAt: cached ? new Date(cached.syncedAt).toISOString() : null,
    lastError: cached?.lastError ?? (ready ? null : source.note),
  };
}

/** GET /seo/summary — live KPIs from Search Console (cached, auto-refreshed when stale). */
router.get("/seo/summary", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const source = await resolveAgencyGsc(user.companyId);
    if (!source.signedIn || !source.propertyUrl) {
      return res.json(placeholderSummary(source.note));
    }

    const existing = cacheByCompany.get(user.companyId);
    const stale =
      !existing ||
      existing.status !== "CONNECTED" ||
      existing.propertyUrl !== source.propertyUrl ||
      Date.now() - existing.syncedAt > CACHE_TTL_MS;
    const cached = stale ? await syncCompany(user.companyId, source.propertyUrl) : existing;

    if (cached.status === "ERROR" || !cached.summary) {
      return res.json({
        ...placeholderSummary(cached.lastError || "Couldn't reach Search Console."),
        configured: true,
        status: "ERROR" as const,
      });
    }

    const summary: SeoSummary = {
      connected: true,
      configured: true,
      provider: "google-search-console",
      status: "CONNECTED",
      range: cached.summary.range,
      metrics: cached.summary.metrics,
      topQueries: cached.summary.topQueries,
      topPages: cached.summary.topPages,
      note: "",
    };
    res.json(summary);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load SEO summary" });
  }
});

/** GET /seo/connection — whether Client services Google + the Kamaan GSC link are in place. */
router.get("/seo/connection", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const source = await resolveAgencyGsc(user.companyId);
    res.json(connectionState(source, cacheByCompany.get(user.companyId)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load connection" });
  }
});

/** POST /seo/sync — force a refresh now. */
router.post("/seo/sync", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const source = await resolveAgencyGsc(user.companyId);
    if (!source.signedIn || !source.propertyUrl) {
      return res.status(400).json({ message: source.note || "Search Console is not connected yet." });
    }
    const cached = await syncCompany(user.companyId, source.propertyUrl);
    res.json(connectionState(source, cached));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to sync" });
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
