import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { activityLogData } from "./client-activity";
import { nextDraftInvoiceNumber } from "./invoices";
import type { QuoteStatus } from "@prisma/client";

const router = Router();

/** Recompute money from a list of line items + order-level discount/shipping. */
function computeQuoteTotals(
  items: Array<{ quantity: number; unitPriceCents: number; taxRate: number }>,
  discountCents: number,
  shippingCents: number
) {
  let subtotalCents = 0;
  let taxCents = 0;
  for (const it of items) {
    const lineTotalCents = Math.round(it.quantity * it.unitPriceCents);
    subtotalCents += lineTotalCents;
    taxCents += Math.round((lineTotalCents * (it.taxRate || 0)) / 100);
  }
  const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents + taxCents);
  return { subtotalCents, taxCents, totalCents };
}

function normalizeQuoteItems(raw: unknown): Array<{
  sortOrder: number;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number;
  lineTotalCents: number;
}> {
  if (!Array.isArray(raw)) return [];
  return raw.map((item: any, index: number) => {
    const quantity = parseFloat(item?.quantity) || 1;
    const unitPriceCents = parseInt(item?.unitPriceCents, 10) || 0;
    const taxRate = parseFloat(item?.taxRate) || 0;
    return {
      sortOrder: item?.sortOrder ?? index,
      description: String(item?.description ?? ""),
      quantity,
      unitPriceCents,
      taxRate,
      lineTotalCents: Math.round(quantity * unitPriceCents),
    };
  });
}

function yearSuffix2(): string {
  return String(new Date().getFullYear() % 100).padStart(2, "0");
}

/** Q-26-0001 */
async function nextQuoteNumber(companyId: string): Promise<string> {
  const yy = yearSuffix2();
  const prefix = `Q-${yy}-`;
  const last = await prisma.quote.findFirst({
    where: {
      companyId,
      quoteNumber: { startsWith: prefix },
    },
    orderBy: { quoteNumber: "desc" },
  });
  let seq = 1;
  if (last) {
    const match = last.quoteNumber.match(new RegExp(`^Q-${yy}-(\\d+)$`));
    if (match?.[1]) seq = parseInt(match[1], 10) + 1;
  }
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

router.get("/quotes", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const clientId = req.query.clientId;
    const where: { companyId: string; clientId?: string } = { companyId: user.companyId };
    if (clientId && typeof clientId === "string") {
      where.clientId = clientId;
    }
    const quotes = await prisma.quote.findMany({
      where,
      include: {
        client: { select: { id: true, displayName: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    res.json(quotes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch quotes" });
  }
});

router.get("/quotes/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const quote = await prisma.quote.findFirst({
      where: { id, companyId: user.companyId },
      include: {
        client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
        items: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!quote) {
      return res.status(404).json({ message: "Quote not found" });
    }
    res.json(quote);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch quote" });
  }
});

router.post("/quotes", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const clientId = typeof body.clientId === "string" ? body.clientId : "";
    if (!clientId) {
      return res.status(400).json({ message: "clientId is required" });
    }
    const client = await prisma.client.findFirst({
      where: { id: clientId, companyId: user.companyId },
      include: { company: true },
    });
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }
    if (client.status === "INACTIVE") {
      return res.status(400).json({
        message: "Cannot create a quote for an inactive client. Reactivate the client first.",
        code: "CLIENT_INACTIVE",
      });
    }
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const quoteNumber = await nextQuoteNumber(user.companyId);
    const currency = client.defaultCurrency || client.company.currency;

    const quote = await prisma.$transaction(async (tx) => {
      const q = await tx.quote.create({
        data: {
          companyId: user.companyId,
          clientId,
          quoteNumber,
          title: title || "Quote",
          currency,
          status: "DRAFT",
          totalCents: 0,
        },
      });
      await tx.clientActivityLog.create({
        data: activityLogData({
          clientId,
          companyId: user.companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          kind: "QUOTE_CREATED",
          summary: `Quote ${quoteNumber} created`,
          quoteId: q.id,
        }),
      });
      return q;
    });

    const full = await prisma.quote.findFirst({
      where: { id: quote.id },
      include: {
        client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
      },
    });
    res.status(201).json(full);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create quote" });
  }
});

