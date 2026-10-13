import prisma from "./prisma";
import { getSettings } from "./cs-google";

/**
 * Client services — exchange rates, so a client's ad spend can be shown in its own
 * currency while the All clients board adds everything up in US dollars.
 * Rates come from the free open.er-api.com feed (updated daily) and are kept on
 * the settings row, so a failed fetch falls back to the last known rates.
 */

/** `rates[code]` = how many of that currency one US dollar buys. */
export type Fx = { rates: Record<string, number>; fetchedAt: string };

const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const FEED = "https://open.er-api.com/v6/latest/USD";

async function fetchRates(): Promise<Fx | null> {
  try {
    const res = await fetch(FEED, { signal: AbortSignal.timeout(15_000) });
    const body: any = await res.json();
    if (!res.ok || body?.result !== "success" || typeof body.rates !== "object") return null;
    return { rates: body.rates, fetchedAt: new Date().toISOString() };
  } catch {
    return null;
  }
}

/** Current rates, refreshed when older than a day. Null only if no rates were ever fetched. */
export async function getFx(companyId: string): Promise<Fx | null> {
  const settings = await getSettings(companyId);
  const stored = settings.fxJson as unknown as Fx | null;
  if (stored && Date.now() - new Date(stored.fetchedAt).getTime() < MAX_AGE_MS) return stored;
  const fresh = await fetchRates();
  if (!fresh) return stored;
  await prisma.clientServicesSettings.update({ where: { companyId }, data: { fxJson: fresh } });
  return fresh;
}

/** Convert between two currencies; null when a rate is missing. */
export function convert(amount: number, from: string, to: string, fx: Fx | null): number | null {
  if (from === to) return amount;
  const fromRate = from === "USD" ? 1 : fx?.rates[from];
  const toRate = to === "USD" ? 1 : fx?.rates[to];
  if (!fromRate || !toRate) return null;
  return (amount / fromRate) * toRate;
}
