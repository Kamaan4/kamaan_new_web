import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { getSharedBrowser } from "./pdfChromium";
import { pdfFailureResponse } from "./pdfErrors";
import { requireAuth, authQueryToken, createDownloadToken } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import { activityLogData } from "./client-activity";
import { isOpsEmailConfigured, sendOpsEmail } from "./mail";
import type { Prisma } from "@prisma/client";

const router = Router();

const viewInvoices = [requireAuth, attachPermissions, requirePermission("invoices.view")] as const;
const manageInvoices = [requireAuth, attachPermissions, requirePermission("invoices.manage")] as const;

/** Payments, line items; billable rows unlinked. Activity logs use onDelete SetNull on invoice.
 * Only drafts and cancelled invoices may be permanently deleted. */
async function deleteInvoiceInTx(tx: Prisma.TransactionClient, id: string, companyId: string): Promise<boolean> {
  const inv = await tx.invoice.findFirst({ where: { id, companyId } });
  if (!inv) return false;
  if (inv.status !== "DRAFT" && inv.status !== "CANCELLED") return false;
  await tx.payment.deleteMany({ where: { invoiceId: id } });
  await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
  await tx.billableItem.updateMany({
    where: { invoiceId: id },
    data: { invoiceId: null, status: "UNBILLED" },
  });
  await tx.invoice.delete({ where: { id } });
  return true;
}

/** Two-digit year, e.g. 26 for 2026 */
function yearSuffix2(): string {
  return String(new Date().getFullYear() % 100).padStart(2, "0");
}

type DbClient = Prisma.TransactionClient | typeof prisma;

export async function nextDraftInvoiceNumber(companyId: string, db: DbClient = prisma): Promise<string> {
  const yy = yearSuffix2();
  const prefix = `D-${yy}-`;
  const last = await db.invoice.findFirst({
    where: { companyId, invoiceNumber: { startsWith: prefix } },
    orderBy: { invoiceNumber: "desc" },
  });
  let seq = 1;
  if (last) {
    const match = last.invoiceNumber.match(new RegExp(`^D-${yy}-(\\d+)$`));
    if (match?.[1]) seq = parseInt(match[1], 10) + 1;
  }
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

/** Final / issued invoice numbers: KS-26-0001 */
async function nextInvoiceNumber(companyId: string): Promise<string> {
  const yy = yearSuffix2();
  const prefix = `KS-${yy}-`;
  const last = await prisma.invoice.findFirst({
    where: { companyId, invoiceNumber: { startsWith: prefix } },
    orderBy: { invoiceNumber: "desc" },
  });
  let seq = 1;
  if (last) {
    const match = last.invoiceNumber.match(new RegExp(`^KS-${yy}-(\\d+)$`));
    if (match?.[1]) seq = parseInt(match[1], 10) + 1;
  }
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

// List invoices for the company
router.get("/invoices", ...viewInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { status } = req.query;
    const where: any = { companyId: user.companyId };
    if (status && status !== "ALL") {
      where.status = status;
    }
    const invoices = await prisma.invoice.findMany({
      where,
      include: {
        client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
        bankAccount: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(invoices);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch invoices" });
  }
});

router.post("/invoices/bulk-delete", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const raw = (req.body || {}).ids;
    if (!Array.isArray(raw)) {
      return res.status(400).json({ message: "ids array required" });
    }
    const ids = [...new Set(raw.filter((x): x is string => typeof x === "string" && x.length > 0))];
    if (ids.length === 0) {
      return res.status(400).json({ message: "No valid invoice ids" });
    }
    if (ids.length > 200) {
      return res.status(400).json({ message: "Too many invoices at once" });
    }
    const result = await prisma.$transaction(async (tx) => {
      let deleted = 0;
      for (const id of ids) {
        if (await deleteInvoiceInTx(tx, id, user.companyId)) deleted += 1;
      }
      return { deleted };
    });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete invoices" });
  }
});

// Get one invoice
router.get("/invoices/:id", ...viewInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: {
        client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
        bankAccount: true,
        company: true,
        items: { orderBy: { sortOrder: "asc" } },
        payments: { orderBy: { paidAt: "desc" } },
      },
    });
    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found" });
    }
    res.json(invoice);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch invoice" });
  }
});

// Create draft invoice
router.post("/invoices", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
    });
    if (!company) {
      return res.status(400).json({ message: "Company not found" });
    }
    const issueDate = new Date();
    const dueDate = new Date(issueDate);
    dueDate.setDate(dueDate.getDate() + 30);

    const body = req.body || {};
    const clientIdFromBody =
      typeof (body as { clientId?: unknown }).clientId === "string"
        ? String((body as { clientId: string }).clientId).trim()
        : "";
    if (clientIdFromBody) {
      const c = await prisma.client.findFirst({
        where: { id: clientIdFromBody, companyId: user.companyId },
      });
      if (!c) {
        return res.status(404).json({ message: "Client not found" });
      }
      if (c.status === "INACTIVE") {
        return res.status(400).json({
          message: "Cannot create an invoice for an inactive client. Reactivate the client first.",
          code: "CLIENT_INACTIVE",
        });
      }
    }

    const invoice = await prisma.$transaction(async (tx) => {
      const invoiceNumber = await nextDraftInvoiceNumber(user.companyId, tx);
      const inv = await tx.invoice.create({
        data: {
          companyId: user.companyId,
          clientId: clientIdFromBody || null,
          invoiceNumber,
          issueDate,
          dueDate,
          status: "DRAFT",
          currency: company.currency,
          subtotalCents: 0,
          taxCents: 0,
          totalCents: 0,
        },
      });
      await tx.clientActivityLog.create({
        data: activityLogData({
          clientId: inv.clientId,
          companyId: user.companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          kind: "INVOICE_CREATED",
          summary: `Invoice draft ${inv.invoiceNumber} created`,
          invoiceId: inv.id,
        }),
      });
      return tx.invoice.findFirstOrThrow({
        where: { id: inv.id },
        include: {
          client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
          bankAccount: true,
          items: { orderBy: { sortOrder: "asc" } },
        },
      });
    });
    res.status(201).json(invoice);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create invoice" });
  }
});

