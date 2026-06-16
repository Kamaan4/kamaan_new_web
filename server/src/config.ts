import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as dotenv } from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRootEnv = path.resolve(here, '..', '..', '.env');
const serverEnv = path.resolve(here, '..', '.env');

if (fs.existsSync(repoRootEnv)) {
  dotenv({ path: repoRootEnv });
} else if (fs.existsSync(serverEnv)) {
  dotenv({ path: serverEnv });
} else {
  dotenv();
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
  supabaseServiceRoleKey: env('SUPABASE_SERVICE_ROLE_KEY'),
  port: Number.parseInt(env('KAMAAN_API_PORT', env('PORT', '3000')), 10) || 3000,
  /** Bind address: 0.0.0.0 = all IPv4 interfaces (phone / LAN). Use 127.0.0.1 for localhost-only. */
  listenHost: env('KAMAAN_API_HOST', '0.0.0.0'),
  trustProxy: env('TRUST_PROXY', '0') === '1',
  /** Absolute path to site `media/` (works, blog, team uploads). */
  mediaRoot: env('MEDIA_ROOT') ? path.resolve(env('MEDIA_ROOT')) : defaultMediaRoot,
};

export function assertDb(): void {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is required (see .env.example at repo root or server/.env.example)');
  }
}
