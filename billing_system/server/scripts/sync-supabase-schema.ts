/**
 * Repair failed Prisma migration + apply missing SQL for Supabase.
 * Usage: DATABASE_URL=... npx ts-node --transpile-only scripts/sync-supabase-schema.ts
 */
import { Client } from "pg";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const root = path.join(__dirname, "..");

async function tableExists(client: Client, name: string): Promise<boolean> {
  const r = await client.query(
    `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1`,
    [name]
  );
  return r.rowCount! > 0;
}

async function columnExists(client: Client, table: string, column: string): Promise<boolean> {
  const r = await client.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
    [table, column]
  );
  return r.rowCount! > 0;
}

async function runSqlFile(client: Client, file: string) {
  const sql = fs.readFileSync(file, "utf8");
  console.log(`Applying ${path.basename(file)}...`);
  await client.query(sql);
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL required");
    process.exit(1);
  }

  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();

  // Fix failed group_message_attachments migration
  const hasGroup = await tableExists(client, "GroupMessage");
  const hasAttachCol = hasGroup && (await columnExists(client, "GroupMessage", "attachmentPath"));

  if (!hasGroup) {
    console.log("Creating GroupMessage + related from migrations...");
    await runSqlFile(client, path.join(root, "prisma/migrations/20260409204500_group_messages/migration.sql"));
    await runSqlFile(client, path.join(root, "prisma/migrations/20260409212000_group_message_sender_snapshot/migration.sql"));
  }

  if (!hasAttachCol) {
    console.log("Adding GroupMessage attachment columns...");
    await runSqlFile(client, path.join(root, "prisma/migrations/20260520130000_group_message_attachments/migration.sql"));
  } else {
    console.log("GroupMessage attachment columns already present.");
  }

  // Mark failed migration resolved if columns exist now
  await client.query(
    `UPDATE "_prisma_migrations"
     SET finished_at = NOW(), logs = NULL, rolled_back_at = NULL
     WHERE migration_name = '20260520130000_group_message_attachments' AND finished_at IS NULL`
  );

  await client.end();

  console.log("\nRunning prisma migrate deploy...");
  execSync("npx prisma migrate deploy", {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });

  // Kamaan site tables (IF NOT EXISTS safe)
  const kamaanMigrate = path.join(__dirname, "..", "..", "..", "server");
  console.log("\nRunning Kamaan site SQL migrations...");
  execSync("npm run migrate", {
    cwd: kamaanMigrate,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });

  console.log("\nDone. Re-run check-supabase-tables.ts to verify.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
