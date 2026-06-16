/**
 * One-time baseline: mark all migrations as applied WITHOUT running SQL.
 * Use when your Postgres (e.g. Supabase) already has the full schema but
 * `_prisma_migrations` is empty or out of sync — fixes P3018 / "type already exists".
 *
 * DANGER: Only run if the database truly matches what these migrations would create.
 * If the DB is empty or partial, use a fresh DB or `prisma migrate deploy` instead.
 *
 * Usage:
 *   macOS/Linux: CONFIRM_BASELINE=yes DATABASE_URL="..." node server/scripts/baseline-existing-db.js
 *   Or (any OS): DATABASE_URL="..." node server/scripts/baseline-existing-db.js --yes
 *
 * PowerShell (use $env:, not `set`):
 *   $env:DATABASE_URL = "postgresql://..."
 *   npm run prisma:baseline-existing -- --yes
 */
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const argvYes = process.argv.includes("--yes") || process.argv.includes("-y");
const envYes = ["yes", "1", "true"].includes(String(process.env.CONFIRM_BASELINE || "").toLowerCase());

if (!argvYes && !envYes) {
  console.error(
    "Refusing to run: pass --yes if the DB schema already matches all migrations.\n" +
      "  npm run prisma:baseline-existing -- --yes\n" +
      "PowerShell: set $env:DATABASE_URL first; `set` does not set env vars for Node.\n" +
      "See server/scripts/baseline-existing-db.js header."
  );
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required.");
  process.exit(1);
}

const migrationsDir = path.join(__dirname, "..", "prisma", "migrations");
const dirs = fs
  .readdirSync(migrationsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

console.log(`Marking ${dirs.length} migrations as applied (no SQL)...\n`);

for (const name of dirs) {
  const sql = path.join(migrationsDir, name, "migration.sql");
  if (!fs.existsSync(sql)) continue;
  console.log(`  resolve --applied ${name}`);
  execSync(`npx prisma migrate resolve --applied "${name}"`, {
    cwd: path.join(__dirname, ".."),
    stdio: "inherit",
    env: process.env,
  });
}

console.log("\nDone. Next deploy: `prisma migrate deploy` should report nothing pending (or only new migrations).");
