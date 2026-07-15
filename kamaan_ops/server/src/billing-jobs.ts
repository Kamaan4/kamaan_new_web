import prisma from "./prisma";
import { nextDraftInvoiceNumber } from "./invoices";
import { activityLogData } from "./client-activity";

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
      return null;
  }
}

/** Next billing date on/after `now`, preferring lastBilledAt + frequency over startDate alone. */
export function nextBillingDate(plan: {
  startDate: Date;
  frequency: string;
  lastBilledAt: Date | null;
}, now: Date): Date | null {
  if (plan.frequency === "ONE_TIME") return null;
  let cursor = plan.lastBilledAt
    ? advanceByFrequency(new Date(plan.lastBilledAt), plan.frequency)
    : new Date(plan.startDate);
  if (!cursor) return null;
  if (cursor >= now && !plan.lastBilledAt) return cursor;
  // If last billed, next is already advanced once; if that is still in the past, keep advancing.
  for (let i = 0; i < 5000; i++) {
    if (cursor >= now) return cursor;
    const next = advanceByFrequency(cursor, plan.frequency);
    if (!next) return null;
    cursor = next;
  }
  return null;
}

/** Flip past-due issued invoices to OVERDUE. */
export async function markOverdueInvoices(): Promise<number> {
  const now = new Date();
  const result = await prisma.invoice.updateMany({
    where: {
      status: "SENT",
      dueDate: { lt: now },
    },
    data: { status: "OVERDUE" },
  });
  return result.count;
}

/** Auto-expire quotes past valid-until / dueDate that are still SENT. */
export async function expireStaleQuotes(): Promise<number> {
  const now = new Date();
  const result = await prisma.quote.updateMany({
    where: {
      status: "SENT",
      dueDate: { lt: now },
    },
    data: { status: "EXPIRED" },
  });
  return result.count;
}

/**
 * For each active recurring plan whose billing day has arrived (and not billed yet),
 * create a draft invoice and set lastBilledAt. Never auto-issues.
 */
export async function createRetainerDraftInvoices(): Promise<number> {
  const now = new Date();
  const plans = await prisma.clientBillingPlan.findMany({
    where: {
      isActive: true,
      frequency: { in: ["MONTHLY", "WEEKLY", "YEARLY"] },
      type: { in: ["RETAINER", "PROJECT"] },
      amountCents: { not: null },
    },
    include: {
      client: { select: { id: true, displayName: true, status: true, defaultCurrency: true } },
      company: { select: { id: true, currency: true } },
    },
  });

  let created = 0;
  for (const plan of plans) {
    if (!plan.client || plan.client.status === "INACTIVE") continue;
    if (!plan.amountCents || plan.amountCents <= 0) continue;

    const next = nextBillingDate(
      { startDate: plan.startDate, frequency: plan.frequency, lastBilledAt: plan.lastBilledAt },
      now
    );
    if (!next || next > now) continue;

    // Avoid double-creating if we already billed today (or later).
    if (plan.lastBilledAt && plan.lastBilledAt >= next) continue;

    try {
      await prisma.$transaction(async (tx) => {
        const invoiceNumber = await nextDraftInvoiceNumber(plan.companyId, tx);
        const issueDate = new Date();
        const dueDate = new Date(issueDate);
        dueDate.setDate(dueDate.getDate() + 30);
        const currency = plan.client.defaultCurrency || plan.company.currency || "USD";
        const desc =
          plan.scopeText?.trim() ||
          `${plan.type === "RETAINER" ? "Monthly retainer" : "Recurring fee"} — ${plan.client.displayName}`;

        const inv = await tx.invoice.create({
          data: {
            companyId: plan.companyId,
            clientId: plan.clientId,
            invoiceNumber,
            issueDate,
            dueDate,
            status: "DRAFT",
            currency,
            subtotalCents: plan.amountCents!,
            discountCents: 0,
            shippingCents: 0,
            taxCents: 0,
            totalCents: plan.amountCents!,
            internalNotes: `Auto-created from billing plan ${plan.id}`,
          },
        });
        await tx.invoiceItem.create({
          data: {
            invoiceId: inv.id,
            sortOrder: 0,
            description: desc,
            quantity: 1,
            unitPriceCents: plan.amountCents!,
            taxRate: 0,
            lineTotalCents: plan.amountCents!,
          },
        });
        await tx.clientBillingPlan.update({
          where: { id: plan.id },
          data: { lastBilledAt: now },
        });
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: plan.clientId,
            companyId: plan.companyId,
            userId: null,
            userEmail: null,
            kind: "INVOICE_CREATED",
            summary: `Retainer draft ${invoiceNumber} auto-created`,
            invoiceId: inv.id,
          }),
        });
      });
      created += 1;
    } catch (err) {
      console.error("[billing-jobs] retainer draft failed for plan", plan.id, err);
    }
  }
  return created;
}

export async function runBillingJobs(): Promise<void> {
  try {
    const overdue = await markOverdueInvoices();
    const expired = await expireStaleQuotes();
    const drafts = await createRetainerDraftInvoices();
    if (overdue || expired || drafts) {
      console.log(
        `[billing-jobs] overdue=${overdue} quotesExpired=${expired} retainerDrafts=${drafts}`
      );
    }
  } catch (err) {
    console.error("[billing-jobs] failed:", err);
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Run once soon after boot, then daily. */
export function startBillingJobScheduler(): void {
  const initialDelayMs = 30_000;
  setTimeout(() => {
    void runBillingJobs();
    setInterval(() => void runBillingJobs(), DAY_MS);
  }, initialDelayMs);
}
