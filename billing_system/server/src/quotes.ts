import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { activityLogData } from "./client-activity";
import type { QuoteStatus } from "@prisma/client";

const router = Router();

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
    });
    if (!existing) {
      return res.status(404).json({ message: "Quote not found" });
    }

    const data: { title?: string; status?: QuoteStatus; totalCents?: number } = {};
    if (body.title !== undefined) data.title = String(body.title).trim();
    if (body.status !== undefined && ["DRAFT", "SENT", "ACCEPTED", "DECLINED", "EXPIRED"].includes(body.status)) {
      data.status = body.status as QuoteStatus;
    }
    if (body.totalCents !== undefined) {
      data.totalCents = Math.max(0, parseInt(String(body.totalCents), 10) || 0);
    }

    const prevStatus = existing.status;

    const quote = await prisma.$transaction(async (tx) => {
      const q = await tx.quote.update({
        where: { id },
        data,
        include: {
          client: { include: { contacts: { orderBy: { createdAt: "asc" } } } },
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

export default router;
