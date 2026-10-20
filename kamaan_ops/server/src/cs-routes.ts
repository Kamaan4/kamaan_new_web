import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import { encryptSecret } from "./google-ads-api";
import { allowedApiBase } from "./google-ads";
import { getSharedBrowser } from "./pdfChromium";
import { computeClientFinancialSnapshot } from "./client-financials";
import { CS_GOOGLE_STATE_KIND, csGoogleAuthUrl, getSettings, googleClient, googleErrorMessage, oauthClientConfig } from "./cs-google";
import { metaRequest, money, type ChartMeasure, type SectionChart, type SectionSummary } from "./cs-sources";
import { uploadToNamedFolder } from "./cs-drive";
import { convert, getFx, type Fx } from "./cs-fx";
import {
  attentionFor,
  capFor,
  clientCurrency,
  googleAdsCredentials,
  healthLevel,
  logActivity,
  metaToken,
  monthSpend,
  syncClient,
  type ClientWithData,
} from "./cs-sync";
import {
  googleCreateCampaign,
  googleSetCampaignStatus,
  googleSetDailyBudget,
  metaCreateCampaign,
  metaSetCampaignStatus,
  metaSetDailyBudget,
} from "./cs-ads-actions";
import { googleDiagnostics } from "./cs-google-diagnostics";
import {
  GuardError,
  fetchPublicImage,
  ga4Report,
  googleApplyChanges,
  googleKeywordIdeas,
  googleQuery,
  googleUploadImage,
  gscQuery,
  metaApplyWrite,
  metaRead,
  metaUploadImage,
  planGoogleChanges,
  planMetaWrite,
} from "./cs-ads-control";
import { readClientImage } from "./cs-drive";

/**
 * Client services — settings, the All clients board, live data sections,
 * reports, activity and the ad actions used by Claude.
 */
const router = Router();

const view = [requireAuth, attachPermissions, requirePermission("client_services.view")] as const;
const manage = [requireAuth, attachPermissions, requirePermission("client_services.manage")] as const;

/** Google's sign-in comes back to the address already registered for Google Ads. */
const GOOGLE_CALLBACK_PATH = "/google-ads/oauth/callback";

const DETAIL = { connections: { orderBy: { createdAt: "asc" as const } }, infoItems: true };

async function ownedClient(req: Request): Promise<ClientWithData | null> {
  const user: any = (req as any).user;
  return prisma.serviceClient.findFirst({ where: { id: String(req.params.id), companyId: user.companyId }, include: DETAIL });
}

// --- Settings & master connections ---

async function settingsState(companyId: string) {
  const [s, cfg] = await Promise.all([getSettings(companyId), oauthClientConfig(companyId)]);
  return {
    defaultAdSpendCapCents: s.defaultAdSpendCapCents,
    adChangesEnabled: s.adChangesEnabled,
    google: {
      /** False until the Google details are saved under Agency → Marketing → Google Ads. */
      ready: Boolean(cfg),
      connected: Boolean(s.googleRefreshTokenEnc) && !s.googleLastError,
      email: s.googleEmail,
      lastError: s.googleLastError,
    },
    meta: { connected: Boolean(s.metaTokenEnc), lastError: s.metaLastError },
  };
}

router.get("/client-services/settings", ...view, async (req: Request, res: Response) => {
  try {
    res.json(await settingsState((req as any).user.companyId));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load settings" });
  }
});

router.patch("/client-services/settings", ...manage, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    await getSettings(user.companyId);
    const data: { defaultAdSpendCapCents?: number; adChangesEnabled?: boolean; metaTokenEnc?: string | null; metaLastError?: null } = {};
    if ("defaultAdSpendCapCents" in body) {
      const cents = Math.round(Number(body.defaultAdSpendCapCents));
      if (!Number.isFinite(cents) || cents < 0) return res.status(400).json({ message: "The spending cap must be zero or more." });
      data.defaultAdSpendCapCents = cents;
    }
    if ("adChangesEnabled" in body) {
      if (user.role !== "OWNER") return res.status(403).json({ message: "Only the account owner can switch ad changes on or off." });
      data.adChangesEnabled = Boolean(body.adChangesEnabled);
    }
    if ("metaToken" in body) {
      // A pasted token can pick up line breaks, spaces or quotes; a real one has none.
      const token = typeof body.metaToken === "string" ? body.metaToken.replace(/[\s"']/g, "") : "";
      if (token) {
        // Check it with Meta before saving, so a bad paste is caught here and not at the next refresh.
        try {
          await metaRequest(token, "me", { fields: "id" });
        } catch (err: any) {
          return res.status(400).json({ message: err?.message || "Meta did not accept that token." });
        }
      }
      data.metaTokenEnc = token ? encryptSecret(token) : null;
      data.metaLastError = null;
    }
    await prisma.clientServicesSettings.update({ where: { companyId: user.companyId }, data });
    res.json(await settingsState(user.companyId));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save settings" });
  }
});

