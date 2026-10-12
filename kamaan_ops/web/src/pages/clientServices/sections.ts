/** Client services mode — the sections every client workspace has, in sidebar order. */

export const CS_BASE = "/app/cs";

export type CsSection = {
  /** URL segment after the client id; "" is the Overview. */
  key: string;
  label: string;
  group: "" | "Marketing" | "Library" | "Record";
  /** Set while the section is not built yet: what it will show. */
  planned?: string;
};

export const CS_SECTIONS: CsSection[] = [
  { key: "", label: "Overview", group: "" },
  { key: "seo", label: "SEO", group: "Marketing", planned: "Search rankings, clicks and top pages from Google Search Console." },
  { key: "analytics", label: "Analytics", group: "Marketing", planned: "Website visitors, traffic sources and conversions from Google Analytics." },
  { key: "google-ads", label: "Google Ads", group: "Marketing", planned: "Spend, clicks and conversions by campaign, read through the manager account." },
  { key: "meta-ads", label: "Meta Ads", group: "Marketing", planned: "Spend, reach and leads by campaign and ad, read through Business Manager." },
  { key: "social", label: "Social", group: "Marketing", planned: "Facebook and Instagram page followers, reach and post performance." },
  { key: "website-health", label: "Website health", group: "Marketing", planned: "Site speed, uptime, and domain and security-certificate expiry." },
  { key: "files", label: "Files", group: "Library", planned: "The client's Google Drive folder: logos, contracts, reports and working files." },
  { key: "brand-kit", label: "Brand kit", group: "Library", planned: "The client's logo, colours and fonts, ready to copy." },
  { key: "vault", label: "Vault", group: "Library", planned: "The client's logins, stored encrypted and visible to the founder only." },
  { key: "key-info", label: "Key info", group: "Library" },
  { key: "reports", label: "Reports", group: "Record", planned: "A monthly report of what was done and what it achieved, as a PDF." },
  { key: "connections", label: "Connections", group: "Record" },
  { key: "activity", label: "Activity", group: "Record", planned: "A timeline of changes to this client, including every change made through Claude." },
];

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

/** `/app/cs/<clientId>/<section>` → its parts; both null on the All clients board. */
export function parseCsPath(pathname: string): { clientId: string | null; section: string } {
  const m = pathname.match(/^\/app\/cs\/([^/]+)(?:\/([^/]+))?/);
  return { clientId: m ? decodeURIComponent(m[1]) : null, section: m?.[2] ?? "" };
}

export function csPath(clientId: string, section = ""): string {
  return `${CS_BASE}/${encodeURIComponent(clientId)}${section ? `/${section}` : ""}`;
}
