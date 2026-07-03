import crypto from 'node:crypto';
import type { Request } from 'express';
import { config } from './config.js';

/**
 * Meta Conversions API — server-side mirror of the browser Pixel.
 * Every event carries the same `event_id` the browser used, so Meta
 * deduplicates the pixel copy and the server copy into a single event.
 * Docs: https://developers.facebook.com/docs/marketing-api/conversions-api
 */

export function isMetaCapiConfigured(): boolean {
  return Boolean(config.metaPixelId && config.metaCapiAccessToken);
}

/** Meta requires PII fields lowercased + trimmed before hashing. */
function sha256(value: string): string {
  return crypto.createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

/** Reads Meta's own cookies (_fbc, _fbp) set by the browser Pixel — improves match rate, no PII. */
export function readMetaCookies(req: Request): { fbc?: string; fbp?: string } {
  const header = req.headers.cookie ?? '';
  const jar = Object.fromEntries(
    header
      .split(';')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => {
        const i = p.indexOf('=');
        return [p.slice(0, i), decodeURIComponent(p.slice(i + 1))];
      })
  );
  return { fbc: jar._fbc, fbp: jar._fbp };
}

/** Best-effort client IP behind Render's proxy (trust proxy is already configured app-wide). */
export function clientIp(req: Request): string | undefined {
  return req.ip;
}

export type MetaUserData = {
  email?: string;
  firstName?: string;
  /** Ties this event to our own record (e.g. a site_leads row) — hashed, not sent as plain text. */
  externalId?: string;
  fbc?: string;
  fbp?: string;
  clientIp?: string;
  userAgent?: string;
};

export async function sendMetaEvent(opts: {
  eventName: string;
  eventId: string;
  eventSourceUrl: string;
  user: MetaUserData;
}): Promise<void> {
  if (!isMetaCapiConfigured()) return;

  const userData: Record<string, unknown> = {};
  if (opts.user.email) userData.em = [sha256(opts.user.email)];
  if (opts.user.firstName) userData.fn = [sha256(opts.user.firstName)];
  if (opts.user.externalId) userData.external_id = [sha256(opts.user.externalId)];
  if (opts.user.fbc) userData.fbc = opts.user.fbc;
  if (opts.user.fbp) userData.fbp = opts.user.fbp;
  if (opts.user.clientIp) userData.client_ip_address = opts.user.clientIp;
  if (opts.user.userAgent) userData.client_user_agent = opts.user.userAgent;

  const payload = {
    data: [
      {
        event_name: opts.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: opts.eventId,
        event_source_url: opts.eventSourceUrl,
        action_source: 'website',
        user_data: userData,
      },
    ],
  };

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${config.metaPixelId}/events?access_token=${encodeURIComponent(
        config.metaCapiAccessToken
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      console.error('[meta-capi]', opts.eventName, res.status, await res.text());
    }
  } catch (e) {
    // Tracking must never break the request it's attached to.
    console.error('[meta-capi] request failed', opts.eventName, e);
  }
}