router.post("/client-services/google/start", ...manage, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const cfg = await oauthClientConfig(user.companyId);
    if (!cfg) return res.status(400).json({ message: "Save your Google details under Agency → Marketing → Google Ads first." });
    const apiBase = allowedApiBase(req.body?.apiBaseUrl, req.headers.origin);
    if (!apiBase) return res.status(400).json({ message: "Sign-in can only be started from the Ops site." });
    const state = jwt.sign({ kind: CS_GOOGLE_STATE_KIND, sub: user.id, companyId: user.companyId, apiBase }, process.env.JWT_SECRET!, {
      expiresIn: "10m",
    });
    res.json({ url: csGoogleAuthUrl(cfg, `${apiBase}${GOOGLE_CALLBACK_PATH}`, state) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to start Google sign-in" });
  }
});

router.post("/client-services/google/disconnect", ...manage, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    await getSettings(user.companyId);
    await prisma.clientServicesSettings.update({
      where: { companyId: user.companyId },
      data: { googleRefreshTokenEnc: null, googleEmail: null, googleLastError: null },
    });
    res.json(await settingsState(user.companyId));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to disconnect Google" });
  }
});

// --- All clients board ---

function boardRow(client: ClientWithData, defaultCapCents: number, fx: Fx | null) {
  const attention = attentionFor(client, defaultCapCents, fx);
  const currency = clientCurrency(client);
  const spendMonth = monthSpend(client, fx);
  return {
    id: client.id,
    name: client.name,
    website: client.website,
    status: client.status,
    createdAt: client.createdAt,
    linkedServices: new Set(client.connections.map((c) => c.service)).size,
    health: healthLevel(client, attention),
    attention,
    /** The client's own currency; `spendMonth` and `cap` are in it. */
    currency,
    spendMonth,
    cap: capFor(client, defaultCapCents, fx),
    /** For the board's combined total; null if this currency has no known rate. */
    spendMonthUsd: convert(spendMonth, currency, "USD", fx),
    lastSyncedAt: client.connections.reduce<Date | null>((latest, c) => (c.lastSyncedAt && (!latest || c.lastSyncedAt > latest) ? c.lastSyncedAt : latest), null),
  };
}

router.get("/client-services/board", ...view, async (req: Request, res: Response) => {
  try {
    const companyId = (req as any).user.companyId;
    const [clients, settings, fx] = await Promise.all([
      prisma.serviceClient.findMany({ where: { companyId }, orderBy: { name: "asc" }, include: DETAIL }),
      getSettings(companyId),
      getFx(companyId),
    ]);
    res.json(clients.map((c) => boardRow(c, settings.defaultAdSpendCapCents, fx)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load clients" });
  }
});

// --- One client: summary, sections, refresh ---

const SECTION_SERVICES: Record<string, string[]> = {
  seo: ["GSC"],
  analytics: ["GA4"],
  "google-ads": ["GOOGLE_ADS"],
  "meta-ads": ["META_ADS"],
  social: ["META_PAGE", "INSTAGRAM"],
};

router.get("/service-clients/:id/summary", ...view, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const [settings, fx] = await Promise.all([getSettings(client.companyId), getFx(client.companyId)]);
    const row = boardRow(client, settings.defaultAdSpendCapCents, fx);
    const synced = client.connections
      .filter((c) => c.cacheJson)
      .map((c) => ({ service: c.service, summary: c.cacheJson as unknown as SectionSummary }));
    const highlights = synced.flatMap((s) => (s.summary.kpis ?? []).slice(0, 2).map((k) => ({ ...k, service: s.service })));
    // The first daily chart of each account, for the Overview's trend row.
    const trends = synced.flatMap((s) => (s.summary.charts ?? []).filter((c) => c.kind === "line").slice(0, 1).map((c) => ({ ...c, service: s.service })));
    res.json({ ...row, highlights, trends, capIsDefault: client.adSpendCapCents === null, adChangesEnabled: settings.adChangesEnabled });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load summary" });
  }
});

/**
 * Sources that only report a current figure (followers, response time) get their
 * trend from the nightly snapshots instead.
 */
