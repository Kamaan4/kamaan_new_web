import type { ServiceClientRow } from "../../utils/api";

/** Client services mode — the sections every client workspace has, in sidebar order. */

export const CS_BASE = "/app/cs";
export const CS_SETTINGS_PATH = `${CS_BASE}/settings`;

export type CsSection = {
  /** URL segment after the client id; "" is the Overview. */
  key: string;
  label: string;
  group: "" | "Marketing" | "Money" | "Library" | "Record";
  /** For live-data sections: one line on what the numbers are. */
  about?: string;
};

export const CS_SECTIONS: CsSection[] = [
  { key: "", label: "Overview", group: "" },
  { key: "seo", label: "SEO", group: "Marketing", about: "Search rankings, clicks and top pages from Google Search Console." },
  { key: "analytics", label: "Analytics", group: "Marketing", about: "Website visitors and where they came from, from Google Analytics." },
  { key: "google-ads", label: "Google Ads", group: "Marketing", about: "Spend and results by campaign, read through the manager account." },
  { key: "meta-ads", label: "Meta Ads", group: "Marketing", about: "Spend, reach and leads by campaign, read through Business Manager." },
  { key: "social", label: "Social", group: "Marketing", about: "Facebook page and Instagram account followers." },
  { key: "website-health", label: "Website health", group: "Marketing", about: "Whether the site is up, how fast it is, and when its certificate and domain run out." },
  { key: "money", label: "Invoices & quotes", group: "Money" },
  { key: "files", label: "Files", group: "Library" },
  { key: "brand-kit", label: "Brand kit", group: "Library" },
  { key: "vault", label: "Vault", group: "Library" },
  { key: "key-info", label: "Key info", group: "Library" },
  { key: "reports", label: "Reports", group: "Record" },
  { key: "connections", label: "Connections", group: "Record" },
  { key: "activity", label: "Activity", group: "Record" },
];

/** Sections drawn by the shared live-data view. */
export const CS_DATA_SECTIONS = ["seo", "analytics", "google-ads", "meta-ads", "social", "website-health"];

/** Accounts that can be linked to a client. `hint` says what the ID looks like. */
export const CS_SERVICES: { key: string; label: string; hint: string }[] = [
  { key: "GSC", label: "Google Search Console", hint: "The property, e.g. sc-domain:example.com or https://example.com/" },
  { key: "GA4", label: "Google Analytics", hint: "The GA4 property ID, e.g. 123456789" },
  { key: "GOOGLE_ADS", label: "Google Ads", hint: "The customer ID from the manager account, e.g. 123-456-7890" },
  { key: "META_ADS", label: "Meta Ads", hint: "The ad account ID, e.g. act_1234567890" },
  { key: "META_PAGE", label: "Facebook page", hint: "The page ID from Business Manager" },
  { key: "INSTAGRAM", label: "Instagram account", hint: "The Instagram account ID from Business Manager" },
];

export function csServiceLabel(key: string): string {
  return CS_SERVICES.find((s) => s.key === key)?.label ?? key;
}

/** `/app/cs/<clientId>/<section>` → its parts; clientId is null on the board and on Settings. */
export function parseCsPath(pathname: string): { clientId: string | null; section: string } {
  const m = pathname.match(/^\/app\/cs\/([^/]+)(?:\/([^/]+))?/);
  if (!m || m[1] === "settings") return { clientId: null, section: "" };
  return { clientId: decodeURIComponent(m[1]), section: m[2] ?? "" };
}

export function csPath(clientId: string, section = ""): string {
  return `${CS_BASE}/${encodeURIComponent(clientId)}${section ? `/${section}` : ""}`;
}

export type SectionProps = { client: ServiceClientRow; canManage: boolean; reload: () => Promise<void> };

export function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

/** An amount in a given currency, e.g. "$1,000.00" or "PKR 276,919.00". */
export function moneyLabel(amount: number, currency: string): string {
  try {
    return amount.toLocaleString("en-US", { style: "currency", currency });
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function dateTimeLabel(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
}
