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

async function ensureLedger(client: pg.Client): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS kamaan_schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function appliedFilenames(client: pg.Client): Promise<Set<string>> {
  const { rows } = await client.query<{ filename: string }>(
    'SELECT filename FROM kamaan_schema_migrations'
  );
  return new Set(rows.map((r) => r.filename));
}

/**
 * Existing production DBs were created before the migration ledger existed.
 * Re-running 001–008 can fail (e.g. case_studies column drift) and block 009+.
 * Mark historical files as applied once, then only run new migrations.
 */
async function bootstrapLedgerForExistingDb(client: pg.Client, files: string[]): Promise<void> {
  const applied = await appliedFilenames(client);
  if (applied.size > 0) return;

  const { rows } = await client.query<{ admin_users: string | null }>(
    `SELECT to_regclass('public.admin_users')::text AS admin_users`
  );
  if (!rows[0]?.admin_users) return;

  const firstNew = files.findIndex((f) => f >= '009_');
  const markCount = firstNew === -1 ? files.length : firstNew;
  for (let i = 0; i < markCount; i++) {
    await client.query(
      `INSERT INTO kamaan_schema_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING`,
      [files[i]]
    );
  }
  if (markCount > 0) {
    console.info(`[kamaan] migration ledger bootstrapped (${markCount} historical files)`);
  }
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
    await ensureLedger(client);
    await bootstrapLedgerForExistingDb(client, files);
    const applied = await appliedFilenames(client);

    for (const file of files) {
      if (applied.has(file)) {
        console.info(`[kamaan] migration ${file} (skip — already applied)`);
        continue;
      }
      const full = path.join(migrationsDir, file);
      const sql = fs.readFileSync(full, 'utf8');
      const chunks = splitSql(sql);
      console.info(`[kamaan] migration ${file} (${chunks.length} statements)`);
      for (const chunk of chunks) {
        await client.query(chunk);
      }
      await client.query(`INSERT INTO kamaan_schema_migrations (filename) VALUES ($1)`, [file]);
    }
  } finally {
    await client.end();
  }
}
