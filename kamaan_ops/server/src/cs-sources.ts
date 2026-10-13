import tls from "tls";
import type { OAuth2Client } from "google-auth-library";
import { search, normalizeCustomerId, type GoogleAdsCredentials } from "./google-ads-api";
import { googleErrorMessage } from "./cs-google";

/**
 * Client services — one fetcher per data source. Each returns the same
 * `SectionSummary` shape so the dashboard, alerts, reports and the Claude tools
 * can all read any source the same way.
 */

/**
 * What a chart measures. It picks the chart's colour, so the same kind of number
 * is the same colour on every page.
 */
export type ChartMeasure = "money" | "results" | "traffic" | "reach";

export type SectionChart = {
  title: string;
  /** "line" = one value per day (labels are YYYY-MM-DD); "bars" = ranked categories. */
  kind: "line" | "bars";
  format: "int" | "money" | "fixed1";
  currency?: string;
  measure: ChartMeasure;
  labels: string[];
  values: number[];
};

export type SectionKpi = {
  label: string;
  value: string;
  hint?: string;
  /** Change against the previous period of the same length, as a fraction (0.12 = +12%). */
  delta?: number | undefined;
  /** False when a rise is bad news (cost per lead, average position); null when it is neither (spend). */
  upIsGood?: boolean | null;
};

export type SectionSummary = {
  kpis: SectionKpi[];
  tables: { title: string; columns: string[]; rows: string[][] }[];
  charts?: SectionChart[];
  /** Raw numbers behind the KPIs, for daily history, alerts and reports. */
  numbers: Record<string, number>;
  currency?: string;
};

const int = (n: number) => Math.round(n).toLocaleString("en-US");
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const num = (v: unknown) => Number(v ?? 0) || 0;
export function money(amount: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}
function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 86400000);
}
/** The ISO days from `from` days ago to `to` days ago, oldest first. */
function dayRange(from: number, to: number): string[] {
  const days: string[] = [];
  for (let n = from; n >= to; n--) days.push(isoDay(daysAgo(n)));
  return days;
}
/** Change from `previous` to `current` as a fraction; undefined when there is nothing to compare with. */
function change(current: number, previous: number): number | undefined {
  return previous > 0 ? (current - previous) / previous : undefined;
}
/** A daily line chart from a day → value lookup; days with no data count as zero. */
function dailyChart(
  title: string,
  measure: ChartMeasure,
  days: string[],
  byDay: Map<string, number>,
  format: SectionChart["format"] = "int",
  currency?: string
): SectionChart {
  return { title, kind: "line", format, measure, labels: days, values: days.map((d) => byDay.get(d) ?? 0), ...(currency ? { currency } : {}) };
}
/** A ranked bar chart of the biggest categories, dropping empty ones. */
function barChart(
  title: string,
  measure: ChartMeasure,
  rows: { label: string; value: number }[],
  format: SectionChart["format"] = "int",
  currency?: string
): SectionChart {
  const top = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 8);
  return { title, kind: "bars", format, measure, labels: top.map((r) => r.label), values: top.map((r) => r.value), ...(currency ? { currency } : {}) };
}

// --- Google Search Console ---

type GscRow = { keys?: string[]; clicks?: number; impressions?: number; ctr?: number; position?: number };

