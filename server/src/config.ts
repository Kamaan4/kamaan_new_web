import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as dotenv } from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRootEnv = path.resolve(here, '..', '..', '.env');
const serverEnv = path.resolve(here, '..', '.env');

/** Production (Render): secrets come only from the dashboard-injected process.env. */
if (process.env.NODE_ENV !== 'production') {
  if (fs.existsSync(repoRootEnv)) {
    dotenv({ path: repoRootEnv });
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

const defaultMediaRoot = path.resolve(here, '..', '..', 'media');

export const config = {
  databaseUrl: env('DATABASE_URL'),
  sessionSecret: env('SESSION_SECRET', 'dev-only-change-me'),
  adminApiToken: env('ADMIN_API_TOKEN'),
  corsOrigin: env('CORS_ORIGIN', '*'),
  supabaseUrl: env('SUPABASE_URL'),
  /** Prefer SUPABASE_SECRET_KEY (sb_secret_…). Legacy SUPABASE_SERVICE_ROLE_KEY still accepted. */
  supabaseSecretKey: env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY'),
  port: Number.parseInt(env('KAMAAN_API_PORT', env('PORT', '3000')), 10) || 3000,
  /** Bind address: 0.0.0.0 = all IPv4 interfaces (phone / LAN). Use 127.0.0.1 for localhost-only. */
  listenHost: env('KAMAAN_API_HOST', '0.0.0.0'),
  trustProxy: env('TRUST_PROXY', '0') === '1',
  /** Absolute path to site `media/` (works, blog, team uploads). */
  mediaRoot: env('MEDIA_ROOT') ? path.resolve(env('MEDIA_ROOT')) : defaultMediaRoot,
};

export function assertDb(): void {
  if (!config.databaseUrl) {
    throw new Error(
      process.env.NODE_ENV === 'production'
        ? 'DATABASE_URL is required — set it in the Render dashboard (see render.env.example)'
        : 'DATABASE_URL is required (see .env.example at repo root or server/.env.example)',
    );
  }
}

/** Fail fast on Render if required secrets are missing (never use dev fallbacks in production). */
export function assertProductionSecrets(): void {
  if (process.env.NODE_ENV !== 'production') return;

  assertDb();

  if (!config.sessionSecret || config.sessionSecret === 'dev-only-change-me') {
    throw new Error('SESSION_SECRET is required — set it in the Render dashboard (see render.env.example)');
  }
  if (!config.adminApiToken?.trim()) {
    throw new Error('ADMIN_API_TOKEN is required — set it in the Render dashboard (see render.env.example)');
  }
}