const HISTORY: Record<string, { key: string; title: string; measure: ChartMeasure }[]> = {
  META_PAGE: [{ key: "followers", title: "Followers over time", measure: "reach" }],
  INSTAGRAM: [{ key: "followers", title: "Followers over time", measure: "reach" }],
  WEBSITE: [
    { key: "responseMs", title: "Response time (milliseconds)", measure: "traffic" },
    { key: "speedScore", title: "Mobile speed score", measure: "results" },
  ],
};

async function withHistory(serviceClientId: string, service: string, summary: unknown): Promise<unknown> {
  const defs = HISTORY[service];
  if (!defs || !summary) return summary;
  const rows = await prisma.serviceClientMetric.findMany({
    where: { serviceClientId, service, day: { gte: new Date(Date.now() - 90 * 86400000) } },
    orderBy: { day: "asc" },
  });
  const charts: SectionChart[] = [];
  for (const def of defs) {
    const points = rows
      .map((r) => ({ day: r.day.toISOString().slice(0, 10), value: (r.data as Record<string, unknown>)[def.key] }))
      .filter((p): p is { day: string; value: number } => typeof p.value === "number");
    // A trend needs at least two days of history.
    if (points.length < 2) continue;
    charts.push({ title: def.title, kind: "line", format: "int", measure: def.measure, labels: points.map((p) => p.day), values: points.map((p) => p.value) });
  }
  const base = summary as SectionSummary;
  return charts.length ? { ...base, charts: [...(base.charts ?? []), ...charts] } : summary;
}

router.get("/service-clients/:id/sections/:section", ...view, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const section = String(req.params.section);

    if (section === "website-health") {
      return res.json({
        linked: Boolean(client.website),
        emptyMessage: "Add the client's website address to check its health.",
        items: client.website
          ? [
              {
                id: "website",
                label: client.website,
                status: client.healthJson ? "CONNECTED" : "LINKED",
                lastError: null,
                lastSyncedAt: client.healthCheckedAt,
                summary: await withHistory(client.id, "WEBSITE", client.healthJson),
              },
            ]
          : [],
      });
    }

    const services = SECTION_SERVICES[section];
    if (!services) return res.status(404).json({ message: "Unknown section" });
    const items = await Promise.all(
      client.connections
        .filter((c) => services.includes(c.service))
        .map(async (c) => ({
          id: c.id,
          label: c.label || c.externalId,
          service: c.service,
          status: c.status,
          lastError: c.lastError,
          lastSyncedAt: c.lastSyncedAt,
          summary: await withHistory(client.id, c.service, c.cacheJson),
        }))
    );
    res.json({ linked: items.length > 0, emptyMessage: "No account is linked for this yet. Add one under Connections.", items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load section" });
  }
});

router.post("/service-clients/:id/sync", ...view, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    await syncClient(client.id);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Refresh failed" });
  }
});

/** Read-only Google Ads health check (impression share, statuses, quality scores, targeting). Used by Claude. */
router.get("/service-clients/:id/google-ads/diagnostics", ...view, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const accounts = client.connections.filter((c) => c.service === "GOOGLE_ADS");
    const account = req.query.accountId ? accounts.find((c) => c.externalId === String(req.query.accountId)) : accounts[0];
    if (!account) return res.status(400).json({ message: `${client.name} has no Google Ads account linked.` });
    const creds = await googleAdsCredentials(client.companyId);
    res.json({ client: client.name, account: account.label || account.externalId, ...(await googleDiagnostics(creds, account.externalId)) });
  } catch (err: any) {
    console.error(err);
    res.status(502).json({ message: err?.message || "Google Ads check failed" });
  }
});

router.get("/service-clients/:id/activity", ...view, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    res.json(await prisma.serviceClientActivity.findMany({ where: { serviceClientId: client.id }, orderBy: { createdAt: "desc" }, take: 200 }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load activity" });
  }
});

// --- Money: a read-only copy of the linked agency client's invoices and quotes ---

const viewMoney = [requireAuth, attachPermissions, requirePermission("client_services.view", "invoices.view", "quotes.view")] as const;

