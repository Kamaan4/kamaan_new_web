/**
 * Clears Prisma P3009 when migration `20260508120000_schema_from_pg_backup` failed on deploy.
 * That migration was a full pg_dump and must not run against an existing DB — it was removed from the repo.
 *
 * Run once against production (Render shell or local with DATABASE_URL):
 *   npm run prisma:resolve-failed-backup -- --yes
 *
 * PowerShell: $env:DATABASE_URL = "postgresql://..."
 */
const { execSync } = require("child_process");
const path = require("path");

const FAILED = "20260508120000_schema_from_pg_backup";
const argvYes = process.argv.includes("--yes") || process.argv.includes("-y");
const envYes = ["yes", "1", "true"].includes(String(process.env.CONFIRM_RESOLVE || "").toLowerCase());

if (!argvYes && !envYes) {
  console.error(
    "Refusing to run: this marks the failed migration as rolled back in _prisma_migrations.\n" +
      "  npm run prisma:resolve-failed-backup -- --yes\n" +
      "Requires DATABASE_URL (same as Render / Supabase)."
  );
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required.");
  process.exit(1);
}

const serverRoot = path.join(__dirname, "..");
execSync(`npx prisma migrate resolve --rolled-back "${FAILED}"`, {
  stdio: "inherit",
  cwd: serverRoot,
  env: process.env,
});
