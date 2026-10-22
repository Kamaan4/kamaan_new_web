import './load-env';
import express from 'express';
import path from 'path';
import os from 'os';
import cors from 'cors';

import prisma from './prisma';
import clientsRouter from "./clients";
import contactsRouter from "./contacts";
import authRouter from "./auth";
import billingPlansRouter from "./billing-plans";
import billableItemsRouter from "./billable-items";
import dashboardRouter from "./dashboard";
import productsRouter from "./products";
import bankAccountsRouter from "./bank-accounts";
import invoicesRouter from "./invoices";
import companyRouter from "./company";
import quotesRouter from "./quotes";
import teamsRouter from "./teams";
import usersRouter from "./users";
import groupChatRouter from "./group-chat";
import crmContactsRouter from "./crm-contacts";
import crmIntakeRouter from "./crm-intake";
import prospectsRouter from "./prospects";
import dealsRouter from "./deals";
import emsRouter from "./ems";
import workspaceNotificationsRouter from "./workspace-notifications";
import directMessagesRouter from './direct-messages';
import companyCustomRolesRouter from "./company-custom-roles";
import homeSpacesRouter from "./home-spaces";
import tasksRouter from "./tasks";
import seoRouter from "./seo";
import referralLinksRouter, { referralPublicRouter } from "./referral-links";
import googleAdsRouter from "./google-ads";
import projectsRouter from "./projects";
import requestsRouter from "./requests";
import clientPortalRouter from "./client-portal";
import clientReportRouter from "./client-report";
import timeTrackingRouter from "./time-tracking";
import departmentsRouter from "./departments";
import serviceClientsRouter from "./service-clients";
import csRoutesRouter from "./cs-routes";
import csLibraryRouter from "./cs-library";
import { createMcpOAuthRouter } from "./mcp-oauth";
import { startClientServicesScheduler } from "./cs-sync";
import { runMigrationsOnStartup } from "./ensure-migrations";
import { startBillingJobScheduler } from "./billing-jobs";

const app = express();

// CORS: allow frontend origin(s); allow any localhost/127.0.0.1 so dev works from any port
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4000',
  'http://127.0.0.1:4000',
].filter(Boolean) as string[];

function isPrivateHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("192.168.") ||
    hostname.startsWith("10.") ||
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)
  );
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  try {
    const u = new URL(origin);
    if (isPrivateHost(u.hostname)) return true;
  } catch (_) {}
  return false;
}

app.use(
  cors({
    origin: (origin, cb) => cb(null, isAllowedOrigin(origin)),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
    exposedHeaders: ["Content-Disposition"],
  })
);
// Allow larger payloads for base64 image uploads (logo, signature)
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ limit: "5mb", extended: true }));

// NOTE: Do NOT add express.static for the uploads directory — all file access is
// authenticated via the API routes (invoices PDF, direct-message attachments, etc.).
// A public static mount would expose uploaded files without any auth check.

app.use("/api/auth", authRouter);
app.use("/api", clientsRouter);
app.use("/api", contactsRouter);
app.use("/api", billingPlansRouter);
app.use("/api", billableItemsRouter);
app.use("/api", dashboardRouter);
app.use("/api", productsRouter);
app.use("/api", bankAccountsRouter);
app.use("/api", invoicesRouter);
app.use("/api", quotesRouter);
app.use("/api", companyRouter);
app.use("/api", teamsRouter);
app.use("/api", usersRouter);
app.use("/api", groupChatRouter);
app.use("/api", crmContactsRouter);
app.use("/api", crmIntakeRouter);
app.use("/api", prospectsRouter);
app.use("/api", dealsRouter);
app.use("/api", emsRouter);
app.use("/api", workspaceNotificationsRouter);
app.use("/api", directMessagesRouter);
app.use("/api", companyCustomRolesRouter);
app.use("/api", homeSpacesRouter);
app.use("/api", tasksRouter);
app.use("/api", seoRouter);
app.use("/api", referralLinksRouter);
app.use("/api", googleAdsRouter);
app.use("/api", projectsRouter);
app.use("/api", requestsRouter);
app.use("/api", clientPortalRouter);
app.use("/api", clientReportRouter);
app.use("/api", timeTrackingRouter);
app.use("/api", departmentsRouter);
app.use("/api", serviceClientsRouter);
app.use("/api", csRoutesRouter);
app.use("/api", csLibraryRouter);

// Public referral-link redirect (kamaansolutions.com/ref/<code>, forwarded by the gateway).
app.use(referralPublicRouter);

// Online Claude connector sign-in (OAuth). Must sit at the root, before the SPA catch-all.
const mcpOAuthRouter = createMcpOAuthRouter();
if (mcpOAuthRouter) app.use(mcpOAuthRouter);

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const emsRow = await prisma.$queryRaw<Array<{ present: string | null }>>`
      SELECT to_regclass('public."EmsEmployeeProfile"')::text AS present
    `;
    const emsTables = Boolean(emsRow[0]?.present);
    res.json({ status: "ok", db: "connected", emsTables });
  } catch (e) {
    console.error("[billing] /health failed:", e);
    res.status(500).json({ status: "error", db: "disconnected" });
  }
});

// In production, serve the React frontend build
const frontendBuildPath = path.join(__dirname, "..", "..", "web", "build");
app.use(express.static(frontendBuildPath));

// Catch-all: serve index.html for client-side routing (React Router)
// Express 5 requires named wildcard parameter
app.get("/{*path}", (_req, res) => {
  res.sendFile(path.join(frontendBuildPath, "index.html"));
});

/** Avoid shared root `.env` `PORT` (meant for Kamaan) in dev; PaaS still sets `PORT` in production. */
function resolveBillingPort(): number {
  if (process.env.BILLING_SERVER_PORT) {
    const n = Number.parseInt(process.env.BILLING_SERVER_PORT, 10);
    if (Number.isFinite(n) && n > 0) return n;
  }
  if (process.env.NODE_ENV === "production" && process.env.PORT) {
    const n = Number.parseInt(process.env.PORT, 10);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 4000;
}
const port = resolveBillingPort();
const host = "0.0.0.0";

async function startServer() {
  app.listen(port, host, () => {
    console.log(`Server running on port ${port}`);
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net.family === "IPv4" && !net.internal) {
          console.log(`  → From other devices: http://${net.address}:${port}`);
        }
      }
    }
  });

  try {
    runMigrationsOnStartup();
  } catch (err) {
    console.error("[billing] prisma migrate deploy failed:", err);
    process.exit(1);
  }

  startBillingJobScheduler();
  startClientServicesScheduler();
}

startServer().catch((err) => {
  console.error(err);
  process.exit(1);
});
