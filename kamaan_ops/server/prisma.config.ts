import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRootEnv = path.resolve(here, '..', '..', '.env');
const serverEnv = path.join(here, '.env');

/** Production (Render): DATABASE_URL comes from the dashboard only. */
if (process.env.NODE_ENV !== 'production') {
  if (fs.existsSync(repoRootEnv)) {
    loadEnv({ path: repoRootEnv });
  } else if (fs.existsSync(serverEnv)) {
    loadEnv({ path: serverEnv });
  } else {
    loadEnv();
  }
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
