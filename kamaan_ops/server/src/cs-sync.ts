import type { Prisma } from "@prisma/client";
import prisma from "./prisma";
import { decryptSecret, type GoogleAdsCredentials } from "./google-ads-api";
import { isInvalidGrant, markCsGoogleLoginDead, markGoogleAdsLoginDead } from "./google-login-status";
import { getSettings, googleClient } from "./cs-google";
import { convert, type Fx } from "./cs-fx";
import {
  fetchAnalytics,
  fetchFacebookPage,
  fetchGoogleAds,
  fetchInstagram,
  fetchMetaAds,
  fetchSearchConsole,
  fetchWebsiteHealth,
  type SectionSummary,
} from "./cs-sources";
import { sendDailyConnectionHealthAlerts } from "./cs-health-alert";

/**
 * Client services — pulls each linked account's numbers, caches them on the
 * connection, keeps one snapshot per day for history, and works out what needs
 * attention. Runs nightly and on demand ("Refresh").
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export type ClientWithData = Prisma.ServiceClientGetPayload<{ include: { connections: true; infoItems: true } }>;

function today(): Date {
  return new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
}

export async function googleAdsCredentials(companyId: string): Promise<GoogleAdsCredentials> {
  const conn = await prisma.googleAdsConnection.findUnique({ where: { companyId } });
  if (!conn?.refreshTokenEnc) {
    throw new Error("Google Ads is not connected. Connect the manager account under Agency → Marketing → Google Ads.");
  }
  return {
    clientId: conn.oauthClientId,
    clientSecret: decryptSecret(conn.oauthClientSecretEnc),
    developerToken: decryptSecret(conn.developerTokenEnc),
    refreshToken: decryptSecret(conn.refreshTokenEnc),
    managerCustomerId: conn.managerCustomerId,
    companyId,
  };
}

export async function metaToken(companyId: string): Promise<string> {
  const settings = await getSettings(companyId);
  if (!settings.metaTokenEnc) throw new Error("Meta is not connected. Paste the system-user token under Client services → Settings.");
  return decryptSecret(settings.metaTokenEnc);
}

async function fetchFor(companyId: string, service: string, externalId: string): Promise<SectionSummary> {
  switch (service) {
    case "GSC":
      return fetchSearchConsole(await googleClient(companyId), externalId);
    case "GA4":
      return fetchAnalytics(await googleClient(companyId), externalId);
    case "GOOGLE_ADS":
      return fetchGoogleAds(await googleAdsCredentials(companyId), externalId);
    case "META_ADS":
      return fetchMetaAds(await metaToken(companyId), externalId);
    case "META_PAGE":
      return fetchFacebookPage(await metaToken(companyId), externalId);
    case "INSTAGRAM":
      return fetchInstagram(await metaToken(companyId), externalId);
    default:
      throw new Error("Unknown service.");
  }
}

async function saveSnapshot(serviceClientId: string, service: string, numbers: Record<string, number>) {
  const day = today();
  await prisma.serviceClientMetric.upsert({
    where: { serviceClientId_service_day: { serviceClientId, service, day } },
    update: { data: numbers },
    create: { serviceClientId, service, day, data: numbers },
  });
}

/** Refresh every linked account and the website check for one client. Never throws; errors are stored per account. */
export async function syncClient(serviceClientId: string): Promise<void> {
  const client = await prisma.serviceClient.findUnique({ where: { id: serviceClientId }, include: { connections: true } });
  if (!client) return;

  for (const conn of client.connections) {
    try {
      const summary = await fetchFor(client.companyId, conn.service, conn.externalId);
      await prisma.serviceClientConnection.update({
        where: { id: conn.id },
        // Round-trip through JSON so optional fields left undefined are dropped before storing.
        data: { status: "CONNECTED", lastError: null, lastSyncedAt: new Date(), cacheJson: JSON.parse(JSON.stringify(summary)) },
      });
      await saveSnapshot(client.id, conn.service, summary.numbers);
    } catch (err: any) {
      if (isInvalidGrant(err)) {
        if (conn.service === "GOOGLE_ADS") await markGoogleAdsLoginDead(client.companyId);
        if (conn.service === "GSC" || conn.service === "GA4") await markCsGoogleLoginDead(client.companyId);
      }
      await prisma.serviceClientConnection.update({
        where: { id: conn.id },
        data: { status: "ERROR", lastError: String(err?.message || err).slice(0, 500) },
      });
    }
  }

  if (client.website) {
    try {
      const health = await fetchWebsiteHealth(client.website);
      await prisma.serviceClient.update({ where: { id: client.id }, data: { healthJson: health, healthCheckedAt: new Date() } });
      await saveSnapshot(client.id, "WEBSITE", health.numbers);
    } catch (err: any) {
      const failed: SectionSummary = { kpis: [{ label: "Website", value: "Could not check", hint: String(err?.message || err) }], tables: [], numbers: {} };
      await prisma.serviceClient.update({ where: { id: client.id }, data: { healthJson: failed, healthCheckedAt: new Date() } });
    }
  }
}

export async function syncAllClients(): Promise<void> {
  const clients = await prisma.serviceClient.findMany({ where: { status: "ACTIVE" }, select: { id: true } });
  for (const c of clients) {
    try {
      await syncClient(c.id);
    } catch (err) {
      console.error("[client-services] sync failed for", c.id, err);
    }
  }
}