router.get("/service-clients/:id/money", ...viewMoney, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    if (!client.linkedClientId) return res.json({ linked: false });
    const where = { clientId: client.linkedClientId, companyId: client.companyId };
    const [agencyClient, invoices, quotes] = await Promise.all([
      prisma.client.findFirst({
        where: { id: client.linkedClientId, companyId: client.companyId },
        select: { id: true, displayName: true, clientNumber: true },
      }),
      prisma.invoice.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select: { id: true, invoiceNumber: true, totalCents: true, amountPaidCents: true, status: true, dueDate: true, issueDate: true, currency: true },
      }),
      prisma.quote.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select: { id: true, quoteNumber: true, title: true, totalCents: true, status: true, issueDate: true, currency: true },
      }),
    ]);
    if (!agencyClient) return res.json({ linked: false });
    const snap = computeClientFinancialSnapshot(invoices);
    res.json({
      linked: true,
      client: agencyClient,
      currency: invoices[0]?.currency ?? quotes[0]?.currency ?? "USD",
      financial: {
        totalInvoicedCents: snap.totalInvoicedCents,
        totalPaidCents: snap.totalPaidCents,
        outstandingCents: snap.outstandingBalanceCents,
        overdueCents: snap.overdueCents,
      },
      invoices,
      quotes,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load invoices and quotes" });
  }
});

// --- Monthly report ---

const REPORT_LINES: Record<string, { title: string; lines: [string, string, "int" | "money" | "fixed1"][] }> = {
  GSC: { title: "Search (SEO)", lines: [["Search clicks", "clicks", "int"], ["Times shown in search", "impressions", "int"], ["Average position", "position", "fixed1"]] },
  GA4: { title: "Website visitors", lines: [["Visitors", "users", "int"], ["Visits", "sessions", "int"], ["Key actions", "keyEvents", "int"]] },
  GOOGLE_ADS: { title: "Google Ads", lines: [["Spend this month", "spendMonth", "money"], ["Clicks", "clicks", "int"], ["Conversions", "conversions", "fixed1"]] },
  META_ADS: { title: "Meta Ads", lines: [["Spend this month", "spendMonth", "money"], ["People reached", "reach", "int"], ["Leads", "leads", "int"]] },
  META_PAGE: { title: "Facebook page", lines: [["Followers", "followers", "int"]] },
  INSTAGRAM: { title: "Instagram", lines: [["Followers", "followers", "int"]] },
  WEBSITE: { title: "Website health", lines: [["Mobile speed score", "speedScore", "int"], ["Response time (ms)", "responseMs", "int"]] },
};

async function buildReport(client: ClientWithData, month: string) {
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const [metrics, activity] = await Promise.all([
    prisma.serviceClientMetric.findMany({ where: { serviceClientId: client.id, day: { gte: start, lt: end } }, orderBy: { day: "asc" } }),
    prisma.serviceClientActivity.findMany({ where: { serviceClientId: client.id, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: "asc" } }),
  ]);
  // The last snapshot of the month stands for the month: each one covers the 28–30 days before it.
  const latest = new Map<string, (typeof metrics)[number]>();
  for (const m of metrics) latest.set(m.service, m);
  const currencyOf = (service: string) =>
    (client.connections.find((c) => c.service === service)?.cacheJson as unknown as SectionSummary | null)?.currency || "USD";
  const sections = Object.entries(REPORT_LINES)
    .filter(([service]) => latest.has(service))
    .map(([service, def]) => {
      const snap = latest.get(service)!;
      const data = snap.data as Record<string, number>;
      return {
        title: def.title,
        asOf: snap.day.toISOString().slice(0, 10),
        lines: def.lines
          .filter(([, key]) => typeof data[key] === "number")
          .map(([label, key, kind]) => {
            const v = data[key] as number;
            return {
              label,
              value: kind === "money" ? money(v, currencyOf(service)) : kind === "fixed1" ? v.toFixed(1) : Math.round(v).toLocaleString("en-US"),
            };
          }),
      };
    });
  return {
    month,
    clientName: client.name,
    sections,
    work: activity.map((a) => ({ date: a.createdAt.toISOString().slice(0, 10), summary: a.summary })),
    note: "Search, visitor and ad figures cover roughly the 28–30 days before the date shown for each section. Ad spend is for the calendar month.",
  };
}

