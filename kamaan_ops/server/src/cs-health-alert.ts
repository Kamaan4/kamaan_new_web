import prisma from "./prisma";
import { isOpsEmailConfigured, sendOpsEmail } from "./mail";
import {
  CS_GOOGLE_LOGIN_EXPIRED,
  GOOGLE_ADS_LOGIN_EXPIRED,
  isDeadLoginText,
} from "./google-login-status";

export const CONNECTION_HEALTH_TYPE = "CONNECTION_HEALTH";

const SERVICE_NAMES: Record<string, string> = {
  GSC: "Search Console",
  GA4: "Analytics",
  GOOGLE_ADS: "Google Ads",
  META_ADS: "Meta Ads",
  META_PAGE: "Facebook page",
  INSTAGRAM: "Instagram",
};

const DEFAULT_AUBI_EMAIL = "aubi@kamaansolutions.com";

export type HealthIssue = {
  companyId: string;
  clientName: string;
  clientId?: string;
  service: string;
  fix: string;
};

function alertEmail(): string {
  return (process.env.CS_HEALTH_ALERT_EMAIL || process.env.AUBI_EMAIL || DEFAULT_AUBI_EMAIL).trim().toLowerCase();
}

export function fixForService(service: string, lastError?: string | null): string {
  const err = (lastError || "").trim();
  if (isDeadLoginText(err)) {
    if (service === "GOOGLE_ADS") return GOOGLE_ADS_LOGIN_EXPIRED;
    if (service === "GSC" || service === "GA4" || service === "client-services") return CS_GOOGLE_LOGIN_EXPIRED;
    return err;
  }
  if (/permission|forbidden|access denied|does not have/i.test(err)) {
    if (service === "GSC") return "Give the Client services Google access to this Search Console property, then Refresh.";
    if (service === "GA4") return "Give the Client services Google Viewer access on this Analytics property, then Refresh.";
    return "Give the signed-in account access to this property, then Refresh.";
  }
  if (service === "GOOGLE_ADS") {
    return "Check the Ads account ID and that the manager account can see it, then Refresh.";
  }
  if (service === "META_ADS" || service === "META_PAGE" || service === "INSTAGRAM") {
    return "Check the Meta token under Client services → Settings and the account ID, then Refresh.";
  }
  if (err) return `${err} Then Refresh.`;
  return "Open Connections, confirm the account ID, then Refresh.";
}

export function formatIssueLine(issue: HealthIssue): string {
  return `${issue.clientName} — ${issue.service} — ${issue.fix}`;
}