// Update draft (items, client, bank, notes, dueDate, reorder)
router.put("/invoices/:id", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const {
      clientId,
      bankAccountId,
      internalNotes,
      dueDate,
      items,
      currency,
      tags,
      discountCents,
      shippingCents,
    } = req.body;

    const existing = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: { items: true },
    });
    if (!existing) {
      return res.status(404).json({ message: "Invoice not found" });
    }
    if (existing.status !== "DRAFT") {
      return res.status(400).json({ message: "Only draft invoices can be updated" });
    }

    if (clientId !== undefined && clientId) {
      const c = await prisma.client.findFirst({
        where: { id: clientId as string, companyId: user.companyId },
      });
      if (!c) {
        return res.status(404).json({ message: "Client not found" });
      }
      if (c.status === "INACTIVE") {
        return res.status(400).json({
          message: "Cannot assign an inactive client to an invoice. Reactivate the client first.",
          code: "CLIENT_INACTIVE",
        });
      }
    }

    const updates: any = {};
    if (clientId !== undefined) updates.clientId = clientId || null;
    if (bankAccountId !== undefined) updates.bankAccountId = bankAccountId || null;
    if (internalNotes !== undefined) updates.internalNotes = internalNotes || null;
    if (dueDate !== undefined) updates.dueDate = dueDate ? new Date(dueDate) : null;
    if (currency !== undefined) updates.currency = currency;
    if (tags !== undefined) updates.tags = typeof tags === "string" ? tags : Array.isArray(tags) ? tags.join(",") : tags;

    // Order-level discount / shipping (cents). Clamp to >= 0; fall back to existing.
    const toCents = (v: unknown, fallback: number): number => {
      if (v === undefined || v === null || v === "") return fallback;
      const n = parseInt(String(v), 10);
      return Number.isFinite(n) ? Math.max(0, n) : fallback;
    };
    const nextDiscount = toCents(discountCents, existing.discountCents);
    const nextShipping = toCents(shippingCents, existing.shippingCents);
    if (discountCents !== undefined) updates.discountCents = nextDiscount;
    if (shippingCents !== undefined) updates.shippingCents = nextShipping;

    // Recompute money whenever items, discount, or shipping change.
    const moneyChanged =
      (Array.isArray(items) && items.length >= 0) ||
      discountCents !== undefined ||
      shippingCents !== undefined;

    if (moneyChanged) {
      let subtotalCents = existing.subtotalCents;
      let taxCents = existing.taxCents;

      if (Array.isArray(items)) {
        await prisma.invoiceItem.deleteMany({ where: { invoiceId: id } });
        subtotalCents = 0;
        taxCents = 0;
        const createMany = items.map((item: any, index: number) => {
          const qty = parseFloat(item.quantity) || 1;
          const unitCents = parseInt(item.unitPriceCents, 10) || 0;
          const taxRate = parseFloat(item.taxRate) || 0;
          const lineTotalCents = Math.round(qty * unitCents);
          subtotalCents += lineTotalCents;
          taxCents += Math.round((lineTotalCents * taxRate) / 100);
          return {
            invoiceId: id,
            sortOrder: item.sortOrder ?? index,
            description: item.description || "",
            quantity: qty,
            unitPriceCents: unitCents,
            taxRate,
            lineTotalCents,
          };
        });
        if (createMany.length) {
          await prisma.invoiceItem.createMany({ data: createMany });
        }
      }

      updates.subtotalCents = subtotalCents;
      updates.taxCents = taxCents;
      // Total = subtotal − discount + shipping + tax (never below zero).
      updates.totalCents = Math.max(0, subtotalCents - nextDiscount + nextShipping + taxCents);
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: updates,
      include: {
        client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
        bankAccount: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update invoice" });
  }
});

// Reorder line items (body: { itemIds: string[] })
router.put("/invoices/:id/reorder", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const { itemIds } = req.body;
    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      return res.status(400).json({ message: "itemIds array required" });
    }

    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    if (invoice.status !== "DRAFT") {
      return res.status(400).json({ message: "Only draft invoices can be reordered" });
    }

    await Promise.all(
      itemIds.map((itemId: string, index: number) =>
        prisma.invoiceItem.updateMany({
          where: { id: itemId, invoiceId: id },
          data: { sortOrder: index },
        })
      )
    );
    const updated = await prisma.invoice.findFirst({
      where: { id },
      include: {
        client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
        bankAccount: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to reorder items" });
  }
});