export async function fetchSearchConsole(client: OAuth2Client, siteUrl: string): Promise<SectionSummary> {
  // Search Console data lags about two days. 28 days, and the 28 before them for comparison.
  const days = dayRange(29, 2);
  const range = { startDate: days[0], endDate: days[days.length - 1] };
  const previous = { startDate: isoDay(daysAgo(57)), endDate: isoDay(daysAgo(30)) };
  const query = async (extra: Record<string, unknown>, dates = range) => {
    const res = await client.request<{ rows?: GscRow[] }>({
      url: `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
      method: "POST",
      data: { ...dates, ...extra },
    });
    return res.data.rows ?? [];
  };
  try {
    const [totals, before, daily, devices, queries, pages] = await Promise.all([
      query({}),
      query({}, previous),
      query({ dimensions: ["date"], rowLimit: 100 }),
      query({ dimensions: ["device"] }),
      query({ dimensions: ["query"], rowLimit: 10 }),
      query({ dimensions: ["page"], rowLimit: 10 }),
    ]);
    const t = totals[0] ?? {};
    const p = before[0] ?? {};
    const row = (r: GscRow) => [r.keys?.[0] ?? "", int(num(r.clicks)), int(num(r.impressions)), num(r.position).toFixed(1)];
    const byDay = (pick: (r: GscRow) => number) => new Map(daily.map((r) => [r.keys?.[0] ?? "", pick(r)]));
    const title = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
    return {
      kpis: [
        { label: "Search clicks", value: int(num(t.clicks)), hint: "Last 28 days", delta: change(num(t.clicks), num(p.clicks)) },
        { label: "Times shown", value: int(num(t.impressions)), delta: change(num(t.impressions), num(p.impressions)) },
        { label: "Click rate", value: pct(num(t.ctr)), delta: change(num(t.ctr), num(p.ctr)) },
        { label: "Average position", value: num(t.position).toFixed(1), delta: change(num(t.position), num(p.position)), upIsGood: false },
      ],
      charts: [
        dailyChart("Search clicks per day", "traffic", days, byDay((r) => num(r.clicks))),
        dailyChart("Times shown per day", "reach", days, byDay((r) => num(r.impressions))),
        barChart("Clicks by device", "traffic", devices.map((r) => ({ label: title(r.keys?.[0] ?? ""), value: num(r.clicks) }))),
        barChart("Clicks by search", "traffic", queries.map((r) => ({ label: r.keys?.[0] ?? "", value: num(r.clicks) }))),
      ],
      tables: [
        { title: "Top searches", columns: ["Search", "Clicks", "Shown", "Position"], rows: queries.map(row) },
        { title: "Top pages", columns: ["Page", "Clicks", "Shown", "Position"], rows: pages.map(row) },
      ],
      numbers: { clicks: num(t.clicks), impressions: num(t.impressions), ctr: num(t.ctr), position: num(t.position) },
    };
  } catch (err) {
    throw new Error(googleErrorMessage(err));
  }
}

// --- Google Analytics (GA4) ---

type Ga4Row = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };
type Ga4Report = { rows?: Ga4Row[]; totals?: Ga4Row[] };

export async function fetchAnalytics(client: OAuth2Client, propertyId: string): Promise<SectionSummary> {
  const id = propertyId.replace(/\D/g, "");
  if (!id) throw new Error("The Analytics property ID should be a number, e.g. 123456789.");
  const metrics = [{ name: "activeUsers" }, { name: "sessions" }, { name: "keyEvents" }];
  const report = async (data: Record<string, unknown>) =>
    (await client.request<Ga4Report>({ url: `https://analyticsdata.googleapis.com/v1beta/properties/${id}:runReport`, method: "POST", data })).data;
  const current = [{ startDate: "28daysAgo", endDate: "yesterday" }];
  try {
    const [byChannel, before, daily] = await Promise.all([
      report({
        dateRanges: current,
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics,
        metricAggregations: ["TOTAL"],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 10,
      }),
      report({ dateRanges: [{ startDate: "56daysAgo", endDate: "29daysAgo" }], metrics, metricAggregations: ["TOTAL"] }),
      report({ dateRanges: current, dimensions: [{ name: "date" }], metrics: [{ name: "activeUsers" }, { name: "sessions" }], limit: 100 }),
    ]);
    const totalsOf = (r: Ga4Report) => (r.totals?.[0]?.metricValues ?? []).map((m) => num(m.value));
    const [users = 0, sessions = 0, keyEvents = 0] = totalsOf(byChannel);
    const [prevUsers = 0, prevSessions = 0, prevKeyEvents = 0] = totalsOf(before);
    // GA4 writes days as 20261012.
    const day = (r: Ga4Row) => (r.dimensionValues?.[0]?.value ?? "").replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
    const days = dayRange(28, 1);
    const channels = byChannel.rows ?? [];
    return {
      kpis: [
        { label: "Visitors", value: int(users), hint: "Last 28 days", delta: change(users, prevUsers) },
        { label: "Visits", value: int(sessions), delta: change(sessions, prevSessions) },
        { label: "Key actions", value: int(keyEvents), hint: "Enquiries, sign-ups and other tracked actions", delta: change(keyEvents, prevKeyEvents) },
        { label: "Visits per visitor", value: users > 0 ? (sessions / users).toFixed(2) : "—" },
      ],
      charts: [
        dailyChart("Visitors per day", "traffic", days, new Map((daily.rows ?? []).map((r) => [day(r), num(r.metricValues?.[0]?.value)]))),
        dailyChart("Visits per day", "reach", days, new Map((daily.rows ?? []).map((r) => [day(r), num(r.metricValues?.[1]?.value)]))),
        barChart("Visits by source", "traffic", channels.map((r) => ({ label: r.dimensionValues?.[0]?.value ?? "", value: num(r.metricValues?.[1]?.value) }))),
        barChart("Key actions by source", "results", channels.map((r) => ({ label: r.dimensionValues?.[0]?.value ?? "", value: num(r.metricValues?.[2]?.value) }))),
      ],
      tables: [
        {
          title: "Where visitors came from",
          columns: ["Source", "Visitors", "Visits", "Key actions"],
          rows: channels.map((r) => [
            r.dimensionValues?.[0]?.value ?? "",
            int(num(r.metricValues?.[0]?.value)),
            int(num(r.metricValues?.[1]?.value)),
            int(num(r.metricValues?.[2]?.value)),
          ]),
        },
      ],
      numbers: { users, sessions, keyEvents },
    };
  } catch (err) {
    throw new Error(googleErrorMessage(err));
  }
}

// --- Google Ads (through the manager account) ---

type AdsMetrics = { costMicros?: string; clicks?: string; impressions?: string; conversions?: number };

export async function fetchGoogleAds(creds: GoogleAdsCredentials, rawCustomerId: string): Promise<SectionSummary> {
  const customerId = normalizeCustomerId(rawCustomerId);
  if (!customerId) throw new Error("The Google Ads customer ID should be 10 digits, like 123-456-7890.");
  const METRICS = "metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions";
  type TotalRow = { customer?: { currencyCode?: string }; segments?: { date?: string }; metrics?: AdsMetrics };
  type CampaignRow = { campaign?: { id?: string; name?: string; status?: string }; metrics?: AdsMetrics };
  // LAST_30_DAYS ends yesterday; the comparison is the 30 days before that.
  const days = dayRange(30, 1);
  const [daily, before, month, campaigns] = await Promise.all([
    search<TotalRow>(creds, customerId, `SELECT customer.currency_code, segments.date, ${METRICS} FROM customer WHERE segments.date DURING LAST_30_DAYS`),
    search<TotalRow>(
      creds,
      customerId,
      `SELECT ${METRICS} FROM customer WHERE segments.date BETWEEN '${isoDay(daysAgo(60))}' AND '${isoDay(daysAgo(31))}'`
    ),
    search<TotalRow>(creds, customerId, `SELECT metrics.cost_micros FROM customer WHERE segments.date DURING THIS_MONTH`),
    search<CampaignRow>(
      creds,
      customerId,
      `SELECT campaign.id, campaign.name, campaign.status, ${METRICS} FROM campaign ` +
        `WHERE segments.date DURING LAST_30_DAYS AND campaign.status != 'REMOVED' ORDER BY metrics.cost_micros DESC LIMIT 50`
    ),
  ]);
  const cost = (m?: AdsMetrics) => num(m?.costMicros) / 1_000_000;
  const currency = daily.find((r) => r.customer?.currencyCode)?.customer?.currencyCode || "USD";
  const sum = (rows: TotalRow[], pick: (m?: AdsMetrics) => number) => rows.reduce((a, r) => a + pick(r.metrics), 0);
  const totals = (rows: TotalRow[]) => ({
    spend: sum(rows, cost),
    clicks: sum(rows, (m) => num(m?.clicks)),
    impressions: sum(rows, (m) => num(m?.impressions)),
    conversions: sum(rows, (m) => num(m?.conversions)),
  });
  const now = totals(daily);
  const prev = totals(before);
  const spendMonth = sum(month, cost);
  const perConversion = (t: typeof now) => (t.conversions > 0 ? t.spend / t.conversions : 0);
  const byDay = (pick: (m?: AdsMetrics) => number) => new Map(daily.map((r) => [r.segments?.date ?? "", pick(r.metrics)]));
  return {
    kpis: [
      { label: "Spend", value: money(now.spend, currency), hint: "Last 30 days", delta: change(now.spend, prev.spend), upIsGood: null },
      { label: "Clicks", value: int(now.clicks), delta: change(now.clicks, prev.clicks) },
      { label: "Conversions", value: now.conversions.toFixed(1), delta: change(now.conversions, prev.conversions) },
      {
        label: "Cost per conversion",
        value: now.conversions > 0 ? money(perConversion(now), currency) : "—",
        // Only comparable when both periods had conversions.
        delta: now.conversions > 0 ? change(perConversion(now), perConversion(prev)) : undefined,
        upIsGood: false,
      },
      { label: "Cost per click", value: now.clicks > 0 ? money(now.spend / now.clicks, currency) : "—" },
      { label: "Click rate", value: now.impressions > 0 ? pct(now.clicks / now.impressions) : "—" },
      { label: "Spend this month", value: money(spendMonth, currency) },
    ],
    charts: [
      dailyChart("Spend per day", "money", days, byDay(cost), "money", currency),
      dailyChart("Clicks per day", "traffic", days, byDay((m) => num(m?.clicks))),
      dailyChart("Conversions per day", "results", days, byDay((m) => num(m?.conversions)), "fixed1"),
      barChart("Spend by campaign", "money", campaigns.map((r) => ({ label: r.campaign?.name ?? "", value: cost(r.metrics) })), "money", currency),
    ],
    tables: [
      {
        title: "Campaigns",
        columns: ["Campaign", "Status", "Spend", "Clicks", "Conversions", "ID"],
        rows: campaigns.map((r) => [
          r.campaign?.name ?? "",
          r.campaign?.status === "ENABLED" ? "Running" : r.campaign?.status === "PAUSED" ? "Paused" : r.campaign?.status ?? "",
          money(cost(r.metrics), currency),
          int(num(r.metrics?.clicks)),
          num(r.metrics?.conversions).toFixed(1),
          String(r.campaign?.id ?? ""),
        ]),
      },
    ],
    numbers: { spend: now.spend, clicks: now.clicks, impressions: now.impressions, conversions: now.conversions, spendMonth },
    currency,
  };
}

// --- Meta (Facebook / Instagram) ---

const META_GRAPH = `https://graph.facebook.com/${(process.env.META_GRAPH_VERSION || "v23.0").trim()}`;

export async function metaRequest<T>(
  token: string,
  path: string,
  params: Record<string, string> = {},
  method: "GET" | "POST" = "GET"
): Promise<T> {
  const url = new URL(`${META_GRAPH}/${path.replace(/^\//, "")}`);
  const init: RequestInit = { method, headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30_000) };
  if (method === "GET") {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  } else {
    init.body = new URLSearchParams(params);
  }
  const res = await fetch(url, init);
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok || body?.error) {
    const e = body?.error;
    if (e?.code === 190) {
      // Keep Meta's own wording: it says whether the token is malformed, expired or revoked.
      throw new Error(`Meta did not accept the access token (${e.message || "no reason given"}). Paste a fresh one under Client services → Settings.`);
    }
    throw new Error(e?.message || `Meta request failed (${res.status}).`);
  }
  return body as T;
}

export function normalizeAdAccountId(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return `act_${digits}`;
}

type MetaInsight = {
  campaign_id?: string;
  campaign_name?: string;
  date_start?: string;
  spend?: string;
  impressions?: string;
  clicks?: string;
  reach?: string;
  actions?: { action_type?: string; value?: string }[];
};
const metaLeads = (i?: MetaInsight) => num(i?.actions?.find((a) => a.action_type === "lead")?.value);

export async function fetchMetaAds(token: string, rawAccountId: string): Promise<SectionSummary> {
  const act = normalizeAdAccountId(rawAccountId);
  const fields = "spend,impressions,clicks,reach,actions";
  type Insights = { data?: MetaInsight[] };
  // last_30d ends yesterday; the comparison is the 30 days before that.
  const days = dayRange(30, 1);
  const [account, last30, before, daily, month, campaigns] = await Promise.all([
    metaRequest<{ currency?: string }>(token, act, { fields: "currency" }),
    metaRequest<Insights>(token, `${act}/insights`, { fields, date_preset: "last_30d" }),
    metaRequest<Insights>(token, `${act}/insights`, {
      fields,
      time_range: JSON.stringify({ since: isoDay(daysAgo(60)), until: isoDay(daysAgo(31)) }),
    }),
    metaRequest<Insights>(token, `${act}/insights`, { fields: "spend,clicks,reach,actions", date_preset: "last_30d", time_increment: "1", limit: "100" }),
    metaRequest<Insights>(token, `${act}/insights`, { fields: "spend", date_preset: "this_month" }),
    metaRequest<Insights>(token, `${act}/insights`, {
      fields: `campaign_id,campaign_name,${fields}`,
      level: "campaign",
      date_preset: "last_30d",
      limit: "50",
    }),
  ]);
  const currency = account.currency || "USD";
  const t = last30.data?.[0];
  const p = before.data?.[0];
  const spend = num(t?.spend);
  const leads = metaLeads(t);
  const clicks = num(t?.clicks);
  const impressions = num(t?.impressions);
  const spendMonth = num(month.data?.[0]?.spend);
  const perLead = (s: number, l: number) => (l > 0 ? s / l : 0);
  const byDay = (pick: (i: MetaInsight) => number) => new Map((daily.data ?? []).map((i) => [i.date_start ?? "", pick(i)]));
  const ranked = [...(campaigns.data ?? [])].sort((a, b) => num(b.spend) - num(a.spend));
  return {
    kpis: [
      { label: "Spend", value: money(spend, currency), hint: "Last 30 days", delta: change(spend, num(p?.spend)), upIsGood: null },
      { label: "People reached", value: int(num(t?.reach)), delta: change(num(t?.reach), num(p?.reach)) },
      { label: "Clicks", value: int(clicks), delta: change(clicks, num(p?.clicks)) },
      { label: "Leads", value: int(leads), delta: change(leads, metaLeads(p)) },
      {
        label: "Cost per lead",
        value: leads > 0 ? money(spend / leads, currency) : "—",
        // Only comparable when both periods had leads.
        delta: leads > 0 ? change(perLead(spend, leads), perLead(num(p?.spend), metaLeads(p))) : undefined,
        upIsGood: false,
      },
      { label: "Cost per click", value: clicks > 0 ? money(spend / clicks, currency) : "—" },
      { label: "Click rate", value: impressions > 0 ? pct(clicks / impressions) : "—" },
      { label: "Spend this month", value: money(spendMonth, currency) },
    ],
    charts: [
      dailyChart("Spend per day", "money", days, byDay((i) => num(i.spend)), "money", currency),
      dailyChart("People reached per day", "reach", days, byDay((i) => num(i.reach))),
      dailyChart("Clicks per day", "traffic", days, byDay((i) => num(i.clicks))),
      dailyChart("Leads per day", "results", days, byDay(metaLeads)),
      barChart("Spend by campaign", "money", ranked.map((c) => ({ label: c.campaign_name ?? "", value: num(c.spend) })), "money", currency),
      barChart("Leads by campaign", "results", ranked.map((c) => ({ label: c.campaign_name ?? "", value: metaLeads(c) }))),
    ],
    tables: [
      {
        title: "Campaigns",
        columns: ["Campaign", "Spend", "Reach", "Clicks", "Leads", "ID"],
        rows: ranked.map((c) => [
          c.campaign_name ?? "",
          money(num(c.spend), currency),
          int(num(c.reach)),
          int(num(c.clicks)),
          int(metaLeads(c)),
          c.campaign_id ?? "",
        ]),
      },
    ],
    numbers: { spend, clicks, impressions, reach: num(t?.reach), leads, spendMonth },
    currency,
  };
}

export async function fetchFacebookPage(token: string, pageId: string): Promise<SectionSummary> {
  const p = await metaRequest<{ name?: string; fan_count?: number; followers_count?: number }>(token, pageId.trim(), {
    fields: "name,fan_count,followers_count",
  });
  return {
    kpis: [
      { label: "Page", value: p.name || pageId },
      { label: "Followers", value: int(num(p.followers_count)) },
      { label: "Page likes", value: int(num(p.fan_count)) },
    ],
    tables: [],
    numbers: { followers: num(p.followers_count), likes: num(p.fan_count) },
  };
}

export async function fetchInstagram(token: string, accountId: string): Promise<SectionSummary> {
  const a = await metaRequest<{ username?: string; followers_count?: number; media_count?: number }>(token, accountId.trim(), {
    fields: "username,followers_count,media_count",
  });
  return {
    kpis: [
      { label: "Account", value: a.username ? `@${a.username}` : accountId },
      { label: "Followers", value: int(num(a.followers_count)) },
      { label: "Posts", value: int(num(a.media_count)) },
    ],
    tables: [],
    numbers: { followers: num(a.followers_count), posts: num(a.media_count) },
  };
}

// --- Website health (no account needed) ---

const TWO_PART_TLDS = new Set(["co.uk", "org.uk", "com.au", "net.au", "co.nz", "com.pk", "co.za", "com.sg", "co.in", "com.br", "ae.org"]);

function registrableDomain(host: string): string {
  const parts = host.split(".");
  const lastTwo = parts.slice(-2).join(".");
  return TWO_PART_TLDS.has(lastTwo) ? parts.slice(-3).join(".") : lastTwo;
}

/** Only public websites are checked — never an address on the server's own network. */
function isPublicHost(host: string): boolean {
  if (!host.includes(".") || /^(localhost|.*\.local|.*\.internal)$/i.test(host)) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) return false;
  return true;
}