/** Full nightly pass: refresh every client, then ping Aubi once if anything is broken. */
export async function runNightlyClientServicesSync(): Promise<void> {
  await syncAllClients();
  try {
    const result = await sendDailyConnectionHealthAlerts();
    if (result.issues === 0) {
      console.info("[client-services] nightly health check: all green");
    } else {
      console.info("[client-services] nightly health check:", result.issues, "issue(s), alerts to", result.companies, "company");
    }
  } catch (err) {
    console.error("[client-services] health alert failed", err);
  }
}

/** Nightly refresh, in the same style as the billing job scheduler. */
export function startClientServicesScheduler(): void {
  setTimeout(() => {
    void runNightlyClientServicesSync();
    setInterval(() => void runNightlyClientServicesSync(), DAY_MS);
  }, 90_000);
}

// --- Attention & health ---

export type AttentionItem = { level: "red" | "amber"; message: string };

function numbersOf(json: unknown): Record<string, number> {
  const n = (json as SectionSummary | null)?.numbers;
  return n && typeof n === "object" ? n : {};
}

const isAdAccount = (c: { service: string }) => c.service === "GOOGLE_ADS" || c.service === "META_ADS";
const currencyOf = (json: unknown): string | undefined => (json as SectionSummary | null)?.currency || undefined;

/**
 * The currency a client's money is shown in: that of its first synced ad account,
 * or USD until one has synced. Its spending cap is in this currency too.
 */
export function clientCurrency(client: ClientWithData): string {
  for (const c of client.connections) {
    const currency = isAdAccount(c) ? currencyOf(c.cacheJson) : undefined;
    if (currency) return currency;
  }
  return "USD";
}

/**
 * This month's ad spend across the client's Google Ads and Meta accounts (from the
 * last sync), in the client's currency. An account in another currency is converted;
 * if its rate is unknown the amount is added as it is.
 */
export function monthSpend(client: ClientWithData, fx: Fx | null): number {
  const to = clientCurrency(client);
  return client.connections.filter(isAdAccount).reduce((sum, c) => {
    const amount = numbersOf(c.cacheJson).spendMonth ?? 0;
    return sum + (convert(amount, currencyOf(c.cacheJson) ?? to, to, fx) ?? amount);
  }, 0);
}

/**
 * The client's monthly cap in the client's currency: its own cap if set, otherwise
 * the company default (kept in US dollars) converted.
 */
export function capFor(client: ClientWithData, defaultCapCents: number, fx: Fx | null): number {
  if (client.adSpendCapCents !== null) return client.adSpendCapCents / 100;
  const usd = defaultCapCents / 100;
  return convert(usd, "USD", clientCurrency(client), fx) ?? usd;
}

const SERVICE_NAMES: Record<string, string> = {
  GSC: "Search Console",
  GA4: "Analytics",
  GOOGLE_ADS: "Google Ads",
  META_ADS: "Meta Ads",
  META_PAGE: "Facebook page",
  INSTAGRAM: "Instagram",
};

export function attentionFor(client: ClientWithData, defaultCapCents: number, fx: Fx | null): AttentionItem[] {
  const items: AttentionItem[] = [];
  for (const c of client.connections) {
    if (c.status === "ERROR") {
      items.push({ level: "red", message: `${SERVICE_NAMES[c.service] ?? c.service} could not be read: ${c.lastError ?? "unknown error"}` });
    }
  }
  const health = numbersOf(client.healthJson);
  if (health.up === 0) items.push({ level: "red", message: "The website did not answer at the last check." });
  const expiring = (days: number | undefined, what: string) => {
    if (days === undefined) return;
    if (days < 0) items.push({ level: "red", message: `${what} has expired.` });
    else if (days <= 30) items.push({ level: "amber", message: `${what} runs out in ${days} day${days === 1 ? "" : "s"}.` });
  };
  expiring(health.sslDaysLeft, "The website's security certificate");
  expiring(health.domainDaysLeft, "The domain registration");
  for (const i of client.infoItems) {
    if (!i.expiresOn) continue;
    expiring(Math.ceil((i.expiresOn.getTime() - Date.now()) / DAY_MS), i.label);
  }
  const cap = capFor(client, defaultCapCents, fx);
  const spend = monthSpend(client, fx);
  if (cap > 0 && spend >= cap) items.push({ level: "red", message: "This month's ad spend has reached the spending cap." });
  else if (cap > 0 && spend >= cap * 0.9) items.push({ level: "amber", message: "This month's ad spend is close to the spending cap." });
  return items;
}

export function healthLevel(client: ClientWithData, attention: AttentionItem[]): "red" | "amber" | "green" | "setup" {
  if (attention.some((a) => a.level === "red")) return "red";
  if (attention.length > 0) return "amber";
  return client.connections.length > 0 ? "green" : "setup";
}

export async function logActivity(serviceClientId: string, actor: string, summary: string, detail?: Prisma.InputJsonValue) {
  await prisma.serviceClientActivity.create({ data: { serviceClientId, actor, summary, ...(detail === undefined ? {} : { detail }) } });
}