// Finalize: assign real invoice number and set status to SENT
router.post("/invoices/:id/finalize", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: { client: true },
    });
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    if (invoice.status !== "DRAFT") {
      return res.status(400).json({ message: "Only draft invoices can be finalized" });
    }

    const companyId = user.companyId as string;
    if (!companyId) return res.status(400).json({ message: "companyId is required" });

    if (invoice.clientId && invoice.client) {
      if (invoice.client.status === "INACTIVE") {
        return res.status(400).json({
          message: "Cannot finalize invoices for inactive clients. Reactivate the client first.",
          code: "CLIENT_INACTIVE",
        });
      }
    }

    const invoiceNumber = await nextInvoiceNumber(companyId);
    const sentAt = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { id },
        data: {
          invoiceNumber,
          status: "SENT",
          sentAt,
        },
      });
      // Any billable items pulled onto this invoice are now billed.
      await tx.billableItem.updateMany({
        where: { invoiceId: id, status: "ADDED_TO_INVOICE" },
        data: { status: "BILLED" },
      });
      if (invoice.clientId) {
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: invoice.clientId,
            companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: "INVOICE_SENT",
            summary: `Invoice ${invoiceNumber} issued`,
            invoiceId: id,
          }),
        });
      }
      return tx.invoice.findFirstOrThrow({
        where: { id },
        include: {
          client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
          bankAccount: true,
          company: true,
          items: { orderBy: { sortOrder: "asc" } },
        },
      });
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to finalize invoice" });
  }
});

/** POST /invoices/:id/send — email the PDF to the client's billing contact. */
router.post("/invoices/:id/send", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    if (!isOpsEmailConfigured()) {
      return res.status(503).json({
        message: "Email is not configured. Set RESEND_API_KEY and EMAIL_FROM (or OPS_EMAIL_FROM).",
      });
    }

    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: {
        client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
        company: true,
      },
    });
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    if (invoice.status === "DRAFT" || invoice.status === "CANCELLED") {
      return res.status(400).json({ message: "Issue the invoice before sending it to the client." });
    }

    const contacts = invoice.client?.contacts || [];
    const billing = contacts.find((c) => c.isBillingContact && c.email?.trim())
      || contacts.find((c) => c.isPrimaryContact && c.email?.trim())
      || contacts.find((c) => c.email?.trim());
    const to = (typeof req.body?.to === "string" && req.body.to.trim()) || billing?.email?.trim();
    if (!to) {
      return res.status(400).json({ message: "No client email on file. Add a billing contact or pass { to }." });
    }

    const protocol = req.protocol;
    const host = req.get("host") || "localhost";
    const token = createDownloadToken(user.id, user.companyId);
    const pdfRes = await fetch(`${protocol}://${host}/api/invoices/${id}/pdf?token=${encodeURIComponent(token)}`);
    if (!pdfRes.ok) {
      const errBody = await pdfRes.json().catch(() => ({}));
      return res.status(500).json({ message: (errBody as any).message || "Failed to generate PDF for email" });
    }
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    const companyName = invoice.company?.name || "Kamaan";
    const subject = `Invoice ${invoice.invoiceNumber} from ${companyName}`;
    await sendOpsEmail({
      to,
      subject,
      html: `<p>Please find invoice <strong>${invoice.invoiceNumber}</strong> attached.</p><p>${companyName}</p>`,
      text: `Please find invoice ${invoice.invoiceNumber} attached.\n\n${companyName}`,
      attachments: [{ filename: `invoice-${invoice.invoiceNumber}.pdf`, content: pdfBuf, contentType: "application/pdf" }],
    });

    if (invoice.clientId) {
      await prisma.clientActivityLog.create({
        data: activityLogData({
          clientId: invoice.clientId,
          companyId: user.companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          kind: "INVOICE_SENT",
          summary: `Invoice ${invoice.invoiceNumber} emailed to ${to}`,
          invoiceId: id,
        }),
      });
    }

    res.json({ ok: true, to });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ message: err?.message || "Failed to send invoice" });
  }
});