function parseMonth(v: unknown): string {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : new Date().toISOString().slice(0, 7);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function reportHtml(r: Awaited<ReturnType<typeof buildReport>>): string {
  const monthLabel = new Date(`${r.month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const sections = r.sections
    .map(
      (s) =>
        `<h2>${esc(s.title)}</h2><table>${s.lines.map((l) => `<tr><td>${esc(l.label)}</td><td class="v">${esc(l.value)}</td></tr>`).join("")}</table>`
    )
    .join("");
  const work = r.work.length
    ? `<h2>What we did</h2><ul>${r.work.map((w) => `<li><span class="d">${esc(w.date)}</span> ${esc(w.summary)}</li>`).join("")}</ul>`
    : "";
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:Helvetica,Arial,sans-serif;color:#10213e;margin:0;padding:8px 4px}
    h1{font-size:26px;margin:0 0 4px} .sub{color:#5d6b85;margin:0 0 28px}
    h2{font-size:15px;margin:26px 0 8px;padding-bottom:6px;border-bottom:2px solid #ff4d1c}
    table{width:100%;border-collapse:collapse} td{padding:8px 0;border-bottom:1px solid #e6eaf2;font-size:13px}
    td.v{text-align:right;font-weight:700} ul{padding-left:18px;font-size:13px;line-height:1.7} .d{color:#5d6b85}
    .note{margin-top:28px;color:#5d6b85;font-size:11px}
  </style></head><body><h1>${esc(r.clientName)}</h1><p class="sub">Monthly report · ${esc(monthLabel)}</p>${
    sections || "<p>No figures were recorded for this month.</p>"
  }${work}<p class="note">${esc(r.note)}</p></body></html>`;
}

router.get("/service-clients/:id/report", ...view, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    res.json(await buildReport(client, parseMonth(req.query.month)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to build the report" });
  }
});

/** Render the report as a PDF and file it in the client's Drive "Reports" folder. */
router.post("/service-clients/:id/report/save", ...manage, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    if (!client.driveFolderId) return res.status(400).json({ message: "Set up the client's Drive folder under Files first." });
    const report = await buildReport(client, parseMonth(req.body?.month));
    const browser = await getSharedBrowser();
    const page = await browser.newPage();
    let pdf: Uint8Array;
    try {
      await page.setContent(reportHtml(report), { waitUntil: "domcontentloaded", timeout: 60_000 });
      pdf = await page.pdf({ format: "A4", printBackground: true, margin: { top: "16mm", right: "14mm", bottom: "16mm", left: "14mm" } });
    } finally {
      await page.close().catch(() => undefined);
    }
    const file = await uploadToNamedFolder(client.companyId, client.driveFolderId, "Reports", {
      name: `${client.name} report ${report.month}.pdf`,
      mimeType: "application/pdf",
      data: Buffer.from(pdf),
    });
    await logActivity(client.id, (req as any).user.email, `Saved the ${report.month} report to Drive`);
    res.status(201).json(file);
  } catch (err: any) {
    console.error("[client-services] report save failed:", err?.message || err);
    res.status(502).json({ message: err?.message || "Could not save the report" });
  }
});

// --- Ad actions (used by Claude; the dashboard itself stays view-only) ---

/** Average days in a month, to compare a daily budget with the monthly cap. */
const DAYS_PER_MONTH = 30.4;

