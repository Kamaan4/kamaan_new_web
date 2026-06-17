/**
 * Runs migrations/*.sql in order. Each file uses `-- @end` on its own line between statements.
 *
 * Runs automatically on production server start (see ensureMigrations.ts).
 * Run manually for local/dev DB:
 *   npm run migrate --prefix kamaan_web/server
 * Or paste sql/*.sql into Supabase → SQL Editor.
 *
 * Seeds must use ON CONFLICT DO NOTHING (never DO UPDATE on CMS rows).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { config } from './config.js';

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

function splitSql(content: string): string[] {
  const parts = content.split(/\r?\n--\s*@end\s*\r?\n/i);
  return parts.map((s) => s.replace(/^\uFEFF/, '').trim()).filter((s) => s.length > 0);
}

export async function runMigrations(): Promise<void> {
  const url = config.databaseUrl;
  if (!url) {
    throw new Error('DATABASE_URL is required for migrations');
  }
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  if (files.length === 0) {
    throw new Error(`No migrations in ${migrationsDir}`);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    for (const file of files) {
      const full = path.join(migrationsDir, file);
      const sql = fs.readFileSync(full, 'utf8');
      const chunks = splitSql(sql);
      console.info(`[kamaan] migration ${file} (${chunks.length} statements)`);
      for (const chunk of chunks) {
        await client.query(chunk);
      }
    }
  } finally {
    await client.end();
  }
}
