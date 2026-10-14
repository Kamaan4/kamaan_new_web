import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/deals", ...guardArea(["crm.view"], ["crm.manage"]));

const ALLOWED_STAGES = ["Lead", "Qualified", "Proposal Sent", "Negotiation", "Won", "Lost"];
const DEFAULT_BOARD_KEY = "Sales::Kanban Board";

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function asInt(v: unknown): number {
  const n = typeof v === "number" ? v : parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? n : 0;
}

/** Shape a Deal row for the frontend kanban card (dealDate is exposed as createdAt). */
function serialize(d: {
  id: string;
  clientName: string;
  clientId: string | null;
  dealValue: number;
  contactName: string;
  daysInStage: number;
  assignedUser: string;
  tag: string;
  dealDate: string;
  stage: string;
}) {
  return {
    id: d.id,
    clientName: d.clientName,
    clientId: d.clientId ?? undefined,
    dealValue: d.dealValue,
    contactName: d.contactName,
    daysInStage: d.daysInStage,
    assignedUser: d.assignedUser,
    tag: d.tag,
    createdAt: d.dealDate,
    stage: d.stage,
  };
}

/** Resolve and validate a client id that must belong to the caller's company. */
async function resolveClientId(companyId: string, raw: unknown): Promise<string | null> {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const client = await prisma.client.findFirst({
    where: { id: raw.trim(), companyId },
    select: { id: true },
  });
  return client ? client.id : null;
}

router.get("/deals", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const boardKey = typeof req.query.boardKey === "string" ? req.query.boardKey : "";
    const rows = await prisma.deal.findMany({
      where: { companyId: user.companyId, ...(boardKey ? { boardKey } : {}) },
      orderBy: { createdAt: "desc" },
    });
    res.json(rows.map(serialize));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list deals" });
  }
});

/**
 * Stale-lead nudge: open deals that haven't been touched in `days` days.
 * "Touched" = the card's updatedAt (stage move, edit, or a fresh website
 * enquiry all bump it). Sorted oldest-first so the coldest surface first.
 */
router.get("/deals/stale", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const daysRaw = asInt(req.query.days);
    const days = daysRaw > 0 ? daysRaw : 3;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const rows = await prisma.deal.findMany({
      where: {
        companyId: user.companyId,
        stage: { in: ["Lead", "Qualified", "Proposal Sent", "Negotiation"] },
        updatedAt: { lt: cutoff },
      },
      orderBy: { updatedAt: "asc" },
    });

    res.json(
      rows.map((d) => ({
        ...serialize(d),
        lastTouchedAt: d.updatedAt.toISOString(),
        daysSinceTouched: Math.floor((Date.now() - d.updatedAt.getTime()) / (24 * 60 * 60 * 1000)),
      })),
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list stale deals" });
  }
});

router.post("/deals", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};

    let clientId: string | null = null;
    if (typeof body.clientId === "string" && body.clientId.trim()) {
      clientId = await resolveClientId(user.companyId, body.clientId);
      if (!clientId) return res.status(404).json({ message: "Client not found" });
    }

    const stage = ALLOWED_STAGES.includes(body.stage) ? body.stage : "Lead";
    const created = await prisma.deal.create({
      data: {
        companyId: user.companyId,
        boardKey: asString(body.boardKey).trim() || DEFAULT_BOARD_KEY,
        clientName: asString(body.clientName).trim(),
        stage,
        dealValue: asInt(body.dealValue),
        contactName: asString(body.contactName).trim(),
        daysInStage: asInt(body.daysInStage),
        assignedUser: asString(body.assignedUser).trim(),
        tag: asString(body.tag).trim(),
        dealDate: asString(body.createdAt ?? body.dealDate).trim(),
        clientId,
      },
    });
    res.status(201).json(serialize(created));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create deal" });
  }
});

router.patch("/deals/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const existing = await prisma.deal.findFirst({
      where: { id, companyId: user.companyId },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ message: "Deal not found" });

    const body = req.body || {};
    const data: Record<string, unknown> = {};
    if (typeof body.clientName === "string") data.clientName = body.clientName.trim();
    if (typeof body.stage === "string" && ALLOWED_STAGES.includes(body.stage)) data.stage = body.stage;
    if (body.dealValue !== undefined) data.dealValue = asInt(body.dealValue);
    if (typeof body.contactName === "string") data.contactName = body.contactName.trim();
    if (body.daysInStage !== undefined) data.daysInStage = asInt(body.daysInStage);
    if (typeof body.assignedUser === "string") data.assignedUser = body.assignedUser.trim();
    if (typeof body.tag === "string") data.tag = body.tag.trim();
    if (typeof body.createdAt === "string") data.dealDate = body.createdAt.trim();
    if (typeof body.dealDate === "string") data.dealDate = body.dealDate.trim();
    if (body.clientId !== undefined) {
      if (body.clientId === null || body.clientId === "") {
        data.clientId = null;
      } else {
        const cid = await resolveClientId(user.companyId, body.clientId);
        if (!cid) return res.status(404).json({ message: "Client not found" });
        data.clientId = cid;
      }
    }

    const updated = await prisma.deal.update({ where: { id }, data });
    res.json(serialize(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update deal" });
  }
});

router.delete("/deals/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const existing = await prisma.deal.findFirst({
      where: { id, companyId: user.companyId },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ message: "Deal not found" });

    await prisma.deal.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete deal" });
  }
});

export default router;