router.post("/service-clients/:id/ads/actions", ...manage, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const settings = await getSettings(client.companyId);
    if (!settings.adChangesEnabled) {
      return res.status(403).json({ message: "Ad changes are switched off. Turn them on under Client services → Settings." });
    }

    const body = req.body || {};
    const platform = body.platform === "meta" ? "meta" : body.platform === "google" ? "google" : null;
    const action = String(body.action || "");
    if (!platform) return res.status(400).json({ message: "platform must be 'google' or 'meta'." });
    if (action === "resume") {
      // Standing rule: Claude never makes a campaign go live. The owner switches campaigns on themselves.
      return res.status(403).json({ message: "Refused: switching a campaign on is done by you in Google Ads / Meta Ads Manager, not by Claude." });
    }
    if (!["pause", "set_budget", "create_campaign"].includes(action)) return res.status(400).json({ message: "Unknown action." });

    const service = platform === "google" ? "GOOGLE_ADS" : "META_ADS";
    const accounts = client.connections.filter((c) => c.service === service);
    const account = body.accountId ? accounts.find((c) => c.externalId === String(body.accountId)) : accounts[0];
    if (!account) return res.status(400).json({ message: `${client.name} has no ${platform === "google" ? "Google Ads" : "Meta Ads"} account linked.` });

    const campaignId = String(body.campaignId || "");
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 200) : "";
    const dailyBudget = Number(body.dailyBudget);
    const needsBudget = action === "set_budget" || action === "create_campaign";
    if (needsBudget && !(Number.isFinite(dailyBudget) && dailyBudget > 0)) return res.status(400).json({ message: "dailyBudget must be more than zero." });
    if (action !== "create_campaign" && !campaignId) return res.status(400).json({ message: "campaignId is required." });
    if (action === "create_campaign" && !name) return res.status(400).json({ message: "A campaign name is required." });

    // Spending cap, in the client's currency. The budget is in the ad account's currency, so convert it first.
    const fx = await getFx(client.companyId);
    const capCurrency = clientCurrency(client);
    const accountCurrency = (account.cacheJson as unknown as SectionSummary | null)?.currency || capCurrency;
    const cap = capFor(client, settings.defaultAdSpendCapCents, fx);
    const spent = monthSpend(client, fx);
    if (needsBudget) {
      const monthly = convert(dailyBudget * DAYS_PER_MONTH, accountCurrency, capCurrency, fx);
      if (monthly === null) {
        return res.status(403).json({ message: `Refused: no exchange rate is available to check a ${accountCurrency} budget against the ${capCurrency} cap.` });
      }
      if (monthly > cap) {
        return res.status(403).json({
          message: `Refused: ${money(dailyBudget, accountCurrency)} a day is about ${money(monthly, capCurrency)} a month, above ${client.name}'s ${money(cap, capCurrency)} cap.`,
        });
      }
    }
    if ((action === "resume" || action === "create_campaign") && spent >= cap) {
      return res.status(403).json({
        message: `Refused: ${client.name} has already spent ${money(spent, capCurrency)} this month, at or above the ${money(cap, capCurrency)} cap.`,
      });
    }

    const where = platform === "google" ? "Google Ads" : "Meta";
    let summary = "";
    let result: Record<string, unknown> = {};
    if (platform === "google") {
      const creds = await googleAdsCredentials(client.companyId);
      if (action === "pause" || action === "resume") {
        await googleSetCampaignStatus(creds, account.externalId, campaignId, action === "resume");
        summary = `${action === "resume" ? "Resumed" : "Paused"} ${where} campaign ${campaignId}`;
      } else if (action === "set_budget") {
        const { previous } = await googleSetDailyBudget(creds, account.externalId, campaignId, dailyBudget);
        summary = `Changed ${where} campaign ${campaignId} daily budget from ${money(previous, accountCurrency)} to ${money(dailyBudget, accountCurrency)}`;
        result = { previousDailyBudget: previous };
      } else {
        result = await googleCreateCampaign(creds, account.externalId, name, dailyBudget);
        summary = `Created ${where} campaign "${name}" at ${money(dailyBudget, accountCurrency)} a day — paused, waiting to be switched on`;
      }
    } else {
      const token = await metaToken(client.companyId);
      if (action === "pause" || action === "resume") {
        await metaSetCampaignStatus(token, campaignId, action === "resume");
        summary = `${action === "resume" ? "Resumed" : "Paused"} ${where} campaign ${campaignId}`;
      } else if (action === "set_budget") {
        const { previous } = await metaSetDailyBudget(token, campaignId, dailyBudget);
        summary = `Changed ${where} campaign ${campaignId} daily budget from ${money(previous, accountCurrency)} to ${money(dailyBudget, accountCurrency)}`;
        result = { previousDailyBudget: previous };
      } else {
        result = await metaCreateCampaign(token, account.externalId, name, dailyBudget, String(body.objective || "OUTCOME_LEADS"));
        summary = `Created ${where} campaign "${name}" at ${money(dailyBudget, accountCurrency)} a day — paused, waiting to be switched on`;
      }
    }

    await logActivity(client.id, body.via === "claude" ? "Claude" : user.email, summary, { platform, action, accountId: account.externalId, ...result });
    // Pull fresh numbers in the background so the dashboard reflects the change.
    void syncClient(client.id);
    res.json({ ok: true, summary, ...result });
  } catch (err: any) {
    console.error("[client-services] ad action failed:", err?.message || err);
    res.status(502).json({ message: err?.message || "The change was not made." });
  }
});

// --- Full ad account control for Claude (cs-ads-control.ts) ---
// Reads need view; changes need manage AND "Ad changes" switched on. Nothing here can make a campaign go live.

type Linked = { client: ClientWithData; account: ClientWithData["connections"][number] };

async function linkedAccount(req: Request, res: Response, service: string, label: string): Promise<Linked | null> {
  const client = await ownedClient(req);
  if (!client) {
    res.status(404).json({ message: "Client not found" });
    return null;
  }
  const accounts = client.connections.filter((c) => c.service === service);
  const wanted = req.body?.accountId ?? req.query?.accountId;
  const account = wanted ? accounts.find((c) => c.externalId.replace(/\D/g, "") === String(wanted).replace(/\D/g, "")) : accounts[0];
  if (!account) {
    res.status(400).json({ message: `${client.name} has no ${label} linked.` });
    return null;
  }
  return { client, account };
}

