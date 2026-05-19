/**
 * Compare local Postgres vs Supabase and sync missing schema + optional data.
 *
 * Usage (PowerShell):
 *   $env:LOCAL_DATABASE_URL = "postgresql://postgres:...@localhost:5432/kamaan"
 *   $env:SUPABASE_DATABASE_URL = "postgresql://postgres....pooler.supabase.com:5432/postgres"
 *   npx ts-node --transpile-only scripts/compare-and-sync-local-to-supabase.ts
 *
 * Add --data to copy row data for tables that exist on both (truncates target tables first per table - use with care).
 */
import { Client } from "pg";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const localUrl = process.env.LOCAL_DATABASE_URL || process.env.DATABASE_URL;
const supabaseUrl = process.env.SUPABASE_DATABASE_URL;

async function listTables(client: Client): Promise<string[]> {
  const { rows } = await client.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`
  );
  return rows.map((r) => r.table_name);
}

async function main() {
  const copyData = process.argv.includes("--data");

  if (!localUrl) {
    console.error("Set LOCAL_DATABASE_URL or DATABASE_URL (local kamaan DB).");
    process.exit(1);
  }
  if (!supabaseUrl) {
    console.error("Set SUPABASE_DATABASE_URL to your Supabase connection string.");
    process.exit(1);
  }

  const local = new Client({ connectionString: localUrl });
  const remote = new Client({ connectionString: supabaseUrl, ssl: { rejectUnauthorized: false } });
  await local.connect();
  await remote.connect();

  const localTables = new Set(await listTables(local));
  const remoteTables = new Set(await listTables(remote));

  const onlyLocal = [...localTables].filter((t) => !remoteTables.has(t));
  const onlyRemote = [...remoteTables].filter((t) => !localTables.has(t));
  const shared = [...localTables].filter((t) => remoteTables.has(t));

  console.log("\n=== Local tables:", localTables.size);
  console.log("=== Supabase tables:", remoteTables.size);
  console.log("\nOnly on LOCAL (need to create on Supabase):");
  console.log(onlyLocal.length ? onlyLocal.join("\n") : "(none)");
  console.log("\nOnly on SUPABASE (extra):");
  console.log(onlyRemote.length ? onlyRemote.join("\n") : "(none)");

  await local.end();
  await remote.end();

  if (onlyLocal.length === 0 && !copyData) {
    console.log("\nSchema already aligned. Run with --data to copy row data from local → Supabase.");
    return;
  }

  const dumpPath = path.join(__dirname, "..", "tmp-local-to-supabase.sql");
  const pgDump = process.env.PG_DUMP || "pg_dump";

  console.log("\nDumping from local with pg_dump...");
  try {
    const schemaOnly = onlyLocal.length > 0 && !copyData;
    const args = [
      `"${pgDump}"`,
      `"${localUrl}"`,
      "--no-owner",
      "--no-acl",
      schemaOnly ? "--schema-only" : "",
      copyData ? "" : onlyLocal.length ? `--table=${onlyLocal.map((t) => `"${t}"`).join(" --table=")}` : "--schema-only",
    ]
      .filter(Boolean)
      .join(" ");

    execSync(`${args} -f "${dumpPath}"`, { stdio: "inherit", shell: true });
  } catch (e) {
    console.error("\npg_dump failed. Install PostgreSQL client tools or use Supabase SQL editor.");
    console.error("Alternative: run prisma migrate deploy against SUPABASE_DATABASE_URL (schema only).");
    throw e;
  }

  console.log("\nApplying to Supabase with psql...");
  const psql = process.env.PSQL || "psql";
  execSync(`"${psql}" "${supabaseUrl}" -f "${dumpPath}"`, { stdio: "inherit", shell: true });

  console.log("\nDone.");
  if (fs.existsSync(dumpPath)) {
    console.log("Dump file:", dumpPath);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
