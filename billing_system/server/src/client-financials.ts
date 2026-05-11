import type { InvoiceStatus } from "@prisma/client";

export type InvoiceFinancialRow = {
  invoiceNumber: string;
  status: InvoiceStatus;
  totalCents: number;
  amountPaidCents: number;
  dueDate: Date | null;
};

/** Derived from invoice rows only — never trust Client.outstandingBalanceCents in the DB. */
export function computeClientFinancialSnapshot(invoices: InvoiceFinancialRow[], now = new Date()) {
  let totalInvoicedCents = 0;
  let totalPaidCents = 0;
  let outstandingBalanceCents = 0;
  let overdueCents = 0;

  for (const inv of invoices) {
    const isDraft =
      inv.status === "DRAFT" ||
      inv.invoiceNumber.startsWith("DRAFT-") ||
      /^D-\d{2}-\d{4}$/.test(inv.invoiceNumber);
    if (!isDraft && inv.status !== "CANCELLED") {
      totalInvoicedCents += inv.totalCents;
    }
    if (inv.status !== "CANCELLED") {
      totalPaidCents += inv.amountPaidCents;
    }
    if (!isDraft && inv.status !== "CANCELLED" && inv.status !== "PAID") {
      const bal = inv.totalCents - inv.amountPaidCents;
      if (bal > 0) {
        outstandingBalanceCents += bal;
        const due = inv.dueDate ? new Date(inv.dueDate) : null;
        if (due && due < now) {
          overdueCents += bal;
        }
      }
    }
  }

  return { totalInvoicedCents, totalPaidCents, outstandingBalanceCents, overdueCents };
}