async function changesAllowed(client: ClientWithData, res: Response): Promise<boolean> {
  const settings = await getSettings(client.companyId);
  if (!settings.adChangesEnabled) {
    res.status(403).json({ message: "Ad changes are switched off. Turn them on under Client services → Settings." });
    return false;
  }
  return true;
}

/** Refuse a daily budget whose monthly equivalent is above the client's cap. */
async function budgetWithinCap(client: ClientWithData, account: Linked["account"], daily: number[], res: Response): Promise<boolean> {
  if (!daily.length) return true;
  const settings = await getSettings(client.companyId);
  const fx = await getFx(client.companyId);
  const capCurrency = clientCurrency(client);
  const accountCurrency = (account.cacheJson as unknown as SectionSummary | null)?.currency || capCurrency;
  const cap = capFor(client, settings.defaultAdSpendCapCents, fx);
  for (const d of daily) {
    const monthly = convert(d * DAYS_PER_MONTH, accountCurrency, capCurrency, fx);
    if (monthly === null) {
      res.status(403).json({ message: `Refused: no exchange rate is available to check a ${accountCurrency} budget against the ${capCurrency} cap.` });
      return false;
    }
    if (monthly > cap) {
      res.status(403).json({
        message: `Refused: ${money(d, accountCurrency)} a day is about ${money(monthly, capCurrency)} a month, above ${client.name}'s ${money(cap, capCurrency)} cap (change it in Client services).`,
      });
      return false;
    }
  }
  return true;
}

function controlError(res: Response, err: any) {
  if (err instanceof GuardError) return res.status(403).json({ message: err.message });
  console.error("[client-services] ads control failed:", err?.message || err);
  return res.status(502).json({ message: err?.message || "The ad platform refused the request." });
}

const actor = (req: Request) => ((req.body?.via === "claude" ? "Claude" : (req as any).user?.email) as string) || "Claude";

router.post("/service-clients/:id/google-ads/query", ...view, async (req: Request, res: Response) => {
  try {
    const l = await linkedAccount(req, res, "GOOGLE_ADS", "Google Ads account");
    if (!l) return;
    const creds = await googleAdsCredentials(l.client.companyId);
    res.json(await googleQuery(creds, l.account.externalId, String(req.body?.query || ""), Number(req.body?.limit) || 2000));
  } catch (err) {
    controlError(res, err);
  }
});

router.post("/service-clients/:id/google-ads/keyword-ideas", ...view, async (req: Request, res: Response) => {
  try {
    const l = await linkedAccount(req, res, "GOOGLE_ADS", "Google Ads account");
    if (!l) return;
    const creds = await googleAdsCredentials(l.client.companyId);
    const request = req.body?.request && typeof req.body.request === "object" ? req.body.request : {};
    res.json({ ideas: await googleKeywordIdeas(creds, l.account.externalId, request) });
  } catch (err) {
    controlError(res, err);
  }
});

router.post("/service-clients/:id/google-ads/mutate", ...manage, async (req: Request, res: Response) => {
  try {
    const l = await linkedAccount(req, res, "GOOGLE_ADS", "Google Ads account");
    if (!l || !(await changesAllowed(l.client, res))) return;
    const creds = await googleAdsCredentials(l.client.companyId);
    const plan = await planGoogleChanges(creds, l.account.externalId, req.body?.operations);
    if (plan.removes && req.body?.confirmRemove !== true) {
      return res.status(409).json({ message: `This removes ${plan.removes} item(s). Confirm with the user, then send confirmRemove: true.` });
    }
    if (!(await budgetWithinCap(l.client, l.account, plan.dailyBudgets, res))) return;
    const validateOnly = req.body?.validateOnly === true;
    const result = await googleApplyChanges(creds, l.account.externalId, plan, { validateOnly, partialFailure: req.body?.partialFailure === true });
    if (!validateOnly) {
      const summary = String(req.body?.summary || "").slice(0, 300) || `${plan.operations.length} Google Ads change(s)`;
      await logActivity(l.client.id, actor(req), `Google Ads: ${summary}`, {
        accountId: l.account.externalId,
        operations: plan.operations,
        results: result.results,
        notes: plan.notes,
      } as any);
      void syncClient(l.client.id);
    }
    res.json({ ok: true, notes: plan.notes, ...result });
  } catch (err) {
    controlError(res, err);
  }
});

