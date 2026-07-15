import { Router, Request, Response } from "express";
import puppeteer from "puppeteer-core";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import { TaskStatus, TaskType, computeProgress } from "./task-workflow";
import { getPuppeteerLaunchOptions } from "./pdfChromium";

/**
 * Phase 4 — client-facing monthly report.
 *
 * Aggregates a single client's month from data we already hold: their projects,
 * tasks completed, deliverables shipped, hours logged, project messages, and
 * invoicing. Returns a structured summary that the ops UI, the client portal,
 * or Claude (via the MCP) can turn into a "here's what we did" narrative / PDF.
 *
 * Marketing numbers (Meta / Google Ads / GA4) are Phase 3 and merge in here once
 * those connections are live; until then `marketing` is null and the report is
 * built entirely from internal delivery data.
 */

const router = Router();

const DONE = TaskStatus.DONE; // "CLOSED"

export type ClientMonthlyReport = {
  client: { id: string; name: string };
  period: { month: string; label: string };
  projects: Array<{
    name: string;
    status: string;
    progress: number;
    dueAt: string | null;
  }>;
  work: {
    tasksCompleted: number;
    completedTasks: Array<{ title: string; project: string; completedAt: string }>;
    deliverablesShipped: number;
    deliverables: Array<{ title: string; project: string; approved: boolean }>;
    hoursLogged: number;
    billableHours: number;
    clientMessages: number;
  };
  billing: {
    currency: string;
    invoiceCount: number;
    invoicedTotal: number;
    paidTotal: number;
    invoices: Array<{
      number: string;
      status: string;
      total: number;
      paid: number;
      issuedOn: string;
    }>;
  };
  marketing: null;
};

/** Parse a YYYY-MM month param → UTC [start, end) bounds. Defaults to current month. */
export function monthBounds(raw: unknown): { label: string; start: Date; end: Date } | null {
  const now = new Date();
  let year = now.getUTCFullYear();
  let month = now.getUTCMonth(); // 0-based

  if (typeof raw === "string" && raw.trim()) {
    const m = raw.trim().match(/^(\d{4})-(\d{2})$/);
    if (!m) return null;
    year = Number(m[1]);
    month = Number(m[2]) - 1;
    if (month < 0 || month > 11) return null;
  }

  const start = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0));
  const label = start.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return { label, start, end };
}

function centsToUnits(cents: number): number {
  return Math.round(cents) / 100;
}