router.patch("/quotes/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const body = req.body || {};

    const existing = await prisma.quote.findFirst({
      where: { id, companyId: user.companyId },
      include: { items: true },
    });
    if (!existing) {
      return res.status(404).json({ message: "Quote not found" });
    }

    const data: {
      title?: string;
      status?: QuoteStatus;
      currency?: string;
      internalNotes?: string | null;
      dueDate?: Date | null;
      discountCents?: number;
      shippingCents?: number;
      subtotalCents?: number;
      taxCents?: number;
      totalCents?: number;
    } = {};
    if (body.title !== undefined) data.title = String(body.title).trim();
    if (body.status !== undefined && ["DRAFT", "SENT", "ACCEPTED", "DECLINED", "EXPIRED"].includes(body.status)) {
      data.status = body.status as QuoteStatus;
    }
    if (body.currency !== undefined) data.currency = String(body.currency);
    if (body.internalNotes !== undefined) data.internalNotes = body.internalNotes ? String(body.internalNotes) : null;
    if (body.dueDate !== undefined) data.dueDate = body.dueDate ? new Date(body.dueDate) : null;

    const toCents = (v: unknown, fallback: number): number => {
      if (v === undefined || v === null || v === "") return fallback;
      const n = parseInt(String(v), 10);
      return Number.isFinite(n) ? Math.max(0, n) : fallback;
    };
    const nextDiscount = toCents(body.discountCents, existing.discountCents);
    const nextShipping = toCents(body.shippingCents, existing.shippingCents);
    if (body.discountCents !== undefined) data.discountCents = nextDiscount;
    if (body.shippingCents !== undefined) data.shippingCents = nextShipping;

    const hasItems = Array.isArray(body.items);
    const moneyChanged = hasItems || body.discountCents !== undefined || body.shippingCents !== undefined;
    const newItems = hasItems ? normalizeQuoteItems(body.items) : [];

    if (moneyChanged) {
      const itemsForTotals = hasItems
        ? newItems
        : existing.items.map((it) => ({ quantity: it.quantity, unitPriceCents: it.unitPriceCents, taxRate: it.taxRate }));
      const totals = computeQuoteTotals(itemsForTotals, nextDiscount, nextShipping);
      data.subtotalCents = totals.subtotalCents;
      data.taxCents = totals.taxCents;
      data.totalCents = totals.totalCents;
    } else if (body.totalCents !== undefined) {
      // Legacy: allow a raw total when no line items are supplied.
      data.totalCents = Math.max(0, parseInt(String(body.totalCents), 10) || 0);
    }

    const prevStatus = existing.status;

    const quote = await prisma.$transaction(async (tx) => {
      if (hasItems) {
        await tx.quoteItem.deleteMany({ where: { quoteId: id } });
        if (newItems.length) {
          await tx.quoteItem.createMany({ data: newItems.map((it) => ({ ...it, quoteId: id })) });
        }
      }
      const q = await tx.quote.update({
        where: { id },
        data,
        include: {
          client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
          items: { orderBy: { sortOrder: "asc" } },
        },
      });

      if (body.status !== undefined && q.status !== prevStatus) {
        const sentToRaw = (body as { sentToEmail?: string; sentTo?: string }).sentToEmail ?? (body as { sentTo?: string }).sentTo;
        const sentTo = typeof sentToRaw === "string" && sentToRaw.trim() ? sentToRaw.trim() : null;
        let kind: string | null = null;
        let summary = "";
        let metadata: Record<string, string> | undefined;
        if (q.status === "SENT") {
          kind = "QUOTE_SENT";
          summary = sentTo ? `Quote ${q.quoteNumber} sent to ${sentTo}` : `Quote ${q.quoteNumber} sent`;
          if (sentTo) metadata = { sentTo };
        } else if (q.status === "ACCEPTED") {
          kind = "QUOTE_ACCEPTED";
          summary = `Quote ${q.quoteNumber} accepted`;
        } else if (q.status === "DECLINED") {
          kind = "QUOTE_REJECTED";
          summary = `Quote ${q.quoteNumber} rejected`;
        } else if (q.status === "EXPIRED") {
          kind = "QUOTE_EXPIRED";
          summary = `Quote ${q.quoteNumber} expired`;
        }
        if (kind) {
          await tx.clientActivityLog.create({
            data: activityLogData({
              clientId: q.clientId,
              companyId: user.companyId,
              userId: user.id,
              userEmail: user.email ?? null,
              kind,
              summary,
              quoteId: q.id,
              metadata: metadata ?? null,
            }),
          });
        }
      }

      return q;
    });
    res.json(quote);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update quote" });
  }
});