// Mark as paid (if still DRAFT, assigns invoice number first then marks PAID)
router.post("/invoices/:id/mark-paid", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const { amountCents, method, reference } = req.body;

    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: { items: true, client: true },
    });
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    if (invoice.status === "PAID") {
      return res.status(400).json({ message: "Invoice is already paid" });
    }

    if (invoice.clientId && invoice.client) {
      if (invoice.client.status === "INACTIVE") {
        return res.status(400).json({
          message: "Cannot complete billing for inactive clients. Reactivate the client first.",
          code: "CLIENT_INACTIVE",
        });
      }
    }

    const companyId = user.companyId as string;
    if (!companyId) return res.status(400).json({ message: "companyId is required" });
    let data: any = { status: "PAID" };
    if (invoice.status === "DRAFT") {
      data.invoiceNumber = await nextInvoiceNumber(companyId);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.update({
        where: { id },
        data,
        include: {
          client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
          bankAccount: true,
          company: true,
          items: { orderBy: { sortOrder: "asc" } },
        },
      });
      const payAmount = amountCents != null ? parseInt(amountCents, 10) : inv.totalCents;
      if (payAmount > 0) {
        await tx.payment.create({
          data: {
            invoiceId: id,
            amountCents: payAmount,
            method: method || "BANK_TRANSFER",
            reference: reference || null,
          },
        });
        await tx.invoice.update({
          where: { id },
          data: { amountPaidCents: { increment: payAmount } },
        });
      }
      const finalInv = await tx.invoice.findUniqueOrThrow({ where: { id } });
      if (invoice.clientId) {
        const payMethod = String(method || "BANK_TRANSFER");
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: invoice.clientId,
            companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: "PAYMENT_RECORDED",
            summary: `Payment recorded: ${finalInv.invoiceNumber}`,
            invoiceId: id,
            metadata: {
              amountCents: payAmount,
              paymentMethod: payMethod,
            },
          }),
        });
      }
      return tx.invoice.findUnique({
        where: { id },
        include: {
          client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
          bankAccount: true,
          company: true,
          items: { orderBy: { sortOrder: "asc" } },
          payments: true,
        },
      });
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to mark invoice as paid" });
  }
});

// Record a payment of any amount (partial-aware). Status becomes PAID only when fully covered.
const PAYMENT_METHODS = ["BANK_TRANSFER", "CASH", "STRIPE", "PAYPAL", "OTHER"] as const;
router.post("/invoices/:id/payments", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const { amountCents, method, reference, paidAt } = req.body || {};

    const amount = parseInt(String(amountCents), 10);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ message: "A payment amount greater than zero is required." });
    }
    const payMethod = PAYMENT_METHODS.includes(method) ? method : "BANK_TRANSFER";

    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: { client: true },
    });
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    if (invoice.status === "CANCELLED") {
      return res.status(400).json({ message: "Cannot record a payment on a cancelled invoice." });
    }
    if (invoice.status === "PAID") {
      return res.status(400).json({ message: "Invoice is already fully paid." });
    }
    if (invoice.client) {
      if (invoice.client.status === "INACTIVE") {
        return res.status(400).json({
          message: "Cannot record payment for inactive clients. Reactivate the client first.",
          code: "CLIENT_INACTIVE",
        });
      }
    }

    const companyId = user.companyId as string;
    const updated = await prisma.$transaction(async (tx) => {
      // A draft becomes a real issued invoice the moment money is recorded against it.
      const data: any = {};
      if (invoice.status === "DRAFT") {
        data.invoiceNumber = await nextInvoiceNumber(companyId);
        data.status = "SENT";
        data.sentAt = new Date();
      }
      if (Object.keys(data).length) {
        await tx.invoice.update({ where: { id }, data });
      }
      if (invoice.status === "DRAFT") {
        await tx.billableItem.updateMany({
          where: { invoiceId: id, status: "ADDED_TO_INVOICE" },
          data: { status: "BILLED" },
        });
      }

      await tx.payment.create({
        data: {
          invoiceId: id,
          amountCents: amount,
          method: payMethod,
          reference: reference ? String(reference) : null,
          ...(paidAt ? { paidAt: new Date(paidAt) } : {}),
        },
      });
      const afterPay = await tx.invoice.update({
        where: { id },
        data: { amountPaidCents: { increment: amount } },
      });

      // Fully covered → PAID; otherwise leave issued (SENT/OVERDUE) so it shows as partially paid.
      const fullyPaid = afterPay.amountPaidCents >= afterPay.totalCents;
      if (fullyPaid && afterPay.status !== "PAID") {
        await tx.invoice.update({ where: { id }, data: { status: "PAID" } });
      }

      const finalInv = await tx.invoice.findUniqueOrThrow({ where: { id } });
      if (invoice.clientId) {
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: invoice.clientId,
            companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: fullyPaid ? "PAYMENT_RECORDED" : "PAYMENT_PARTIAL",
            summary: fullyPaid
              ? `Payment recorded — ${finalInv.invoiceNumber} fully paid`
              : `Partial payment recorded on ${finalInv.invoiceNumber}`,
            invoiceId: id,
            metadata: { amountCents: amount, paymentMethod: payMethod },
          }),
        });
      }
      return tx.invoice.findUnique({
        where: { id },
        include: {
          client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
          bankAccount: true,
          company: true,
          items: { orderBy: { sortOrder: "asc" } },
          payments: { orderBy: { paidAt: "desc" } },
        },
      });
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to record payment" });
  }
});

// Cancel (void) an invoice. Frees any attached billable items so they can be re-billed.
router.post("/invoices/:id/cancel", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    if (invoice.status === "CANCELLED") {
      return res.status(400).json({ message: "Invoice is already cancelled." });
    }
    if (invoice.status === "PAID") {
      return res.status(400).json({ message: "Paid invoices cannot be cancelled." });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.billableItem.updateMany({
        where: { invoiceId: id },
        data: { invoiceId: null, status: "UNBILLED" },
      });
      await tx.invoice.update({ where: { id }, data: { status: "CANCELLED" } });
      if (invoice.clientId) {
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: invoice.clientId,
            companyId: user.companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: "INVOICE_CANCELLED",
            summary: `Invoice ${invoice.invoiceNumber} cancelled`,
            invoiceId: id,
          }),
        });
      }
      return tx.invoice.findFirstOrThrow({
        where: { id },
        include: {
          client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
          bankAccount: true,
          items: { orderBy: { sortOrder: "asc" } },
          payments: { orderBy: { paidAt: "desc" } },
        },
      });
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to cancel invoice" });
  }
});