router.post("/service-clients/:id/meta-ads/read", ...view, async (req: Request, res: Response) => {
  try {
    const l = await linkedAccount(req, res, "META_ADS", "Meta ad account");
    if (!l) return;
    const token = await metaToken(l.client.companyId);
    const path = String(req.body?.path || `act_${l.account.externalId.replace(/\D/g, "")}`);
    res.json(await metaRead(token, path, req.body?.params));
  } catch (err) {
    controlError(res, err);
  }
});

router.post("/service-clients/:id/meta-ads/write", ...manage, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    if (!(await changesAllowed(client, res))) return;
    const accounts = client.connections.filter((c) => c.service === "META_ADS");
    if (!accounts.length) return res.status(400).json({ message: `${client.name} has no Meta ad account linked.` });
    const token = await metaToken(client.companyId);
    const plan = await planMetaWrite(
      token,
      accounts.map((a) => a.externalId.replace(/\D/g, "")),
      String(req.body?.method || "POST").toUpperCase(),
      String(req.body?.path || ""),
      req.body?.params
    );
    if (plan.isRemove && req.body?.confirmDelete !== true) {
      return res.status(409).json({ message: "This deletes something. Confirm with the user, then send confirmDelete: true." });
    }
    const account = accounts[0]!;
    if (!(await budgetWithinCap(client, account, plan.dailyBudget !== null ? [plan.dailyBudget] : [], res))) return;
    const result = await metaApplyWrite(token, plan);
    const summary = String(req.body?.summary || "").slice(0, 300) || `${plan.method} ${plan.path}`;
    await logActivity(client.id, actor(req), `Meta: ${summary}`, { method: plan.method, path: plan.path, params: plan.params, notes: plan.notes, result } as any);
    void syncClient(client.id);
    res.json({ ok: true, notes: plan.notes, result });
  } catch (err) {
    controlError(res, err);
  }
});

router.post("/service-clients/:id/ads/upload-image", ...manage, async (req: Request, res: Response) => {
  try {
    const platform = req.body?.platform === "meta" ? "meta" : req.body?.platform === "google" ? "google" : null;
    if (!platform) return res.status(400).json({ message: "platform must be 'google' or 'meta'." });
    const l = await linkedAccount(req, res, platform === "google" ? "GOOGLE_ADS" : "META_ADS", platform === "google" ? "Google Ads account" : "Meta ad account");
    if (!l || !(await changesAllowed(l.client, res))) return;
    let image: { mimeType: string; data: Buffer };
    if (req.body?.driveFileId) {
      if (!l.client.driveFolderId) return res.status(400).json({ message: `${l.client.name} has no Drive folder yet.` });
      image = await readClientImage(l.client.companyId, l.client.driveFolderId, String(req.body.driveFileId));
    } else if (req.body?.imageUrl) {
      image = await fetchPublicImage(String(req.body.imageUrl));
    } else {
      return res.status(400).json({ message: "Give driveFileId (from the client's Drive folder) or imageUrl." });
    }
    const name = String(req.body?.name || `Image ${new Date().toISOString().slice(0, 16)}`).slice(0, 120);
    const result =
      platform === "google"
        ? await googleUploadImage(await googleAdsCredentials(l.client.companyId), l.account.externalId, name, image.data)
        : await metaUploadImage(await metaToken(l.client.companyId), l.account.externalId.replace(/\D/g, ""), name, image.data);
    await logActivity(l.client.id, actor(req), `${platform === "google" ? "Google Ads" : "Meta"}: uploaded image "${name}"`, result as any);
    res.json({ ok: true, ...result });
  } catch (err) {
    controlError(res, err);
  }
});

router.post("/service-clients/:id/analytics/report", ...view, async (req: Request, res: Response) => {
  try {
    const l = await linkedAccount(req, res, "GA4", "Google Analytics property");
    if (!l) return;
    res.json(await ga4Report(await googleClient(l.client.companyId), l.account.externalId, req.body?.request || {}));
  } catch (err: any) {
    controlError(res, new Error(googleErrorMessage(err)));
  }
});

router.post("/service-clients/:id/search-console/query", ...view, async (req: Request, res: Response) => {
  try {
    const l = await linkedAccount(req, res, "GSC", "Search Console site");
    if (!l) return;
    res.json(await gscQuery(await googleClient(l.client.companyId), l.account.externalId, req.body?.request || {}));
  } catch (err: any) {
    controlError(res, new Error(googleErrorMessage(err)));
  }
});

export default router;
