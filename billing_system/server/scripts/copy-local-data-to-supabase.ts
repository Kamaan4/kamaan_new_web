/**
 * Copy all public table data from local Postgres → Supabase (keeps local as dev DB).
 *
 * PowerShell:
 *   $env:LOCAL_DATABASE_URL = "postgresql://postgres:...@localhost:5432/kamaan"
 *   $env:SUPABASE_DATABASE_URL = "postgresql://postgres....supabase.com:5432/postgres"
 *   npx ts-node --transpile-only scripts/copy-local-data-to-supabase.ts
 *
 * Options:
 *   --dry-run   List tables and row counts only
 *   --skip=session,_prisma_migrations
 */
import { Client } from "pg";

const localUrl = process.env.LOCAL_DATABASE_URL || process.env.DATABASE_URL;
const supabaseUrl = process.env.SUPABASE_DATABASE_URL;

const DEFAULT_SKIP = new Set(["_prisma_migrations"]);

function parseSkip(): Set<string> {
  const skip = new Set(DEFAULT_SKIP);
  const arg = process.argv.find((a) => a.startsWith("--skip="));
  if (arg) {
    for (const t of arg.slice("--skip=".length).split(",")) {
      if (t.trim()) skip.add(t.trim());
    }
  }
  return skip;
}

async function listTables(client: Client): Promise<string[]> {
  const { rows } = await client.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`
  );
  return rows.map((r) => r.table_name);
}

async function rowCount(client: Client, table: string): Promise<number> {
  const q = await client.query<{ c: string }>(`SELECT COUNT(*)::text AS c FROM "${table}"`);
  return parseInt(q.rows[0]?.c ?? "0", 10);
}

async function foreignKeyEdges(
  client: Client,
  tables: Set<string>
): Promise<Array<{ child: string; parent: string }>> {
  const { rows } = await client.query<{ child: string; parent: string }>(
    `SELECT c.relname AS child, p.relname AS parent
     FROM pg_constraint con
     JOIN pg_class c ON c.oid = con.conrelid
     JOIN pg_class p ON p.oid = con.confrelid
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE con.contype = 'f' AND n.nspname = 'public'`
  );
  return rows.filter((e) => tables.has(e.child) && tables.has(e.parent));
}

/** Tie-break: core identity tables before dependents when both are ready. */
const INSERT_PRIORITY: Record<string, number> = {
  Plan: 0,
  Company: 10,
  User: 20,
  Client: 30,
  Contact: 40,
  Product: 50,
};

function readySort(tables: string[]): string[] {
  return tables.sort((a, b) => {
    const pa = INSERT_PRIORITY[a] ?? 1000;
    const pb = INSERT_PRIORITY[b] ?? 1000;
    if (pa !== pb) return pa - pb;
    return a.localeCompare(b);
  });
}

/** Parents before children (safe for INSERT). */
function insertOrder(tables: string[], edges: Array<{ child: string; parent: string }>): string[] {
  const set = new Set(tables);
  const parentsOf = new Map<string, Set<string>>();
  for (const t of tables) parentsOf.set(t, new Set());
  for (const { child, parent } of edges) {
    if (child === parent) continue;
    if (set.has(child) && set.has(parent)) parentsOf.get(child)!.add(parent);
  }

  const order: string[] = [];
  const remaining = new Set(tables);
  while (remaining.size > 0) {
    const ready = [...remaining].filter((t) => {
      for (const p of parentsOf.get(t)!) {
        if (remaining.has(p)) return false;
      }
      return true;
    });
    if (ready.length === 0) {
      order.push(...[...remaining].sort());
      break;
    }
    for (const t of readySort(ready)) {
      order.push(t);
      remaining.delete(t);
    }
  }
  return order;
}

/** Align known Supabase drift with local Prisma schema before data copy. */
async function alignSupabaseSchema(remote: Client) {
  await remote.query(`ALTER TABLE "ClientActivityLog" ADD COLUMN IF NOT EXISTS "metadata" JSONB`);
  await remote.query(`ALTER TABLE "ClientActivityLog" ALTER COLUMN "clientId" DROP NOT NULL`);
  await remote.query(`ALTER TABLE "ClientActivityLog" ALTER COLUMN "toStatus" DROP NOT NULL`);
}

async function ensureSessionTable(remote: Client, local: Client) {
  const exists = await remote.query(
    `SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='session'`
  );
  if ((exists.rowCount ?? 0) > 0) return;

  const cols = await local.query<{
    column_name: string;
    data_type: string;
    is_nullable: string;
    column_default: string | null;
  }>(
    `SELECT column_name, data_type, is_nullable, column_default
     FROM information_schema.columns
     WHERE table_schema='public' AND table_name='session'
     ORDER BY ordinal_position`
  );
  if (!cols.rows.length) return;

  const parts = cols.rows.map((c) => {
    let def = `"${c.column_name}" ${c.data_type}`;
    if (c.is_nullable === "NO") def += " NOT NULL";
    if (c.column_default) def += ` DEFAULT ${c.column_default}`;
    return def;
  });

  console.log("Creating missing table: session");
  await remote.query(`CREATE TABLE IF NOT EXISTS "session" (${parts.join(", ")})`);
}

async function clearRemoteTables(remote: Client, deleteOrder: string[]) {
  console.log("\nClearing Supabase tables (FK-safe order)...");
  await remote.query("BEGIN");
  try {
    for (const table of deleteOrder) {
      await remote.query(`DELETE FROM "${table}"`);
    }
    await remote.query("COMMIT");
  } catch (e) {
    await remote.query("ROLLBACK");
    throw e;
  }
}

async function tableColumns(client: Client, table: string): Promise<string[]> {
  const { rows } = await client.query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema='public' AND table_name=$1
     ORDER BY ordinal_position`,
    [table]
  );
  return rows.map((r) => r.column_name);
}

