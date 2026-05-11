/**
 * Runs migrations/*.sql in order. Each file uses `-- @end` on its own line between statements
 * (handles function bodies with semicolons).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as dotenv } from 'dotenv';
import pg from 'pg';

const root = path.dirname(fileURLToPath(import.meta.url));
const repoRootEnv = path.resolve(root, '..', '..', '.env');
const serverEnv = path.resolve(root, '..', '.env');

if (fs.existsSync(repoRootEnv)) {
  dotenv({ path: repoRootEnv });
} else if (fs.existsSync(serverEnv)) {
  dotenv({ path: serverEnv });
} else {
  dotenv();
}
const migrationsDir = path.join(root, '..', 'migrations');

function splitSql(content: string): string[] {
  const parts = content.split(/\r?\n--\s*@end\s*\r?\n/i);
  return parts.map((s) => s.replace(/^\uFEFF/, '').trim()).filter((s) => s.length > 0);
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  if (files.length === 0) {
    console.error('No migrations in', migrationsDir);
    process.exit(1);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    for (const file of files) {
      const full = path.join(migrationsDir, file);
      const sql = fs.readFileSync(full, 'utf8');
      const chunks = splitSql(sql);
      console.info(`Running ${file} (${chunks.length} statements)`);
      for (let i = 0; i < chunks.length; i++) {
        await client.query(chunks[i]);
      }
    }
    console.info('Migrations finished.');
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