// Convert a quote into a new draft invoice (copies client, currency, line items, discount/shipping/tax).
router.post("/quotes/:id/convert-to-invoice", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const activateClient = Boolean((req.body as any)?.activateClient);

    const quote = await prisma.quote.findFirst({
      where: { id, companyId: user.companyId },
      include: { items: { orderBy: { sortOrder: "asc" } }, client: true },
    });
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    if (quote.convertedInvoiceId) {
      const existingInvoice = await prisma.invoice.findFirst({
        where: { id: quote.convertedInvoiceId, companyId: user.companyId },
      });
      if (existingInvoice) {
        return res.status(400).json({
          message: `This quote was already turned into invoice ${existingInvoice.invoiceNumber}.`,
          code: "QUOTE_ALREADY_CONVERTED",
          invoiceId: existingInvoice.id,
        });
      }
    }

    if (!quote.client) {
      return res.status(400).json({ message: "Add a client to the quote before converting it." });
    }
    if (quote.client.status === "INACTIVE") {
      return res.status(400).json({
        message: "Cannot convert a quote for an inactive client. Reactivate the client first.",
        code: "CLIENT_INACTIVE",
      });
    }
    if (quote.client.status === "PROSPECT" && !activateClient) {
      return res.status(400).json({
        message: "This client is a prospect. Activate the client to turn the quote into an invoice.",
        code: "CLIENT_NEEDS_ACTIVATION",
      });
    }

    const companyId = user.companyId as string;
    const issueDate = new Date();
    const dueDate = quote.dueDate ?? new Date(new Date(issueDate).setDate(issueDate.getDate() + 30));

    const invoice = await prisma.$transaction(async (tx) => {
      if (quote.client!.status === "PROSPECT" && activateClient) {
        await tx.client.update({ where: { id: quote.clientId }, data: { status: "ACTIVE" } });
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: quote.clientId,
            companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: "CLIENT_STATUS_CHANGED",
            fromStatus: "PROSPECT",
            toStatus: "ACTIVE",
            summary: "Status changed (PROSPECT → ACTIVE)",
          }),
        });
      }

      const invoiceNumber = await nextDraftInvoiceNumber(companyId, tx);
      const inv = await tx.invoice.create({
        data: {
          companyId,
          clientId: quote.clientId,
          invoiceNumber,
          issueDate,
          dueDate,
          status: "DRAFT",
          currency: quote.currency,
          subtotalCents: quote.subtotalCents,
          discountCents: quote.discountCents,
          shippingCents: quote.shippingCents,
          taxCents: quote.taxCents,
          totalCents: quote.totalCents,
          internalNotes: quote.internalNotes,
        },
      });
      if (quote.items.length) {
        await tx.invoiceItem.createMany({
          data: quote.items.map((it) => ({
            invoiceId: inv.id,
            sortOrder: it.sortOrder,
            description: it.description,
            quantity: it.quantity,
            unitPriceCents: it.unitPriceCents,
            taxRate: it.taxRate,
            lineTotalCents: it.lineTotalCents,
          })),
        });
      }

      await tx.quote.update({
        where: { id },
        data: { convertedInvoiceId: inv.id, status: "ACCEPTED" },
      });

      await tx.clientActivityLog.create({
        data: activityLogData({
          clientId: quote.clientId,
          companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          kind: "QUOTE_ACCEPTED",
          summary: `Quote ${quote.quoteNumber} converted to invoice ${invoiceNumber}`,
          quoteId: id,
          invoiceId: inv.id,
        }),
      });
      await tx.clientActivityLog.create({
        data: activityLogData({
          clientId: quote.clientId,
          companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          kind: "INVOICE_CREATED",
          summary: `Invoice draft ${invoiceNumber} created from quote ${quote.quoteNumber}`,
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
    res.status(500).json({ message: "Failed to convert quote to invoice" });
  }
});

export default router;
