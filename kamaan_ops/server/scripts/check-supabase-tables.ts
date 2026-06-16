/**
 * One-off: list public tables vs expected billing + kamaan tables.
 * Usage: DATABASE_URL=... npx ts-node --transpile-only scripts/check-supabase-tables.ts
 */
import { Client } from "pg";

const BILLING_TABLES = [
  "Company",
  "Plan",
  "User",
  "Client",
  "ClientBillingPlan",
  "BillableItem",
  "Invoice",
  "InvoiceItem",
  "Payment",
  "Product",
  "BankAccount",
  "Contact",
  "ClientActivityLog",
  "Quote",
  "Team",
  "TeamMember",
  "GroupMessage",
  "DirectMessage",
  "WorkspaceNotification",
  "PairingCode",
  "TrackedDevice",
  "EmployeeActivity",
  "AgentScreenshot",
  "CrmContact",
  "EmsEmployeeProfile",
  "EmsShiftAssignment",
  "EmsCalendarReminder",
  "EmsJobRequisition",
  "EmsCandidate",
  "CompanyCustomRole",
  "CompanyCustomRolePermission",
  "HomeSpace",
  "HomeSpaceMember",
  "_prisma_migrations",
];

const KAMAAN_TABLES = [
  "admin_users",
  "admin_auth_config",
  "footer_theme_settings",
  "agency_hero",
  "team_intro_settings",
  "case_studies",
  "case_study_sections",
  "contact_submissions",
  "schema_migrations",
];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL required");
    process.exit(1);
  }
  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const { rows } = await client.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`
  );
  const existing = new Set(rows.map((r) => r.table_name));

  console.log("\n=== Prisma migrations (last 5) ===");
  if (existing.has("_prisma_migrations")) {
    const mig = await client.query(
      `SELECT migration_name, finished_at, rolled_back_at,
              LEFT(logs, 200) AS logs_preview
       FROM "_prisma_migrations"
       ORDER BY started_at DESC LIMIT 8`
    );
    console.table(mig.rows);
  }

  console.log("\n=== Missing billing tables ===");
  const missingBilling = BILLING_TABLES.filter((t) => !existing.has(t));
  console.log(missingBilling.length ? missingBilling.join("\n") : "(none)");

  console.log("\n=== Missing kamaan site tables ===");
  const missingKamaan = KAMAAN_TABLES.filter((t) => !existing.has(t));
  console.log(missingKamaan.length ? missingKamaan.join("\n") : "(none)");

  console.log("\n=== Extra tables in Supabase (not in checklist) ===");
  const expected = new Set([...BILLING_TABLES, ...KAMAAN_TABLES]);
  const extra = [...existing].filter((t) => !expected.has(t));
  console.log(extra.length ? extra.join("\n") : "(none)");

  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
