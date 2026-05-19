/**
 * Re-apply Prisma migration SQL when tables are missing but migration row exists.
 */
import { Client } from "pg";
import fs from "fs";
import path from "path";

const MIGRATION_TABLES: Record<string, string[]> = {
  "20260402140000_client_activity_log": ["ClientActivityLog"],
  "20260402152144_client_detail_quotes_activity": ["Quote"],
  "20260430130733_employee_tracking_agent_pairing": ["PairingCode", "TrackedDevice", "EmployeeActivity"],
  "20260430151827_crm_contacts": ["CrmContact"],
  "20260430161714_ems_core": ["EmsEmployeeProfile", "EmsShiftAssignment", "EmsJobRequisition", "EmsCandidate"],
  "20260430180000_google_oauth_agent_user_screenshots": ["AgentScreenshot"],
  "20260505200000_ems_calendar_reminders": ["EmsCalendarReminder"],
};

async function tableExists(client: Client, name: string): Promise<boolean> {
  const r = await client.query(
    `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1`,
    [name]
  );
  return (r.rowCount ?? 0) > 0;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) process.exit(1);
  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const migrationsDir = path.join(__dirname, "..", "prisma", "migrations");

  for (const [folder, tables] of Object.entries(MIGRATION_TABLES)) {
    const missing = [];
    for (const t of tables) {
      if (!(await tableExists(client, t))) missing.push(t);
    }
    if (!missing.length) continue;

    const sqlPath = path.join(migrationsDir, folder, "migration.sql");
    if (!fs.existsSync(sqlPath)) {
      console.warn("No migration file:", folder);
      continue;
    }

    console.log(`Applying ${folder} (missing: ${missing.join(", ")})...`);
    const sql = fs.readFileSync(sqlPath, "utf8");
    try {
      await client.query(sql);
      console.log(`  OK`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/already exists|duplicate/i.test(msg)) {
        console.log(`  Skipped (already exists): ${msg.slice(0, 120)}`);
      } else {
        console.error(`  FAILED:`, msg);
      }
    }
  }

  await client.end();
  console.log("Finished.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
