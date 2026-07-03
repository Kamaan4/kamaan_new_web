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

/** Advance `from` by one billing cycle for the given frequency. ONE_TIME never recurs. */
function advanceByFrequency(from: Date, frequency: string): Date | null {
  const d = new Date(from);
  switch (frequency) {
    case "WEEKLY":
      d.setDate(d.getDate() + 7);
      return d;
    case "MONTHLY":
      d.setMonth(d.getMonth() + 1);
      return d;
    case "YEARLY":
      d.setFullYear(d.getFullYear() + 1);
      return d;
    default:
      return null; // ONE_TIME
  }
}

/** Project the next occurrence of a recurring billing plan on/after `now` (approximate — no
 *  `lastBilledDate` column exists yet, so this is computed from startDate + frequency each load). */
function nextOccurrenceOnOrAfter(startDate: Date, frequency: string, now: Date): Date | null {
  let cursor = new Date(startDate);
  if (cursor >= now) return cursor;
  // Bound the loop generously; a plan running for decades still resolves in a handful of steps
  // for YEARLY/MONTHLY and a few hundred for WEEKLY, well within a single request.
  for (let i = 0; i < 5000; i++) {
    const next = advanceByFrequency(cursor, frequency);
    if (!next) return null;
    cursor = next;
    if (cursor >= now) return cursor;
  }
  return null;
}

router.get("/dashboard", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      clientCount,
      invoiceStats,
      openInvoicesDetailed,
      unpaidTotal,
      collectedTotal,
      activity,
      recentInvoices,
      expenseItems,
      clientRevenues,
      quoteStatusCounts,
      activeBillingPlans,
    ] = await Promise.all([
      prisma.client.count({ where: { companyId: user.companyId } }),
      prisma.invoice.groupBy({
        by: ["status"],
        where: { companyId: user.companyId },
        _sum: { totalCents: true },
        _count: { _all: true },
      }),
      // Open invoices with enough detail to drive the overdue table + aging buckets below.
      prisma.invoice.findMany({
        where: {
          companyId: user.companyId,
          status: { in: ["SENT", "OVERDUE"] },
        },
        select: {
          id: true,
          invoiceNumber: true,
          dueDate: true,
          totalCents: true,
          amountPaidCents: true,
          client: { select: { id: true, displayName: true } },
        },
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
      prisma.quote.groupBy({
        by: ["status"],
        where: { companyId: user.companyId },
        _count: { _all: true },
        _sum: { totalCents: true },
      }),
      prisma.clientBillingPlan.findMany({
        where: { companyId: user.companyId, isActive: true, frequency: { not: "ONE_TIME" } },
        select: {
          id: true,
          type: true,
          frequency: true,
          startDate: true,
          amountCents: true,
          rateCents: true,
          client: { select: { id: true, displayName: true } },
        },
      }),
    ]);

    // --- Overdue table + aging buckets (computed from the same open-invoice set the
    // rest of the app treats as source of truth — see client-financials.ts) ---
    const openWithBalance = openInvoicesDetailed
      .map((inv) => ({
        ...inv,
        balanceCents: inv.totalCents - (inv.amountPaidCents || 0),
        dueDateObj: inv.dueDate ? new Date(inv.dueDate) : null,
      }))
      .filter((inv) => inv.balanceCents > 0);

    const overdueList = openWithBalance
      .filter((inv) => inv.dueDateObj && inv.dueDateObj < now)
      .sort((a, b) => (a.dueDateObj as Date).getTime() - (b.dueDateObj as Date).getTime())
      .slice(0, 10)
      .map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        clientId: inv.client?.id ?? null,
        clientName: inv.client?.displayName ?? null,
        dueDate: inv.dueDate,
        balanceCents: inv.balanceCents,
        daysOverdue: inv.dueDateObj ? Math.floor((now.getTime() - inv.dueDateObj.getTime()) / 86_400_000) : 0,
      }));

    const aging = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90_plus: 0 };
    for (const inv of openWithBalance) {
      const daysOverdue = inv.dueDateObj ? Math.floor((now.getTime() - inv.dueDateObj.getTime()) / 86_400_000) : -1;
      if (daysOverdue <= 0) aging.current += inv.balanceCents;
      else if (daysOverdue <= 30) aging.d1_30 += inv.balanceCents;
      else if (daysOverdue <= 60) aging.d31_60 += inv.balanceCents;
      else if (daysOverdue <= 90) aging.d61_90 += inv.balanceCents;
      else aging.d90_plus += inv.balanceCents;
    }

    const overdueCount = openWithBalance.filter((i) => i.dueDateObj && i.dueDateObj < now).length;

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

    // --- Quote pipeline: counts (and value) of quotes still in play ---
    const quoteStatusMap: Record<string, { count: number; totalCents: number }> = {};
    quoteStatusCounts.forEach((row) => {
      quoteStatusMap[row.status] = { count: row._count._all, totalCents: row._sum.totalCents || 0 };
    });

    // --- Upcoming retainer/recurring renewals within the next 30 days (approximate —
    // projected from startDate + frequency; see nextOccurrenceOnOrAfter above) ---
    const upcomingRenewals = activeBillingPlans
      .map((plan) => {
        const next = nextOccurrenceOnOrAfter(new Date(plan.startDate), plan.frequency, now);
        return next
          ? {
              id: plan.id,
              clientId: plan.client.id,
              clientName: plan.client.displayName,
              type: plan.type,
              frequency: plan.frequency,
              amountCents: plan.amountCents ?? plan.rateCents ?? 0,
              nextDate: next,
            }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .filter((x) => {
        const daysAway = (x.nextDate.getTime() - now.getTime()) / 86_400_000;
        return daysAway <= 30;
      })
      .sort((a, b) => a.nextDate.getTime() - b.nextDate.getTime())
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
      overdueInvoices: overdueList,
      aging,
      quotePipeline: {
        draft: quoteStatusMap["DRAFT"] ?? { count: 0, totalCents: 0 },
        sent: quoteStatusMap["SENT"] ?? { count: 0, totalCents: 0 },
        accepted: quoteStatusMap["ACCEPTED"] ?? { count: 0, totalCents: 0 },
        declined: quoteStatusMap["DECLINED"] ?? { count: 0, totalCents: 0 },
        expired: quoteStatusMap["EXPIRED"] ?? { count: 0, totalCents: 0 },
      },
      upcomingRenewals,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load dashboard data" });
  }
});

export default router;
