import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import { nextBillingDate } from "./billing-jobs";

const router = Router();
const viewDashboard = [requireAuth, attachPermissions, requirePermission("invoices.view")] as const;

/**
 * Fixed, display-only conversion rates to the dashboard's reference currency (USD).
 * Real invoice amounts/currencies are untouched — this only affects how the
 * dashboard's cross-currency aggregate totals (billed/collected/aging/charts) are summed,
 * so a PKR invoice doesn't get added to a USD total as if it were the same magnitude.
 */
const DASHBOARD_USD_RATE: Record<string, number> = { USD: 1, EUR: 1.08, GBP: 1.27, PKR: 1 / 278 };
function toDashboardUsdCents(cents: number, currency: string): number {
  const rate = DASHBOARD_USD_RATE[currency] ?? 1;
  return Math.round(cents * rate);
}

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

router.get("/dashboard", ...viewDashboard, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      clientCount,
      invoiceRows,
      openInvoicesDetailed,
      collectedRows,
      activity,
      recentInvoices,
      expenseItems,
      clientRevenues,
      quoteStatusCounts,
      activeBillingPlans,
      activeProjectCount,
      recentTimeEntries,
      openTimersCount,
    ] = await Promise.all([
      prisma.client.count({ where: { companyId: user.companyId } }),
      // Per-invoice status/currency/total — summed in JS below so cross-currency invoices
      // (e.g. a PKR invoice) don't get added into a USD total at face value.
      prisma.invoice.findMany({
        where: { companyId: user.companyId },
        select: { status: true, totalCents: true, currency: true },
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
          currency: true,
          client: { select: { id: true, displayName: true } },
        },
      }),
      // Total cash actually collected (includes partial payments on still-open invoices).
      prisma.invoice.findMany({
        where: {
          companyId: user.companyId,
          status: { in: ["SENT", "OVERDUE", "PAID"] },
        },
        select: { amountPaidCents: true, currency: true },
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
          currency: true,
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
            select: { totalCents: true, currency: true },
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
          lastBilledAt: true,
          amountCents: true,
          rateCents: true,
          client: { select: { id: true, displayName: true } },
        },
      }),
      prisma.project.count({
        where: { companyId: user.companyId, status: "ACTIVE" },
      }),
      prisma.taskTimeEntry.findMany({
        where: {
          companyId: user.companyId,
          endedAt: { gte: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6) },
        },
        select: { durationSeconds: true, userId: true },
      }),
      prisma.taskTimeEntry.count({
        where: {
          companyId: user.companyId,
          endedAt: { equals: null },
        },
      }),
    ]);

    // --- Overdue table + aging buckets (computed from the same open-invoice set the
    // rest of the app treats as source of truth — see client-financials.ts) ---
    const openWithBalance = openInvoicesDetailed
      .map((inv) => {
        const balanceCents = inv.totalCents - (inv.amountPaidCents || 0);
        return {
          ...inv,
          balanceCents,
          balanceUsdCents: toDashboardUsdCents(balanceCents, inv.currency),
          dueDateObj: inv.dueDate ? new Date(inv.dueDate) : null,
        };
      })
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
      if (daysOverdue <= 0) aging.current += inv.balanceUsdCents;
      else if (daysOverdue <= 30) aging.d1_30 += inv.balanceUsdCents;
      else if (daysOverdue <= 60) aging.d31_60 += inv.balanceUsdCents;
      else if (daysOverdue <= 90) aging.d61_90 += inv.balanceUsdCents;
      else aging.d90_plus += inv.balanceUsdCents;
    }

    const overdueCount = openWithBalance.filter((i) => i.dueDateObj && i.dueDateObj < now).length;

    // Cross-currency totals below are all summed in the dashboard's reference currency (USD)
    // via toDashboardUsdCents — see DASHBOARD_USD_RATE. Real per-invoice amounts/currencies
    // are unaffected; this only shapes the aggregate KPI numbers and charts.
    const statusMap: Record<string, { count: number; totalCents: number }> = {};
    invoiceRows.forEach((row) => {
      const prev = statusMap[row.status] || { count: 0, totalCents: 0 };
      statusMap[row.status] = {
        count: prev.count + 1,
        totalCents: prev.totalCents + toDashboardUsdCents(row.totalCents, row.currency),
      };
    });

    const totalBilledCents =
      (statusMap["PAID"]?.totalCents || 0) +
      (statusMap["SENT"]?.totalCents || 0) +
      (statusMap["OVERDUE"]?.totalCents || 0);

    const unpaidCents = openWithBalance.reduce((sum, inv) => sum + inv.balanceUsdCents, 0);

    const collectedCents = collectedRows.reduce(
      (sum, row) => sum + toDashboardUsdCents(row.amountPaidCents || 0, row.currency),
      0
    );

    const monthBuckets = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const key = monthKey(d);
      return { key, month: monthLabelFromKey(key), revenueCents: 0, costCents: 0 };
    });
    const byKey = new Map(monthBuckets.map((m) => [m.key, m]));
    for (const inv of recentInvoices) {
      const key = monthKey(inv.issueDate);
      const bucket = byKey.get(key);
      if (bucket) bucket.revenueCents += toDashboardUsdCents(inv.totalCents || 0, inv.currency);
    }
    for (const exp of expenseItems) {
      const key = monthKey(exp.date);
      const bucket = byKey.get(key);
      if (bucket) bucket.costCents += Math.round((exp.quantity || 0) * (exp.rateCents || 0));
    }

    const clientRevenueCents = (c: (typeof clientRevenues)[number]) =>
      c.invoices.reduce((sum, inv) => sum + toDashboardUsdCents(inv.totalCents || 0, inv.currency), 0);

    const topClients = clientRevenues
      .map((c) => ({
        clientId: c.id,
        clientName: c.displayName,
        revenueCents: clientRevenueCents(c),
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
        const revenueCents = clientRevenueCents(c);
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

    // --- Upcoming retainer/recurring renewals within the next 30 days ---
    const upcomingRenewals = activeBillingPlans
      .filter((plan) => plan.type !== "HOURLY")
      .map((plan) => {
        const next = nextBillingDate(
          {
            startDate: new Date(plan.startDate),
            frequency: plan.frequency,
            lastBilledAt: plan.lastBilledAt ? new Date(plan.lastBilledAt) : null,
          },
          now
        );
        if (!next) return null;
        const billedThisCycle =
          !!plan.lastBilledAt &&
          plan.lastBilledAt.getTime() >= next.getTime() - 1; // last bill covers up to this due
        return {
          id: plan.id,
          clientId: plan.client.id,
          clientName: plan.client.displayName,
          type: plan.type,
          frequency: plan.frequency,
          amountCents: plan.amountCents ?? 0,
          nextDate: next,
          lastBilledAt: plan.lastBilledAt,
          billed: billedThisCycle || (!!plan.lastBilledAt && plan.lastBilledAt >= new Date(now.getFullYear(), now.getMonth(), 1)),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .filter((x) => {
        const daysAway = (x.nextDate.getTime() - now.getTime()) / 86_400_000;
        return daysAway <= 30;
      })
      .sort((a, b) => a.nextDate.getTime() - b.nextDate.getTime())
      .slice(0, 8);

    const weekSeconds = recentTimeEntries.reduce((s, e) => s + (e.durationSeconds || 0), 0);
    const activeTimeUsers = new Set(recentTimeEntries.map((e) => e.userId)).size;
    // Rough utilization: hours logged this week / (active timers people * 40h), capped at 100%.
    const utilDenom = Math.max(activeTimeUsers, 1) * 40 * 3600;
    const utilizationPct = Math.min(100, Math.round((weekSeconds / utilDenom) * 100));

    res.json({
      clients: clientCount,
      activeProjects: activeProjectCount,
      ops: {
        utilizationPct,
        openTimers: openTimersCount,
        hoursLoggedThisWeek: Math.round((weekSeconds / 3600) * 10) / 10,
      },
      invoices: {
        total: invoiceRows.length,
        byStatus: statusMap,
        overdueCount,
      },
      amounts: {
        // All three are cross-currency dashboard aggregates normalized to USD (see
        // DASHBOARD_USD_RATE) — not the company's configured currency.
        currency: "USD",
        totalBilledCents,
        unpaidCents,
        collectedCents,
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
