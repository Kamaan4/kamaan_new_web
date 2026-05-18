/**
 * One-time: install billing tables into an existing non-empty Postgres DB (e.g. Kamaan `kamaan`)
 * when `prisma migrate deploy` fails with P3005.
 *
 * 1) Generates CREATE-only SQL from the current Prisma schema (empty → schema).
 * 2) Executes it via `prisma db execute`.
 * 3) Marks every migration in prisma/migrations as already applied (no SQL rerun).
 *
 * Backup the database first. Do not run twice unless you know the DB is clean of billing objects.
 *
 * Usage:
 *   npm run prisma:bootstrap-shared-db --prefix billing_system/server -- --yes
 */
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const serverRoot = path.join(__dirname, "..");
const outSql = path.join(serverRoot, "prisma", ".bootstrap-generated.sql");

const argvYes = process.argv.includes("--yes") || process.argv.includes("-y");
if (!argvYes) {
  console.error(
    "Refusing to run without --yes. Backup DATABASE_URL first.\n" +
      "  npm run prisma:bootstrap-shared-db --prefix billing_system/server -- --yes"
  );
  process.exit(1);
}

const repoRoot = path.join(serverRoot, "..", "..");
const rootEnv = path.join(repoRoot, ".env");
if (fs.existsSync(rootEnv)) {
  require("dotenv").config({ path: rootEnv });
}
const serverEnv = path.join(serverRoot, ".env");
if (fs.existsSync(serverEnv)) {
  require("dotenv").config({ path: serverEnv, override: false });
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required (repo root .env or billing_system/server/.env).");
  process.exit(1);
}

console.log("1/3 Generating SQL (empty → prisma/schema.prisma) …\n");
execSync(
  "npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script --output prisma/.bootstrap-generated.sql",
  { cwd: serverRoot, stdio: "inherit", env: process.env }
);

if (!fs.existsSync(outSql)) {
  console.error("Missing prisma/.bootstrap-generated.sql");
  process.exit(1);
}

console.log("\n2/3 Applying SQL to database …\n");
execSync("npx prisma db execute --file prisma/.bootstrap-generated.sql", {
  cwd: serverRoot,
  stdio: "inherit",
  env: process.env,
});

const migrationsDir = path.join(serverRoot, "prisma", "migrations");
const dirs = fs
  .readdirSync(migrationsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

console.log(`\n3/3 Marking ${dirs.length} migrations as applied …\n`);
for (const name of dirs) {
  const sqlPath = path.join(migrationsDir, name, "migration.sql");
  if (!fs.existsSync(sqlPath)) continue;
  console.log(`  migrate resolve --applied ${name}`);
  execSync(`npx prisma migrate resolve --applied "${name}"`, {
    cwd: serverRoot,
    stdio: "inherit",
    env: process.env,
  });
}

console.log(
  "\nDone. Verify with `npm run prisma:deploy --prefix billing_system/server`, then restart your APIs."
);
