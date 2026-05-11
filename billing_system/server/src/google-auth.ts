import { OAuth2Client } from "google-auth-library";

const oauthClient = new OAuth2Client();

export interface GoogleUserInfo {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

/**
 * Verifies a Google ID token (web or desktop). Set GOOGLE_CLIENT_IDS=comma-separated OAuth client IDs.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleUserInfo> {
  const raw = process.env.GOOGLE_CLIENT_IDS || process.env.GOOGLE_CLIENT_ID || "";
  const audiences = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!audiences.length) {
    throw new Error("GOOGLE_CLIENT_IDS or GOOGLE_CLIENT_ID is not configured");
  }

  const ticket = await oauthClient.verifyIdToken({
    idToken,
    audience: audiences,
  });
  const p = ticket.getPayload();
  if (!p?.sub || !p.email) {
    throw new Error("Invalid Google token payload");
  }
  if (p.email_verified === false) {
    throw new Error("Google email not verified");
  }

  const info: GoogleUserInfo = {
    sub: p.sub,
    email: p.email,
    emailVerified: Boolean(p.email_verified),
  };
  if (p.name) {
    info.name = p.name;
  }
  return info;
}