async function jsonColumnSet(client: Client, table: string): Promise<Set<string>> {
  const { rows } = await client.query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema='public' AND table_name=$1
       AND data_type IN ('json', 'jsonb')`,
    [table]
  );
  return new Set(rows.map((r) => r.column_name));
}

async function copyTable(local: Client, remote: Client, table: string) {
  const count = await rowCount(local, table);
  if (count === 0) {
    console.log(`  ${table}: 0 rows (skip)`);
    return;
  }

  const localCols = await tableColumns(local, table);
  const remoteCols = new Set(await tableColumns(remote, table));
  const columns = localCols.filter((c) => remoteCols.has(c));
  const skipped = localCols.filter((c) => !remoteCols.has(c));
  if (skipped.length) {
    console.log(`  ${table}: omit columns not on Supabase: ${skipped.join(", ")}`);
  }
  const jsonCols = await jsonColumnSet(local, table);
  const colList = columns.map((c) => `"${c}"`).join(", ");

  const batchSize = 200;
  let offset = 0;
  let copied = 0;

  while (offset < count) {
    const { rows } = await local.query(
      `SELECT ${colList} FROM "${table}" ORDER BY 1 LIMIT $1 OFFSET $2`,
      [batchSize, offset]
    );
    if (!rows.length) break;

    for (const row of rows) {
      const values = columns.map((_, i) => `$${i + 1}`);
        const raw = columns.map((c) => (row as Record<string, unknown>)[c]);
        const params = raw.map((v, i) => {
          const col = columns[i]!;
          if (v != null && jsonCols.has(col) && typeof v === "object") return JSON.stringify(v);
          return v;
        });
        await remote.query(`INSERT INTO "${table}" (${colList}) VALUES (${values.join(", ")})`, params);
      copied++;
    }
    offset += batchSize;
  }

  console.log(`  ${table}: ${copied} rows`);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const skip = parseSkip();

  if (!localUrl || !supabaseUrl) {
    console.error("Set LOCAL_DATABASE_URL and SUPABASE_DATABASE_URL.");
    process.exit(1);
  }

  const local = new Client({ connectionString: localUrl });
  const remote = new Client({ connectionString: supabaseUrl, ssl: { rejectUnauthorized: false } });
  await local.connect();
  await remote.connect();

  await ensureSessionTable(remote, local);
  if (!dryRun) await alignSupabaseSchema(remote);

  const localTables = await listTables(local);
  const remoteSet = new Set(await listTables(remote));
  const tables = localTables.filter((t) => !skip.has(t) && remoteSet.has(t));
  const missingOnRemote = localTables.filter((t) => !skip.has(t) && !remoteSet.has(t));

  if (missingOnRemote.length) {
    console.warn("\nTables on local but NOT on Supabase (run schema sync first):");
    console.warn(missingOnRemote.join(", "));
  }

  const tableSet = new Set(tables);
  const edges = await foreignKeyEdges(local, tableSet);
  const insert = insertOrder(tables, edges);
  const deleteOrder = [...insert].reverse();

  if (dryRun) {
    console.log("\n=== Dry run (row counts) ===");
    for (const table of insert) {
      const lc = await rowCount(local, table);
      const rc = await rowCount(remote, table);
      console.log(`  ${table}: local=${lc} supabase=${rc}`);
    }
    await local.end();
    await remote.end();
    return;
  }

  console.log("\n=== Copying data local → Supabase ===");
  await clearRemoteTables(remote, deleteOrder);

  for (const table of insert) {
    try {
      await copyTable(local, remote, table);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`  ${table}: FAILED — ${msg}`);
    }
  }

  await local.end();
  await remote.end();
  console.log("\nFinished. Keep DATABASE_URL on localhost for daily dev.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