function certificateExpiry(host: string): Promise<Date | null> {
  return new Promise((resolve) => {
    const socket = tls.connect({ host, port: 443, servername: host, timeout: 10_000 }, () => {
      const cert = socket.getPeerCertificate();
      socket.end();
      const d = cert?.valid_to ? new Date(cert.valid_to) : null;
      resolve(d && !Number.isNaN(d.getTime()) ? d : null);
    });
    socket.on("error", () => resolve(null));
    socket.on("timeout", () => {
      socket.destroy();
      resolve(null);
    });
  });
}

async function domainExpiry(domain: string): Promise<Date | null> {
  try {
    // rdap.org answers 403 to requests without a named client.
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      headers: { Accept: "application/rdap+json", "User-Agent": "KamaanOps/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const body: any = await res.json();
    const ev = (body?.events ?? []).find((e: any) => e?.eventAction === "expiration");
    const d = ev?.eventDate ? new Date(ev.eventDate) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
  } catch {
    return null;
  }
}

async function speedScore(url: string): Promise<number | null> {
  try {
    const api = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
    api.searchParams.set("url", url);
    api.searchParams.set("strategy", "mobile");
    api.searchParams.set("category", "performance");
    const key = (process.env.PAGESPEED_API_KEY || "").trim();
    if (key) api.searchParams.set("key", key);
    const res = await fetch(api, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) return null;
    const body: any = await res.json();
    const score = body?.lighthouseResult?.categories?.performance?.score;
    return typeof score === "number" ? Math.round(score * 100) : null;
  } catch {
    return null;
  }
}

const daysLeft = (d: Date | null) => (d ? Math.ceil((d.getTime() - Date.now()) / 86400000) : null);
const dateLabel = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "Unknown");

