import { execSync } from "child_process";
import path from "path";

/**
 * Apply pending Prisma migrations at process start (production / explicit opt-in).
 * Render often only has DATABASE_URL at runtime, not during the build step.
 */
export function runMigrationsOnStartup(): void {
  if (process.env.SKIP_PRISMA_MIGRATE === "1") return;

  const shouldRun =
    process.env.NODE_ENV === "production" || process.env.RUN_PRISMA_MIGRATE_ON_START === "1";
  if (!shouldRun) return;

  if (!process.env.DATABASE_URL?.trim()) {
    console.warn("[billing] DATABASE_URL is not set; skipping prisma migrate deploy");
    return;
  }

  const serverRoot = path.join(__dirname, "..");
  console.info("[billing] Running prisma migrate deploy…");
  execSync("npx prisma migrate deploy", {
    cwd: serverRoot,
    stdio: "inherit",
    env: process.env,
  });
  console.info("[billing] Prisma migrations up to date");
}