export function buildHealthAlertCopy(issues: HealthIssue[]): { title: string; body: string; subject: string; text: string; html: string } {
  const lines = issues.map(formatIssueLine);
  const n = issues.length;
  const title = n === 1 ? "Connection health: 1 issue needs a fix" : `Connection health: ${n} issues need a fix`;
  const body = lines.join("\n");
  const subject = n === 1 ? "Kamaan: 1 connection needs a fix" : `Kamaan: ${n} connections need a fix`;
  const text = [
    n === 1 ? "One connection failed the nightly refresh." : `${n} connections failed the nightly refresh.`,
    "",
    ...lines,
    "",
    "Open Client services in Ops to fix them.",
  ].join("\n");
  const htmlLines = lines
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join("");
  const html = `<p>${n === 1 ? "One connection failed the nightly refresh." : `${n} connections failed the nightly refresh.`}</p><ul>${htmlLines}</ul><p>Open Client services in Ops to fix them.</p>`;
  return { title, body, subject, text, html };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function collectConnectionHealthIssues(): Promise<HealthIssue[]> {
  const issues: HealthIssue[] = [];

  const broken = await prisma.serviceClientConnection.findMany({
    where: { status: "ERROR", serviceClient: { status: "ACTIVE" } },
    select: {
      service: true,
      lastError: true,
      serviceClient: { select: { id: true, name: true, companyId: true } },
    },
  });
  for (const row of broken) {
    issues.push({
      companyId: row.serviceClient.companyId,
      clientName: row.serviceClient.name,
      clientId: row.serviceClient.id,
      service: SERVICE_NAMES[row.service] ?? row.service,
      fix: fixForService(row.service, row.lastError),
    });
  }

  const adsRows = await prisma.googleAdsConnection.findMany({
    where: { status: "ERROR" },
    select: { companyId: true, lastError: true },
  });
  for (const ads of adsRows) {
    issues.push({
      companyId: ads.companyId,
      clientName: "Agency",
      service: "Google Ads",
      fix: isDeadLoginText(ads.lastError) ? GOOGLE_ADS_LOGIN_EXPIRED : fixForService("GOOGLE_ADS", ads.lastError),
    });
  }

  const csRows = await prisma.clientServicesSettings.findMany({
    where: { NOT: { googleLastError: null } },
    select: { companyId: true, googleLastError: true },
  });
  for (const cs of csRows) {
    const message = (cs.googleLastError || "").trim();
    if (!message) continue;
    issues.push({
      companyId: cs.companyId,
      clientName: "Agency",
      service: "Client services Google",
      fix: isDeadLoginText(message) ? CS_GOOGLE_LOGIN_EXPIRED : message,
    });
  }

  return issues;
}

async function findAlertRecipient(companyId: string): Promise<{ userId: string; email: string } | null> {
  const preferred = alertEmail();
  const users = await prisma.user.findMany({
    where: { companyId },
    select: { id: true, email: true, name: true, role: true },
  });
  if (users.length === 0) return null;

  const byEmail = users.find((u) => u.email.toLowerCase() === preferred);
  if (byEmail) return { userId: byEmail.id, email: byEmail.email };

  const byName = users.find((u) => /aubi/i.test(u.email) || /aubi/i.test(u.name || ""));
  if (byName) return { userId: byName.id, email: byName.email };

  const owner = users.find((u) => u.role === "OWNER") ?? users.find((u) => u.role === "ADMIN") ?? users[0];
  if (!owner) return null;
  return { userId: owner.id, email: preferred || owner.email };
}

function taskRefFor(issues: HealthIssue[]): string {
  if (issues.some((i) => i.service === "Client services Google")) return "cs:settings";
  const withClient = issues.find((i) => i.clientId);
  return withClient?.clientId ? `cs:${withClient.clientId}` : "cs:";
}

async function sendCompanyAlert(companyId: string, issues: HealthIssue[]): Promise<boolean> {
  const recipient = await findAlertRecipient(companyId);
  if (!recipient) {
    console.warn("[client-services] health alert skipped: no Ops user for company", companyId);
    return false;
  }

  const copy = buildHealthAlertCopy(issues);
  await prisma.workspaceNotification.create({
    data: {
      companyId,
      userId: recipient.userId,
      actorUserId: null,
      type: CONNECTION_HEALTH_TYPE,
      title: copy.title,
      body: copy.body.slice(0, 4000),
      taskLocalRef: taskRefFor(issues),
    },
  });

  const emailTo = alertEmail() || recipient.email;
  if (isOpsEmailConfigured() && emailTo) {
    await sendOpsEmail({
      to: emailTo,
      subject: copy.subject,
      html: copy.html,
      text: copy.text,
    });
  } else {
    console.warn("[client-services] health alert inbox sent; email skipped (RESEND_API_KEY not set)");
  }
  return true;
}

/**
 * After the nightly sync: one Ops inbox item + one email per company that has
 * a broken connection or a dead Google login. Silence when everything is green.
 */
export async function sendDailyConnectionHealthAlerts(): Promise<{ companies: number; issues: number }> {
  const issues = await collectConnectionHealthIssues();
  if (issues.length === 0) return { companies: 0, issues: 0 };

  const byCompany = new Map<string, HealthIssue[]>();
  for (const issue of issues) {
    const list = byCompany.get(issue.companyId) ?? [];
    list.push(issue);
    byCompany.set(issue.companyId, list);
  }

  let companies = 0;
  for (const [companyId, list] of byCompany) {
    try {
      if (await sendCompanyAlert(companyId, list)) companies += 1;
    } catch (err) {
      console.error("[client-services] health alert failed for", companyId, err);
    }
  }
  return { companies, issues: issues.length };
}
