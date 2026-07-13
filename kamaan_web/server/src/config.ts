import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as dotenv } from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const kamaanWebRoot = path.resolve(here, '..', '..');
const monorepoRootEnv = path.resolve(kamaanWebRoot, '..', '.env');
const kamaanWebEnv = path.resolve(kamaanWebRoot, '.env');
const serverEnv = path.resolve(here, '..', '.env');

/** Production (Render): secrets come only from the dashboard-injected process.env. */
if (process.env.NODE_ENV !== 'production') {
  if (fs.existsSync(monorepoRootEnv)) {
    dotenv({ path: monorepoRootEnv });
  } else if (fs.existsSync(kamaanWebEnv)) {
    dotenv({ path: kamaanWebEnv });
  } else if (fs.existsSync(serverEnv)) {
    dotenv({ path: serverEnv });
  } else {
    dotenv();
  }
}

function env(name: string, fallback = ''): string {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

const defaultMediaRoot = path.join(kamaanWebRoot, 'media');

export const config = {
  databaseUrl: env('DATABASE_URL'),
  sessionSecret: env('SESSION_SECRET', 'dev-only-change-me'),
  adminApiToken: env('ADMIN_API_TOKEN'),
  /** Same-origin in production (gateway proxies /api), so lock CORS to the public site unless overridden. */
  corsOrigin: env('CORS_ORIGIN', process.env.NODE_ENV === 'production' ? 'https://kamaansolutions.com' : '*'),
  supabaseUrl: env('SUPABASE_URL'),
  /** Prefer SUPABASE_SECRET_KEY (sb_secret_…). Legacy SUPABASE_SERVICE_ROLE_KEY still accepted. */
  supabaseSecretKey: env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY'),
  /** Public bucket for all admin CMS uploads (blog, works, team, trusted-founders, …). */
  supabaseStorageBucket: env('SUPABASE_STORAGE_BUCKET', 'kamaan-media'),
  port: Number.parseInt(env('KAMAAN_API_PORT', env('PORT', '3000')), 10) || 3000,
  /** Bind address: 0.0.0.0 = all IPv4 interfaces (phone / LAN). Use 127.0.0.1 for localhost-only. */
  listenHost: env('KAMAAN_API_HOST', '0.0.0.0'),
  trustProxy: env('TRUST_PROXY', '0') === '1',
  /** Local dev fallback when Supabase is unset; production admin uploads use Supabase Storage only. */
  mediaRoot: env('MEDIA_ROOT') ? path.resolve(env('MEDIA_ROOT')) : defaultMediaRoot,
  /** Inbound contact / partner form submissions (default inbox). */
  contactFormTo: env('CONTACT_FORM_TO', 'info@kamaansolutions.com'),
  /** CC on every form submission (comma-separated for multiple). */
  contactFormCc: env('CONTACT_FORM_CC', 'aubi@kamaansolutions.com')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  /** Resend.com API key — recommended for contact forms (no Gmail app password). */
  resendApiKey: env('RESEND_API_KEY'),
  /** Verified sender on your domain, e.g. Kamaan Website <noreply@kamaansolutions.com> */
  emailFrom: env('EMAIL_FROM', env('SMTP_FROM', 'Kamaan Website <noreply@kamaansolutions.com>')),
  /** Optional legacy SMTP (Gmail app password, etc.) — used only if RESEND_API_KEY is unset. */
  smtpHost: env('SMTP_HOST'),
  smtpPort: Number.parseInt(env('SMTP_PORT', '587'), 10) || 587,
  smtpSecure: env('SMTP_SECURE', '0') === '1',
  smtpUser: env('SMTP_USER'),
  smtpPass: env('SMTP_PASS'),
  smtpFrom: env('SMTP_FROM', 'Kamaan Website <noreply@kamaansolutions.com>'),
  /** Meta Conversions API — server-side event mirror for the browser Pixel (dedup via event_id). */
  metaPixelId: env('META_PIXEL_ID'),
  metaCapiAccessToken: env('META_CAPI_ACCESS_TOKEN'),
  /**
   * Ops API base URL for forwarding website leads into the CRM. Same Render
   * service in production (ops listens on 4001 there; 4000 in the dev stack).
   */
  opsInternalUrl: env(
    'OPS_INTERNAL_URL',
    process.env.NODE_ENV === 'production' ? 'http://127.0.0.1:4001' : 'http://127.0.0.1:4000',
  ),
  /** Shared secret for the ops /crm/intake endpoint. If unset, the loopback call still works in-service. */
  leadIntakeSecret: env('LEAD_INTAKE_SECRET'),
  /** Public "book a call" link used in the auto-reply to new leads. Mirrors the site-settings default. */
  bookingUrl: env('BOOKING_URL', 'https://calendar.app.google/iiEgTzZgiza6uzX38'),
};

export function assertDb(): void {
  if (!config.databaseUrl) {
    throw new Error(
      process.env.NODE_ENV === 'production'
        ? 'DATABASE_URL is required — set it in the Render dashboard (see kamaan_web/render.env.example)'
        : 'DATABASE_URL is required (see /.env.example or kamaan_web/server/.env.example)',
    );
  }
}

/** Fail fast on Render if required secrets are missing (never use dev fallbacks in production). */
export function assertProductionSecrets(): void {
  if (process.env.NODE_ENV !== 'production') return;

  assertDb();

  if (!config.sessionSecret || config.sessionSecret === 'dev-only-change-me') {
    throw new Error('SESSION_SECRET is required — set it in the Render dashboard (see kamaan_web/render.env.example)');
  }
  if (!config.adminApiToken?.trim()) {
    throw new Error('ADMIN_API_TOKEN is required — set it in the Render dashboard (see kamaan_web/render.env.example)');
  }
}
