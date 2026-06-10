import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";

const router = Router();

function monthKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function monthLabelFromKey(key: string): string {
  const [year, month] = key.split("-");
  const d = new Date(Number(year), Number(month) - 1, 1);
  return d.toLocaleString("default", { month: "short" });
}

router.get("/dashboard", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [clientCount, invoiceStats, openInvoices, unpaidTotal, collectedTotal, activity, recentInvoices, expenseItems, clientRevenues] = await Promise.all([
      prisma.client.count({ where: { companyId: user.companyId } }),
      prisma.invoice.groupBy({
        by: ["status"],
        where: { companyId: user.companyId },
        _sum: { totalCents: true },
        _count: { _all: true },
      }),
      // Open invoices; "overdue" is derived from the due date so it matches the Invoices list.
      prisma.invoice.findMany({
        where: {
          companyId: user.companyId,
          status: { in: ["SENT", "OVERDUE"] },
        },
        select: { dueDate: true, totalCents: true, amountPaidCents: true },
      }),
      prisma.invoice.aggregate({
        where: {
          companyId: user.companyId,
          status: { in: ["SENT", "OVERDUE"] },
        },
        _sum: {
          totalCents: true,
          amountPaidCents: true,
        },
      }),
      // Total cash actually collected (includes partial payments on still-open invoices).
      prisma.invoice.aggregate({
        where: {
          companyId: user.companyId,
          status: { in: ["SENT", "OVERDUE", "PAID"] },
        },
        _sum: { amountPaidCents: true },
      }),
      prisma.clientActivityLog.findMany({
        where: { companyId: user.companyId },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          client: { select: { id: true, displayName: true } },
        },
      }),
      prisma.invoice.findMany({
        where: {
          companyId: user.companyId,
          issueDate: { gte: start },
          status: { in: ["SENT", "PAID", "OVERDUE"] },
        },
        select: {
          issueDate: true,
          totalCents: true,
        },
      }),
      prisma.billableItem.findMany({
        where: {
          companyId: user.companyId,
          date: { gte: start },
          category: "EXPENSE",
        },
        select: {
          date: true,
          quantity: true,
          rateCents: true,
          clientId: true,
        },
      }),
      prisma.client.findMany({
        where: { companyId: user.companyId },
        select: {
          id: true,
          displayName: true,
          invoices: {
            where: { status: { in: ["SENT", "PAID", "OVERDUE"] } },
            select: { totalCents: true },
          },
        },
      }),
    ]);

    const overdueCount = openInvoices.filter(
      (inv) => inv.dueDate && new Date(inv.dueDate) < now && inv.totalCents - inv.amountPaidCents > 0
    ).length;

    const statusMap: Record<string, { count: number; totalCents: number }> = {};
    invoiceStats.forEach((row) => {
      statusMap[row.status] = {
        count: row._count._all,
        totalCents: row._sum.totalCents || 0,
      };
    });

    const totalBilledCents =
      (statusMap["PAID"]?.totalCents || 0) +
      (statusMap["SENT"]?.totalCents || 0) +
      (statusMap["OVERDUE"]?.totalCents || 0);

    const unpaidCents =
      (unpaidTotal._sum.totalCents || 0) - (unpaidTotal._sum.amountPaidCents || 0);

    const monthBuckets = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const key = monthKey(d);
      return { key, month: monthLabelFromKey(key), revenueCents: 0, costCents: 0 };
    });
    const byKey = new Map(monthBuckets.map((m) => [m.key, m]));
    for (const inv of recentInvoices) {
      const key = monthKey(inv.issueDate);
      const bucket = byKey.get(key);
      if (bucket) bucket.revenueCents += inv.totalCents || 0;
    }
    for (const exp of expenseItems) {
      const key = monthKey(exp.date);
      const bucket = byKey.get(key);
      if (bucket) bucket.costCents += Math.round((exp.quantity || 0) * (exp.rateCents || 0));
    }

    const topClients = clientRevenues
      .map((c) => ({
        clientId: c.id,
        clientName: c.displayName,
        revenueCents: c.invoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0),
      }))
      .filter((c) => c.revenueCents > 0)
      .sort((a, b) => b.revenueCents - a.revenueCents)
      .slice(0, 5);

    const expenseByClient = new Map<string, number>();
    for (const exp of expenseItems) {
      if (!exp.clientId) continue;
      const v = Math.round((exp.quantity || 0) * (exp.rateCents || 0));
      expenseByClient.set(exp.clientId, (expenseByClient.get(exp.clientId) || 0) + v);
    }
    const projectMargin = clientRevenues
      .map((c) => {
        const revenueCents = c.invoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0);
        const costCents = expenseByClient.get(c.id) || 0;
        const marginPct = revenueCents > 0 ? Math.round(((revenueCents - costCents) / revenueCents) * 100) : null;
        const rag =
          marginPct === null ? "GREY" : marginPct >= 40 ? "GREEN" : marginPct >= 20 ? "AMBER" : "RED";
        return { clientId: c.id, clientName: c.displayName, revenueCents, costCents, marginPct, rag };
      })
      .filter((x) => x.revenueCents > 0)
      .sort((a, b) => b.revenueCents - a.revenueCents)
      .slice(0, 8);

    res.json({
      clients: clientCount,
      invoices: {
        total: invoiceStats.reduce((sum, row) => sum + row._count._all, 0),
        byStatus: statusMap,
        overdueCount,
      },
      amounts: {
        currency: "USD",
        totalBilledCents,
        unpaidCents,
        collectedCents: collectedTotal._sum.amountPaidCents || 0,
      },
      activity: activity.map((row) => ({
        id: row.id,
        kind: row.kind,
        summary: row.summary,
        fromStatus: row.fromStatus,
        toStatus: row.toStatus,
        metadata: row.metadata,
        invoiceId: row.invoiceId,
        quoteId: row.quoteId,
        clientId: row.clientId,
        clientName: row.client?.displayName ?? null,
        userEmail: row.userEmail,
        createdAt: row.createdAt,
      })),
      charts: {
        revenueVsCostMonthly: monthBuckets,
        topClientsByRevenue: topClients,
        projectMarginRagStatus: projectMargin,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load dashboard data" });
  }
});

export default router;


