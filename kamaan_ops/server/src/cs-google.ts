import { OAuth2Client } from "google-auth-library";
import prisma from "./prisma";
import { decryptSecret, encryptSecret, type OAuthClientConfig } from "./google-ads-api";
import { CS_GOOGLE_LOGIN_EXPIRED, isInvalidGrant, markCsGoogleLoginDead } from "./google-login-status";

/**
 * Client services — the company's Google sign-in for Drive, Search Console and
 * Analytics. It reuses the OAuth client already saved for Google Ads
 * (GoogleAdsConnection) but keeps its own refresh token, because it asks Google
 * for different permissions.
 */

export const CS_GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/webmasters.readonly",
  "https://www.googleapis.com/auth/analytics.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

export const DRIVE_ROOT_FOLDER_NAME = "Kamaan Clients";

/** `kind` in the signed sign-in state, so the shared Google callback knows this sign-in is ours. */
export const CS_GOOGLE_STATE_KIND = "cs-google-oauth";

export async function getSettings(companyId: string) {
  return prisma.clientServicesSettings.upsert({
    where: { companyId },
    update: {},
    create: { companyId },
  });
}

/** The OAuth client saved under Agency → Marketing → Google Ads, if any. */
export async function oauthClientConfig(companyId: string): Promise<OAuthClientConfig | null> {
  const conn = await prisma.googleAdsConnection.findUnique({ where: { companyId } });
  if (!conn) return null;
  try {
    return { clientId: conn.oauthClientId, clientSecret: decryptSecret(conn.oauthClientSecretEnc) };
  } catch {
    return null;
  }
}

export function csGoogleAuthUrl(cfg: OAuthClientConfig, redirectUri: string, state: string): string {
  const client = new OAuth2Client({ ...cfg, redirectUri });
  return client.generateAuthUrl({
    access_type: "offline",
    // Force the consent screen so Google always returns a refresh token.
    prompt: "consent",
    scope: CS_GOOGLE_SCOPES,
    state,
  });
}

/** Finish the sign-in: store the refresh token and the account's email. Returns a result keyword. */
export async function completeCsGoogleSignIn(companyId: string, redirectUri: string, code: string): Promise<string> {
  const cfg = await oauthClientConfig(companyId);
  if (!cfg) return "failed";
  const client = new OAuth2Client({ ...cfg, redirectUri });
  const { tokens } = await client.getToken(code);
  if (!tokens.refresh_token) return "failed";
  client.setCredentials(tokens);
  let email: string | null = null;
  try {
    const me = await client.request<{ email?: string }>({ url: "https://www.googleapis.com/oauth2/v2/userinfo" });
    email = me.data.email ?? null;
  } catch {
    // The email is only shown as a label; the sign-in itself still succeeded.
  }
  await getSettings(companyId);
  await prisma.clientServicesSettings.update({
    where: { companyId },
    data: {
      googleRefreshTokenEnc: encryptSecret(tokens.refresh_token),
      googleEmail: email,
      googleLastError: null,
      // A different Google account means a different Drive.
      driveRootFolderId: null,
    },
  });
  return "connected";
}

/** An authorised Google client for this company, or a plain-language error if not signed in. */
export async function googleClient(companyId: string): Promise<OAuth2Client> {
  const [cfg, settings] = await Promise.all([oauthClientConfig(companyId), getSettings(companyId)]);
  if (!cfg) throw new Error("Google is not set up yet. Save the Google details under Agency → Marketing → Google Ads first.");
  if (!settings.googleRefreshTokenEnc) {
    throw new Error("Google is not connected. Sign in with Google under Client services → Settings.");
  }
  const client = new OAuth2Client(cfg);
  client.setCredentials({ refresh_token: decryptSecret(settings.googleRefreshTokenEnc) });
  const rawRequest = client.request.bind(client) as (opts: unknown) => Promise<unknown>;
  client.request = (async (opts: unknown) => {
    try {
      return await rawRequest(opts);
    } catch (err) {
      if (isInvalidGrant(err)) await markCsGoogleLoginDead(companyId);
      throw err;
    }
  }) as unknown as typeof client.request;
  return client;
}

/** Turn a Google API failure into a sentence a person can act on. */
export function googleErrorMessage(err: any): string {
  if (isInvalidGrant(err)) return CS_GOOGLE_LOGIN_EXPIRED;
  const data = err?.response?.data;
  const apiError = data?.error;
  const message = (typeof apiError === "object" && apiError?.message) || err?.message || "Google request failed.";
  if (/has not been used in project|is disabled/i.test(message)) {
    return `This Google API is switched off in your Google Cloud project. Enable it there, wait a minute, then refresh. (${message})`;
  }
  if (err?.response?.status === 403 && /insufficient|scope/i.test(message)) {
    return "Google did not grant this permission. Sign in with Google again and tick every box on Google's screen.";
  }
  return message;
}