// Pull selected unbilled billable items onto a draft invoice as line items.
router.post("/invoices/:id/add-billable-items", ...manageInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const rawIds = (req.body || {}).itemIds;
    const itemIds = Array.isArray(rawIds)
      ? [...new Set(rawIds.filter((x): x is string => typeof x === "string" && x.length > 0))]
      : [];
    if (itemIds.length === 0) {
      return res.status(400).json({ message: "Select at least one item to add." });
    }

    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: { items: true },
    });
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    if (invoice.status !== "DRAFT") {
      return res.status(400).json({ message: "Only draft invoices can have items added." });
    }

    const billables = await prisma.billableItem.findMany({
      where: { id: { in: itemIds }, companyId: user.companyId, status: "UNBILLED", billable: true },
      include: { client: true },
    });
    if (billables.length === 0) {
      return res.status(400).json({ message: "No unbilled items were found to add." });
    }

    // All items must belong to one client; that client becomes the invoice client.
    const clientIds = [...new Set(billables.map((b) => b.clientId))];
    if (clientIds.length > 1) {
      return res.status(400).json({ message: "Selected items belong to different clients." });
    }
    const itemClientId = clientIds[0]!;
    if (invoice.clientId && invoice.clientId !== itemClientId) {
      return res.status(400).json({ message: "These items belong to a different client than the invoice." });
    }
    const client = billables[0]!.client;
    if (client.status === "INACTIVE") {
      return res.status(400).json({ message: "Cannot bill an inactive client.", code: "CLIENT_INACTIVE" });
    }

    const updated = await prisma.$transaction(async (tx) => {
      let nextSort = invoice.items.reduce((m, it) => Math.max(m, it.sortOrder + 1), invoice.items.length);
      for (const b of billables) {
        const lineTotalCents = Math.round(b.quantity * b.rateCents);
        await tx.invoiceItem.create({
          data: {
            invoiceId: id,
            sortOrder: nextSort++,
            description: b.description,
            quantity: b.quantity,
            unitPriceCents: b.rateCents,
            taxRate: 0,
            lineTotalCents,
          },
        });
      }
      await tx.billableItem.updateMany({
        where: { id: { in: billables.map((b) => b.id) } },
        data: { status: "ADDED_TO_INVOICE", invoiceId: id },
      });
      if (!invoice.clientId) {
        await tx.invoice.update({ where: { id }, data: { clientId: itemClientId } });
      }

      // Recompute money from the full item set (existing + newly added).
      const allItems = await tx.invoiceItem.findMany({ where: { invoiceId: id } });
      let subtotalCents = 0;
      let taxCents = 0;
      for (const it of allItems) {
        subtotalCents += it.lineTotalCents;
        taxCents += Math.round((it.lineTotalCents * (it.taxRate || 0)) / 100);
      }
      const totalCents = Math.max(0, subtotalCents - invoice.discountCents + invoice.shippingCents + taxCents);
      await tx.invoice.update({ where: { id }, data: { subtotalCents, taxCents, totalCents } });

      return tx.invoice.findFirstOrThrow({
        where: { id },
        include: {
          client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
          bankAccount: true,
          items: { orderBy: { sortOrder: "asc" } },
          payments: { orderBy: { paidAt: "desc" } },
        },
      });
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add billable items" });
  }
});

