import prisma from "./prisma";

/**
 * When Google returns invalid_grant the stored refresh token is dead, but the
 * dashboard used to keep showing Connected. These helpers write ERROR so the
 * screens and banners can tell the truth.
 */

export const GOOGLE_ADS_LOGIN_EXPIRED =
  "Google sign-in has expired or was revoked. Sign in again under Agency → Marketing → Google Ads.";

export const CS_GOOGLE_LOGIN_EXPIRED =
  "Google sign-in has expired or was revoked. Sign in again under Client services → Settings.";

export function isInvalidGrant(err: unknown): boolean {
  const anyErr = err as { response?: { data?: { error?: unknown } }; message?: string } | undefined;
  const code = anyErr?.response?.data?.error;
  if (code === "invalid_grant") return true;
  const message = String(anyErr?.message || err || "");
  return /invalid_grant/i.test(message) || /expired or was revoked/i.test(message);
}

export async function markGoogleAdsLoginDead(companyId: string, message = GOOGLE_ADS_LOGIN_EXPIRED): Promise<void> {
  await prisma.googleAdsConnection
    .updateMany({ where: { companyId }, data: { status: "ERROR", lastError: message } })
    .catch(() => undefined);
}

export async function markCsGoogleLoginDead(companyId: string): Promise<void> {
  await prisma.clientServicesSettings
    .updateMany({ where: { companyId }, data: { googleLastError: CS_GOOGLE_LOGIN_EXPIRED } })
    .catch(() => undefined);
}

export type GoogleLoginAlert = { source: "google-ads" | "client-services"; message: string };

export function isDeadLoginText(message: string | null | undefined): boolean {
  return /invalid_grant|expired or was revoked|sign[- ]?in again/i.test(message || "");
}

/** Alerts for the red banners on Ops home and the Client services board. */
export async function googleLoginAlerts(companyId: string): Promise<GoogleLoginAlert[]> {
  const [ads, cs] = await Promise.all([
    prisma.googleAdsConnection.findUnique({ where: { companyId }, select: { status: true, lastError: true } }),
    prisma.clientServicesSettings.findUnique({ where: { companyId }, select: { googleLastError: true } }),
  ]);
  const alerts: GoogleLoginAlert[] = [];
  if (ads?.status === "ERROR" && isDeadLoginText(ads.lastError)) {
    alerts.push({ source: "google-ads", message: ads.lastError || GOOGLE_ADS_LOGIN_EXPIRED });
  }
  if (cs?.googleLastError) {
    alerts.push({ source: "client-services", message: cs.googleLastError });
  }
  return alerts;
}
