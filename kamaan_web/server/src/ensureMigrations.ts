import { runMigrations } from './runMigrations.js';

/**
 * Apply pending SQL migrations at process start (production / explicit opt-in).
 * Render only has DATABASE_URL at runtime, not during the build step.
 */
export async function runMigrationsOnStartup(): Promise<void> {
  if (process.env.SKIP_KAMAAN_MIGRATE === '1') return;

  const shouldRun =
    process.env.NODE_ENV === 'production' || process.env.RUN_KAMAAN_MIGRATE_ON_START === '1';
  if (!shouldRun) return;

  if (!process.env.DATABASE_URL?.trim()) {
    console.warn('[kamaan] DATABASE_URL is not set; skipping SQL migrations');
    return;
  }

  console.info('[kamaan] Running SQL migrations…');
  await runMigrations();
  console.info('[kamaan] SQL migrations up to date');
}