// PDF: authQueryToken allows ?token= so frontend can use direct GET (no CORS preflight)
router.get("/invoices/:id/pdf", authQueryToken, ...viewInvoices, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: {
        client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
        bankAccount: true,
        company: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    // Staff PDF downloads must NOT log "viewed by client" — only the portal marks viewedAt.

    const fmt = (cents: number) =>
      (cents / 100).toLocaleString(invoice.currency === "USD" ? "en-US" : "en-GB", {
        style: "currency",
        currency: invoice.currency,
      });
    // Prisma include types may not narrow; use assertion for template
    const escapeHtml = (s: string) =>
      String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const inv = invoice as typeof invoice & {
      company: { name: string; logoUrl?: string | null; address?: string | null; email?: string | null; phone?: string | null; taxId?: string | null; contactPersonName?: string | null; contactPersonPosition?: string | null; signatureUrl?: string | null };
      client: any;
      bankAccount: {
        name: string;
        bankName?: string | null;
        bankAddress?: string | null;
        accountNumber?: string | null;
        accountType?: string | null;
        sortCode?: string | null;
        iban?: string | null;
        routingNumber?: string | null;
        swiftCode?: string | null;
        transferType?: string | null;
        beneficiaryName?: string | null;
      } | null;
      items: Array<{ description: string; quantity: number; unitPriceCents: number; lineTotalCents: number }>;
    };
    const company = inv.company;
    const client = inv.client;
    const bank = inv.bankAccount;
    const isDraft = invoice.status === "DRAFT";
    const displayInvoiceNo = invoice.invoiceNumber;
    const issueDateStr = new Date(invoice.issueDate).toLocaleDateString("en-GB", { day: "numeric", month: "numeric", year: "2-digit" });

    const host = req.get("host") || "localhost:4000";
    const absAsset = (u: string | null | undefined): string => {
      if (!u) return "";
      const s = String(u).trim();
      if (!s) return "";
      // Self-contained (e.g. "data:image/svg+xml;base64,...") — used as-is, never rewritten.
      if (/^https?:\/\//i.test(s) || /^data:/i.test(s)) return s;
      const path = s.startsWith("/") ? s : `/${s}`;
      return `${req.protocol}//${host}${path}`;
    };
    const logoSrc = absAsset(company.logoUrl);
    const signatureSrc = absAsset(company.signatureUrl);

    const clientToHtml = () => {
      if (!client) return "<p class=\"muted\">—</p>";
      const contacts = (client.contacts || []) as Array<{
        firstName: string;
        lastName: string;
        email: string;
        phone?: string | null;
        mobile?: string | null;
        isPrimaryContact: boolean;
        isBillingContact: boolean;
      }>;
      const primary = contacts.find((x) => x.isPrimaryContact) || contacts[0];
      const billingEmails = contacts.filter((x) => x.isBillingContact).map((x) => x.email);
      const emailLine =
        billingEmails.length > 0 ? billingEmails.join(", ") : primary?.email || "—";
      const addrParts = [client.billingStreet, client.billingCity, client.billingPostalCode, client.billingCountry].filter(
        (x) => x && String(x).trim() !== ""
      );
      const addr = addrParts.join(", ");
      const phone = primary?.phone || primary?.mobile || "";
      return `
      <p class="client-name">${escapeHtml(client.displayName || "")}</p>
      ${phone ? `<p class="client-line">${escapeHtml(phone)}</p>` : ""}
      ${emailLine && emailLine !== "—" ? `<p class="client-line">${escapeHtml(emailLine)}</p>` : ""}
      ${addr ? `<p class="client-line">${escapeHtml(addr)}</p>` : ""}
      ${client.clientNumber ? `<p class="client-line client-id">Client ID: ${escapeHtml(client.clientNumber)}</p>` : ""}
      `;
    };

    const itemsList = inv.items || [];
    const rowCount = Math.max(7, itemsList.length);
    const itemRows: string[] = [];
    for (let i = 0; i < rowCount; i++) {
      const item = itemsList[i] as { description: string; quantity: number; unitPriceCents: number; lineTotalCents: number } | undefined;
      const rowClass = i % 2 === 0 ? "row-a" : "row-b";
      if (item) {
        itemRows.push(`<tr class="${rowClass}">
          <td>${i + 1}</td>
          <td>${escapeHtml(item.description)}</td>
          <td class="num">${item.quantity}</td>
          <td class="num">${fmt(item.unitPriceCents)}</td>
          <td class="num">${fmt(item.lineTotalCents)}</td>
        </tr>`);
      } else {
        itemRows.push(`<tr class="${rowClass} row-empty"><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>`);
      }
    }

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Invoice ${escapeHtml(displayInvoiceNo)}</title>
  <style>
    * { box-sizing: border-box; }
    :root {
      --accent: #0a2a6d;
      --accent-deep: #082153;
      --bg: #ffffff;
      --row-a: #ffffff;
      --row-b: #eef1f8;
      --text: #1a1a1a;
      --muted: #5c6b7a;
      --border: #dfe3ea;
      --font-heading: Georgia, 'Times New Roman', serif;
    }
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      font-size: 11px;
      line-height: 1.35;
      margin: 0;
      padding: 34px 16px 40px;
      color: var(--text);
      background: var(--bg);
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet { max-width: 210mm; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
    .brand { display: flex; align-items: flex-start; gap: 10px; }
    .brand .logo { max-height: 48px; max-width: 120px; object-fit: contain; }
    .brand h1 { margin: 0; font-size: 15px; font-weight: 700; color: var(--accent); letter-spacing: 0.04em; }
    .brand .co-details { margin: 3px 0 0; font-size: 9.5px; color: var(--muted); line-height: 1.4; }
    .title-block { text-align: right; }
    .title-block .inv-word { font-family: var(--font-heading); font-size: 24px; font-weight: 700; font-style: italic; color: var(--accent); margin: 0; line-height: 1.1; }
    .title-block .co-sub { margin: 4px 0 0; font-size: 11px; color: var(--text); font-weight: 600; }
    .rule { height: 1px; background: var(--border); margin: 12px 0 14px; }
    .two-col { display: flex; justify-content: space-between; gap: 20px; margin-bottom: 14px; }
    .invoice-to-side { flex: 1; }
    .invoice-to-side .label { font-family: var(--font-heading); font-weight: 700; color: var(--accent); margin-bottom: 6px; font-size: 12px; }
    .client-name { font-weight: 700; font-size: 12px; margin: 0 0 6px; }
    .client-line { margin: 2px 0; font-size: 10px; color: var(--text); }
    .client-line.client-id { color: var(--muted); font-size: 9px; margin-top: 6px; }
    .muted { color: var(--muted); }
    .meta-side { text-align: right; min-width: 160px; }
    .meta-side p { margin: 4px 0; font-size: 11px; }
    .meta-side strong { color: var(--text); }
    table.items { width: 100%; border-collapse: collapse; margin: 12px 0; table-layout: fixed; font-size: 10px; }
    table.items th {
      background: var(--accent) !important;
      color: #fff !important;
      padding: 8px 6px;
      font-weight: 700;
      text-align: left;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      font-size: 9px;
    }
    table.items th:nth-child(n+3), table.items td:nth-child(n+3) { text-align: right; }
    table.items td { padding: 7px 6px; border: none; vertical-align: top; }
    table.items tr.row-a { background: var(--row-a); }
    table.items tr.row-b { background: var(--row-b); }
    table.items tr.row-empty td { color: transparent; }
    table.items td.num { font-variant-numeric: tabular-nums; }
    .totals-wrap { display: flex; justify-content: flex-end; margin: 14px 0 18px; }
    .totals-card { width: 260px; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: #fbfcfe; }
    .totals-card table { width: 100%; border-collapse: collapse; font-size: 11px; }
    .totals-card td { padding: 7px 14px; font-variant-numeric: tabular-nums; }
    .totals-card tr + tr td { border-top: 1px solid var(--border); }
    .totals-card td:first-child { text-align: left; color: var(--text); }
    .totals-card td:last-child { text-align: right; font-weight: 600; }
    .totals-card tr.grand td { background: var(--accent) !important; color: #fff !important; font-weight: 800; font-size: 13px; letter-spacing: 0.02em; padding: 12px 14px; border-top: none; }
    .totals-card tr.grand td:first-child { text-transform: uppercase; font-size: 11px; }
    .pdf-footer { margin-top: 12px; padding-top: 4px; }
    .section-head { font-family: var(--font-heading); margin: 0 0 8px; font-size: 11px; color: var(--accent); font-weight: 700; }
    .payment-card { border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: #fbfcfe; margin-bottom: 14px; }
    .payment-card table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    .payment-card td { padding: 8px 14px; }
    .payment-card tr + tr td { border-top: 1px solid var(--border); }
    .payment-card td:first-child { color: var(--muted); font-weight: 600; }
    .payment-card td:last-child { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
    .footer-sep-thin { height: 1px; background: var(--border); margin: 10px 0 14px; width: 100%; }
    .footer-mid { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; margin-bottom: 16px; }
    .terms { flex: 1; min-width: 0; font-size: 9px; color: var(--muted); }
    .terms h4 { font-family: var(--font-heading); margin: 0 0 6px; font-size: 11px; color: var(--accent); font-weight: 700; }
    .terms ul { margin: 0; padding-left: 16px; }
    .terms li { margin: 2px 0; }
    .sig-col { text-align: right; width: 200px; flex-shrink: 0; min-height: 110px; }
    .sig-area { min-height: 52px; margin-bottom: 8px; display: flex; align-items: flex-end; justify-content: flex-end; }
    .sig-area img { max-height: 48px; max-width: 170px; object-fit: contain; display: block; }
    .sig-placeholder { width: 100%; min-height: 44px; border-bottom: 1px dashed #b0bec5; }
    .sig-col .name { font-weight: 700; font-size: 11px; margin: 0; color: var(--text); }
    .sig-col .role { font-size: 10px; font-weight: 700; margin: 4px 0 0; color: var(--text); }
    .contact-bar { margin-top: 4px; }
    .contact-details { display: flex; justify-content: space-between; align-items: center; font-size: 10px; font-weight: 600; color: var(--accent); padding: 0 2px; }
    .contact-details .ci { display: flex; align-items: center; gap: 6px; }
    .contact-details .ic { width: 14px; height: 14px; flex-shrink: 0; color: var(--accent); }
    .draft-watermark { position: fixed; top: 40%; left: 50%; transform: translate(-50%, -50%) rotate(-35deg); font-family: var(--font-heading); font-size: 72px; color: rgba(10, 42, 109, 0.1); font-weight: 700; pointer-events: none; z-index: 0; }
  </style>
</head>
<body>
  ${isDraft ? `<div class="draft-watermark">DRAFT</div>` : ""}
  <div class="sheet">
  <div class="header">
    <div class="brand">
      ${logoSrc ? `<img class="logo" src="${logoSrc.replace(/"/g, "&quot;")}" alt="" />` : ""}
      <div>
        <h1>${escapeHtml(company.name.toUpperCase())}</h1>
        ${company.address ? `<p class="co-details">${escapeHtml(company.address)}</p>` : ""}
        ${company.taxId ? `<p class="co-details">NTN: ${escapeHtml(company.taxId)}</p>` : ""}
      </div>
    </div>
    <div class="title-block">
      <p class="inv-word">INVOICE</p>
      <p class="co-sub">${escapeHtml(company.name)}</p>
    </div>
  </div>
  <div class="rule"></div>
  <div class="two-col">
    <div class="invoice-to-side">
      <div class="label">Invoice to:</div>
      ${clientToHtml()}
    </div>
    <div class="meta-side">
      <p><strong>Invoice no:</strong> ${escapeHtml(displayInvoiceNo)}</p>
      <p><strong>Date:</strong> ${escapeHtml(issueDateStr)}</p>
    </div>
  </div>
  <table class="items">
    <thead>
      <tr>
        <th style="width:8%">NO</th>
        <th style="width:44%">DESCRIPTION</th>
        <th style="width:12%">QTY</th>
        <th style="width:18%">PRICE</th>
        <th style="width:18%">TOTAL</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows.join("")}
    </tbody>
  </table>
  <div class="totals-wrap">
    <div class="totals-card">
      <table>
        <tr><td>Sub Total:</td><td>${fmt(invoice.subtotalCents)}</td></tr>
        ${invoice.discountCents > 0 ? `<tr><td>Discount:</td><td>-${fmt(invoice.discountCents)}</td></tr>` : ""}
        ${invoice.shippingCents > 0 ? `<tr><td>Shipping:</td><td>${fmt(invoice.shippingCents)}</td></tr>` : ""}
        <tr><td>Tax:</td><td>${fmt(invoice.taxCents)}</td></tr>
        <tr class="grand"><td>Grand total</td><td>${fmt(invoice.totalCents)}</td></tr>
      </table>
    </div>
  </div>
  <footer class="pdf-footer">
    ${
      bank
        ? `
    <div class="section-head">Payment details</div>
    <div class="payment-card">
      <table>
        ${bank.bankName ? `<tr><td>Bank name</td><td>${escapeHtml(bank.bankName)}</td></tr>` : ""}
        ${bank.bankAddress ? `<tr><td>Bank address</td><td>${escapeHtml(bank.bankAddress)}</td></tr>` : ""}
        ${bank.transferType ? `<tr><td>Transfer type</td><td>${escapeHtml(bank.transferType)}</td></tr>` : ""}
        <tr><td>Account title</td><td>${escapeHtml(bank.beneficiaryName || company.name)}</td></tr>
        ${bank.accountNumber ? `<tr><td>Account number</td><td>${escapeHtml(bank.accountNumber)}</td></tr>` : ""}
        ${bank.accountType ? `<tr><td>Account type</td><td>${escapeHtml(bank.accountType)}</td></tr>` : ""}
        ${bank.sortCode ? `<tr><td>Sort code</td><td>${escapeHtml(bank.sortCode)}</td></tr>` : ""}
        ${bank.iban ? `<tr><td>IBAN</td><td>${escapeHtml(bank.iban)}</td></tr>` : ""}
        ${bank.routingNumber ? `<tr><td>Routing (ABA)</td><td>${escapeHtml(bank.routingNumber)}</td></tr>` : ""}
        ${bank.swiftCode ? `<tr><td>SWIFT code</td><td>${escapeHtml(bank.swiftCode)}</td></tr>` : ""}
      </table>
    </div>
    <div class="footer-sep-thin"></div>
    `
        : `<p class="muted" style="margin-bottom:10px">No bank account on file.</p><div class="footer-sep-thin"></div>`
    }
    <div class="footer-mid">
      <div class="terms">
        <h4>Terms and conditions</h4>
        <ul>
          <li>Payment is due by the due date shown on this invoice${invoice.dueDate ? ` (${new Date(invoice.dueDate).toISOString().slice(0, 10)})` : ""}.</li>
          <li>Please use the bank details above when paying.</li>
          <li>Currency conversions may apply for international transfers.</li>
        </ul>
      </div>
      <div class="sig-col">
        <div class="sig-area">
          ${signatureSrc ? `<img src="${signatureSrc.replace(/"/g, "&quot;")}" alt="Signature" />` : `<div class="sig-placeholder" title="Authorized signatory"></div>`}
        </div>
        ${company.contactPersonName ? `<p class="name">${escapeHtml(company.contactPersonName)}</p>` : `<p class="name muted">Authorized signatory</p>`}
        ${company.contactPersonPosition ? `<p class="role">${escapeHtml(company.contactPersonPosition)}</p>` : ""}
      </div>
    </div>
    ${
      company.phone || company.email
        ? `
    <div class="rule"></div>
    <div class="contact-bar">
      <div class="contact-details">
        ${
          company.phone
            ? `<span class="ci"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>${escapeHtml(company.phone)}</span>`
            : `<span></span>`
        }
        ${
          company.email
            ? `<span class="ci"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg>${escapeHtml(company.email)}</span>`
            : `<span></span>`
        }
      </div>
    </div>
    `
        : ""
    }
  </footer>
  </div>
</body>
</html>
`;
    const browser = await getSharedBrowser();
    const page = await browser.newPage();
    try {
      await page.setContent(html, {
        waitUntil: "domcontentloaded",
        timeout: 60_000,
      });
      const pdfBuffer = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: { top: "12mm", right: "12mm", bottom: "12mm", left: "12mm" },
      });
      const safeName = (displayInvoiceNo as string).replace(/[/\\?%*:|"]/g, "-");
      const origin = req.headers.origin;
      if (origin && (origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1"))) {
        res.setHeader("Access-Control-Allow-Origin", origin);
      }
      res.setHeader("Access-Control-Expose-Headers", "Content-Disposition");
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="invoice-${safeName}.pdf"`);
      res.send(Buffer.from(pdfBuffer));
    } finally {
      await page.close().catch(() => {});
    }
  } catch (err) {
    const body = pdfFailureResponse(err);
    res.status(500).json(body);
  }
});

export default router;
