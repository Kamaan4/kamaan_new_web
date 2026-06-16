import fs from 'fs';
import path from 'path';
import { config as loadEnv } from 'dotenv';

/** Repo root `.env` (shared with Kamaan) or legacy `billing_system/server/.env`. */
const repoRootEnv = path.resolve(__dirname, '..', '..', '..', '.env');
const legacyServerEnv = path.resolve(__dirname, '..', '.env');

/** Production (Render): secrets come only from the dashboard-injected process.env. */
if (process.env.NODE_ENV !== 'production') {
  if (fs.existsSync(repoRootEnv)) {
    loadEnv({ path: repoRootEnv });
  } else if (fs.existsSync(legacyServerEnv)) {
    loadEnv({ path: legacyServerEnv });
  } else {
    loadEnv();
  }
}