export async function buildClientMonthlyReport(
  companyId: string,
  clientId: string,
  monthParam: string
): Promise<{ ok: true; report: ClientMonthlyReport } | { ok: false; status: number; message: string }> {
  const bounds = monthBounds(monthParam);
  if (!bounds) return { ok: false, status: 400, message: "month must be YYYY-MM" };

  const client = await prisma.client.findFirst({
    where: { id: clientId, companyId },
    select: { id: true, displayName: true, defaultCurrency: true },
  });
  if (!client) return { ok: false, status: 404, message: "Client not found" };

  const projects = await prisma.project.findMany({
    where: { companyId, clientId },
    select: { id: true, name: true, status: true, dueAt: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  const projectIds = projects.map((p) => p.id);

  const tasks = projectIds.length
    ? await prisma.task.findMany({
        where: { companyId, projectId: { in: projectIds } },
        select: {
          id: true,
          title: true,
          status: true,
          type: true,
          clientVisible: true,
          projectId: true,
          updatedAt: true,
          clientDecision: true,
          clientDecisionAt: true,
        },
      })
    : [];

  const projectName = new Map(projects.map((p) => [p.id, p.name]));
  const inMonth = (d: Date | null | undefined) => !!d && d >= bounds.start && d < bounds.end;

  const completedThisMonth = tasks
    .filter((t) => t.status === DONE && inMonth(t.updatedAt))
    .map((t) => ({
      title: t.title,
      project: projectName.get(t.projectId || "") || "—",
      completedAt: t.updatedAt.toISOString().slice(0, 10),
    }));

  const deliverablesShipped = tasks
    .filter(
      (t) =>
        t.type === TaskType.DELIVERABLE &&
        t.clientVisible &&
        (inMonth(t.clientDecisionAt) || (t.status === DONE && inMonth(t.updatedAt)))
    )
    .map((t) => ({
      title: t.title,
      project: projectName.get(t.projectId || "") || "—",
      approved: t.clientDecision === "APPROVED",
    }));

  const timeEntries = projectIds.length
    ? await prisma.taskTimeEntry.findMany({
        where: {
          companyId,
          task: { projectId: { in: projectIds } },
          endedAt: { gte: bounds.start, lt: bounds.end },
        },
        select: { durationSeconds: true, billable: true },
      })
    : [];
  const totalSeconds = timeEntries.reduce((s, e) => s + (e.durationSeconds || 0), 0);
  const billableSeconds = timeEntries
    .filter((e) => e.billable)
    .reduce((s, e) => s + (e.durationSeconds || 0), 0);

  const messagesThisMonth = projectIds.length
    ? await prisma.projectMessage.count({
        where: {
          companyId,
          projectId: { in: projectIds },
          createdAt: { gte: bounds.start, lt: bounds.end },
        },
      })
    : 0;

  const invoices = await prisma.invoice.findMany({
    where: {
      companyId,
      clientId,
      status: { notIn: ["DRAFT", "CANCELLED"] },
      issueDate: { gte: bounds.start, lt: bounds.end },
    },
    select: {
      invoiceNumber: true,
      status: true,
      totalCents: true,
      amountPaidCents: true,
      currency: true,
      issueDate: true,
    },
    orderBy: { issueDate: "asc" },
  });
  const currency = client.defaultCurrency || invoices[0]?.currency || "";
  const invoicedTotal = invoices.reduce((s, i) => s + i.totalCents, 0);
  const paidTotal = invoices.reduce((s, i) => s + i.amountPaidCents, 0);

  return {
    ok: true,
    report: {
      client: { id: client.id, name: client.displayName },
      period: { month: bounds.start.toISOString().slice(0, 7), label: bounds.label },
      projects: projects.map((p) => ({
        name: p.name,
        status: p.status,
        progress: computeProgress(tasks.filter((t) => t.projectId === p.id).map((t) => t.status)),
        dueAt: p.dueAt ? p.dueAt.toISOString().slice(0, 10) : null,
      })),
      work: {
        tasksCompleted: completedThisMonth.length,
        completedTasks: completedThisMonth,
        deliverablesShipped: deliverablesShipped.length,
        deliverables: deliverablesShipped,
        hoursLogged: Math.round((totalSeconds / 3600) * 10) / 10,
        billableHours: Math.round((billableSeconds / 3600) * 10) / 10,
        clientMessages: messagesThisMonth,
      },
      billing: {
        currency,
        invoiceCount: invoices.length,
        invoicedTotal: centsToUnits(invoicedTotal),
        paidTotal: centsToUnits(paidTotal),
        invoices: invoices.map((i) => ({
          number: i.invoiceNumber,
          status: i.status,
          total: centsToUnits(i.totalCents),
          paid: centsToUnits(i.amountPaidCents),
          issuedOn: i.issueDate.toISOString().slice(0, 10),
        })),
      },
      marketing: null,
    },
  };
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(amount: number, currency: string): string {
  if (!currency) return amount.toFixed(2);
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function renderClientReportHtml(report: ClientMonthlyReport, companyName: string): string {
  const projectRows = report.projects.length
    ? report.projects
        .map(
          (p) =>
            `<tr><td>${esc(p.name)}</td><td>${esc(p.status)}</td><td>${p.progress}%</td><td>${esc(p.dueAt || "—")}</td></tr>`
        )
        .join("")
    : `<tr><td colspan="4">No projects</td></tr>`;

  const completedRows = report.work.completedTasks.length
    ? report.work.completedTasks
        .map((t) => `<tr><td>${esc(t.title)}</td><td>${esc(t.project)}</td><td>${esc(t.completedAt)}</td></tr>`)
        .join("")
    : `<tr><td colspan="3">None this month</td></tr>`;

  const deliverableRows = report.work.deliverables.length
    ? report.work.deliverables
        .map(
          (d) =>
            `<tr><td>${esc(d.title)}</td><td>${esc(d.project)}</td><td>${d.approved ? "Approved" : "Shipped"}</td></tr>`
        )
        .join("")
    : `<tr><td colspan="3">None this month</td></tr>`;

  const invoiceRows = report.billing.invoices.length
    ? report.billing.invoices
        .map(
          (i) =>
            `<tr><td>${esc(i.number)}</td><td>${esc(i.status)}</td><td>${esc(money(i.total, report.billing.currency))}</td><td>${esc(money(i.paid, report.billing.currency))}</td><td>${esc(i.issuedOn)}</td></tr>`
        )
        .join("")
    : `<tr><td colspan="5">No invoices this month</td></tr>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><style>
  body { font-family: system-ui,Segoe UI,sans-serif; color:#0f172a; margin:40px; font-size:13px; }
  h1 { font-size:22px; margin:0 0 4px; }
  h2 { font-size:15px; margin:28px 0 10px; border-bottom:1px solid #e2e8f0; padding-bottom:6px; }
  .muted { color:#64748b; }
  .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin:16px 0 8px; }
  .card { border:1px solid #e2e8f0; border-radius:8px; padding:12px; }
  .card .label { font-size:11px; color:#64748b; text-transform:uppercase; letter-spacing:.04em; }
  .card .value { font-size:20px; font-weight:700; margin-top:4px; }
  table { width:100%; border-collapse:collapse; }
  th,td { text-align:left; padding:8px 6px; border-bottom:1px solid #f1f5f9; }
  th { font-size:11px; color:#64748b; text-transform:uppercase; }
</style></head><body>
  <h1>Monthly report — ${esc(report.period.label)}</h1>
  <p class="muted">${esc(companyName)} · ${esc(report.client.name)}</p>
  <div class="grid">
    <div class="card"><div class="label">Tasks completed</div><div class="value">${report.work.tasksCompleted}</div></div>
    <div class="card"><div class="label">Deliverables</div><div class="value">${report.work.deliverablesShipped}</div></div>
    <div class="card"><div class="label">Hours logged</div><div class="value">${report.work.hoursLogged}</div></div>
    <div class="card"><div class="label">Invoiced</div><div class="value">${esc(money(report.billing.invoicedTotal, report.billing.currency))}</div></div>
  </div>
  <h2>Projects &amp; progress</h2>
  <table><thead><tr><th>Project</th><th>Status</th><th>Progress</th><th>Due</th></tr></thead><tbody>${projectRows}</tbody></table>
  <h2>Tasks completed</h2>
  <table><thead><tr><th>Task</th><th>Project</th><th>Completed</th></tr></thead><tbody>${completedRows}</tbody></table>
  <h2>Deliverables</h2>
  <table><thead><tr><th>Deliverable</th><th>Project</th><th>Status</th></tr></thead><tbody>${deliverableRows}</tbody></table>
  <h2>Invoicing</h2>
  <p class="muted">Paid this month: ${esc(money(report.billing.paidTotal, report.billing.currency))} · Billable hours: ${report.work.billableHours}</p>
  <table><thead><tr><th>Invoice</th><th>Status</th><th>Total</th><th>Paid</th><th>Issued</th></tr></thead><tbody>${invoiceRows}</tbody></table>
</body></html>`;
}

export async function renderClientReportPdf(html: string): Promise<Buffer> {
  const launch = await getPuppeteerLaunchOptions();
  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
  try {
    browser = await puppeteer.launch({
      executablePath: launch.executablePath,
      args: launch.args,
      defaultViewport: launch.defaultViewport,
      headless: true,
    });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });
    const pdf = await page.pdf({ format: "A4", printBackground: true, margin: { top: "16mm", bottom: "16mm", left: "12mm", right: "12mm" } });
    return Buffer.from(pdf);
  } finally {
    if (browser) await browser.close().catch(() => undefined);
  }
}

router.get(
  "/clients/:id/report",
  requireAuth,
  attachPermissions,
  requirePermission("clients.view"),
  async (req: Request, res: Response) => {
    try {
      const user: any = (req as any).user;
      const clientId = String(req.params.id || "").trim();
      if (!clientId) return res.status(400).json({ message: "client id is required" });

      const monthParam = typeof req.query.month === "string" ? req.query.month : "";
      const result = await buildClientMonthlyReport(user.companyId, clientId, monthParam);
      if (!result.ok) return res.status(result.status).json({ message: result.message });
      res.json(result.report);
    } catch (err) {
      console.error("[client-report]", err);
      res.status(500).json({ message: "Failed to build client report" });
    }
  }
);

export default router;
