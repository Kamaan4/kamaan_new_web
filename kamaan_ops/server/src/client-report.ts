import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { TaskStatus, TaskType, computeProgress } from "./task-workflow";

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

/** Parse a YYYY-MM month param → UTC [start, end) bounds. Defaults to current month. */
function monthBounds(raw: unknown): { label: string; start: Date; end: Date } | null {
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

router.get("/clients/:id/report", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const clientId = String(req.params.id || "").trim();
    if (!clientId) return res.status(400).json({ message: "client id is required" });

    const monthParam = typeof req.query.month === "string" ? req.query.month : "";
    const bounds = monthBounds(monthParam);
    if (!bounds) return res.status(400).json({ message: "month must be YYYY-MM" });

    const client = await prisma.client.findFirst({
      where: { id: clientId, companyId: user.companyId },
      select: { id: true, displayName: true, defaultCurrency: true },
    });
    if (!client) return res.status(404).json({ message: "Client not found" });

    // --- Projects for this client ---
    const projects = await prisma.project.findMany({
      where: { companyId: user.companyId, clientId },
      select: { id: true, name: true, status: true, dueAt: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    const projectIds = projects.map((p) => p.id);

    // All tasks on those projects (for progress + completed-in-month + deliverables).
    const tasks = projectIds.length
      ? await prisma.task.findMany({
          where: { companyId: user.companyId, projectId: { in: projectIds } },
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
          (inMonth(t.clientDecisionAt) || (t.status === DONE && inMonth(t.updatedAt))),
      )
      .map((t) => ({
        title: t.title,
        project: projectName.get(t.projectId || "") || "—",
        approved: t.clientDecision === "APPROVED",
      }));

    // --- Hours logged this month (time entries closed within the window) ---
    const timeEntries = projectIds.length
      ? await prisma.taskTimeEntry.findMany({
          where: {
            companyId: user.companyId,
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

    // --- Project messages exchanged this month (engagement signal) ---
    const messagesThisMonth = projectIds.length
      ? await prisma.projectMessage.count({
          where: {
            companyId: user.companyId,
            projectId: { in: projectIds },
            createdAt: { gte: bounds.start, lt: bounds.end },
          },
        })
      : 0;

    // --- Invoicing this month ---
    const invoices = await prisma.invoice.findMany({
      where: {
        companyId: user.companyId,
        clientId,
        // Drafts aren't real yet and cancelled invoices aren't billed revenue.
        status: { notIn: ["DRAFT", "CANCELLED"] },
        issueDate: { gte: bounds.start, lt: bounds.end },
      },
      select: { invoiceNumber: true, status: true, totalCents: true, amountPaidCents: true, currency: true, issueDate: true },
      orderBy: { issueDate: "asc" },
    });
    const currency = client.defaultCurrency || invoices[0]?.currency || "";
    const invoicedTotal = invoices.reduce((s, i) => s + i.totalCents, 0);
    const paidTotal = invoices.reduce((s, i) => s + i.amountPaidCents, 0);

    res.json({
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
      // Filled once Phase 3 marketing connections (Meta / Google Ads / GA4) are live.
      marketing: null,
    });
  } catch (err) {
    console.error("[client-report]", err);
    res.status(500).json({ message: "Failed to build client report" });
  }
});

export default router;