export async function fetchWebsiteHealth(website: string): Promise<SectionSummary> {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`);
  } catch {
    throw new Error("The client's website address is not valid. Fix it on the All clients board.");
  }
  if (!isPublicHost(url.hostname)) throw new Error("Only public websites can be checked.");

  const started = Date.now();
  const [page, certDate, domainDate, speed] = await Promise.all([
    fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20_000) })
      .then((r) => ({ ok: r.ok, status: r.status, ms: Date.now() - started }))
      .catch(() => ({ ok: false, status: 0, ms: Date.now() - started })),
    certificateExpiry(url.hostname),
    domainExpiry(registrableDomain(url.hostname)),
    speedScore(url.toString()),
  ]);
  const sslDays = daysLeft(certDate);
  const domainDays = daysLeft(domainDate);
  const numbers: Record<string, number> = { up: page.ok ? 1 : 0, responseMs: page.ms };
  if (speed !== null) numbers.speedScore = speed;
  if (sslDays !== null) numbers.sslDaysLeft = sslDays;
  if (domainDays !== null) numbers.domainDaysLeft = domainDays;
  return {
    kpis: [
      { label: "Website", value: page.ok ? "Up" : "Down", hint: page.status ? `Answered with code ${page.status}` : "No answer" },
      { label: "Response time", value: `${(page.ms / 1000).toFixed(1)}s` },
      {
        label: "Mobile speed score",
        value: speed === null ? "Not available" : `${speed} / 100`,
        ...(speed === null ? { hint: "Google's speed test needs a free API key (PAGESPEED_API_KEY) on the server" } : {}),
      },
      { label: "Security certificate", value: sslDays === null ? "Unknown" : `${sslDays} days left`, hint: `Expires ${dateLabel(certDate)}` },
      { label: "Domain", value: domainDays === null ? "Unknown" : `${domainDays} days left`, hint: `Renews ${dateLabel(domainDate)}` },
    ],
    tables: [],
    numbers,
  };
}
