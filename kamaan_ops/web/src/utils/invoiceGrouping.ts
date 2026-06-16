/** Group invoices like the reference UI: Unpaid, Paid, Partially, Overdue, Draft */

export type InvoiceGroupId = "unpaid" | "paid" | "partial" | "overdue" | "draft";

export type InvoiceLike = {
  invoiceNumber: string;
  status: string;
  totalCents: number;
  amountPaidCents?: number;
  dueDate: string | null;
};

/** Draft invoices: D-26-0001, legacy DRAFT-*, or status DRAFT */
export function isDraftInvoiceNumber(n: string): boolean {
  return n.startsWith("DRAFT-") || /^D-\d{2}-\d{4}$/.test(n);
}

export function isInvoiceDraft(inv: { invoiceNumber: string; status: string }): boolean {
  return inv.status === "DRAFT" || isDraftInvoiceNumber(inv.invoiceNumber);
}

export function classifyInvoice(inv: InvoiceLike): InvoiceGroupId | null {
  if (inv.status === "CANCELLED") return null;
  const isDraft = isInvoiceDraft(inv);
  if (isDraft) return "draft";
  if (inv.status === "PAID") return "paid";

  const paid = inv.amountPaidCents ?? 0;
  const bal = inv.totalCents - paid;
  if (bal <= 0) return "paid";

  const now = new Date();
  const due = inv.dueDate ? new Date(inv.dueDate) : null;
  const overdue = (due && due < now && bal > 0) || inv.status === "OVERDUE";

  if (paid > 0 && bal > 0) return "partial";
  if (overdue) return "overdue";
  return "unpaid";
}

export const GROUP_ORDER: InvoiceGroupId[] = ["unpaid", "paid", "partial", "overdue", "draft"];

export const GROUP_LABELS: Record<InvoiceGroupId, string> = {
  unpaid: "Unpaid",
  paid: "Paid",
  partial: "Partially",
  overdue: "Overdue",
  draft: "Draft",
};
