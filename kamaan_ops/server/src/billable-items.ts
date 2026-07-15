import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";

const router = Router();
const viewClients = [requireAuth, attachPermissions, requirePermission("clients.view")] as const;
const manageBillables = [requireAuth, attachPermissions, requirePermission("clients.billable_items")] as const;

// List billable items for a client (with optional filters)
router.get("/clients/:clientId/billable-items", ...viewClients, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { clientId } = req.params;

    if (!clientId) {
      return res.status(400).json({ message: "clientId is required" });
    }

    const { status, category, startDate, endDate } = req.query;

    const where: any = {
      clientId: clientId as string,
      companyId: user.companyId,
    };

    if (status) {
      where.status = status;
    }

    if (category) {
      where.category = category;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.date.lte = new Date(endDate as string);
      }
    }

    const items = await prisma.billableItem.findMany({
      where,
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
          },
        },
      },
      orderBy: { date: "desc" },
    });

    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch billable items" });
  }
});

/**
 * POST /clients/:clientId/billable-items/from-time
 * Pull unbilled tracked hours (billable TaskTimeEntry on this client's projects)
 * into UNBILLED billable items. Body: { entryIds?: string[], rateCents?: number }
 */
router.post("/clients/:clientId/billable-items/from-time", ...manageBillables, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const clientId = String(req.params.clientId || "").trim();
    if (!clientId) return res.status(400).json({ message: "clientId is required" });

    const client = await prisma.client.findFirst({
      where: { id: clientId, companyId: user.companyId },
      include: {
        billingPlans: {
          where: { isActive: true, type: "HOURLY" },
          orderBy: { updatedAt: "desc" },
          take: 1,
        },
      },
    });
    if (!client) return res.status(404).json({ message: "Client not found" });

    const projects = await prisma.project.findMany({
      where: { companyId: user.companyId, clientId },
      select: { id: true },
    });
    const projectIds = projects.map((p) => p.id);
    if (!projectIds.length) {
      return res.json({ created: [], message: "No projects for this client" });
    }

    const rawIds = Array.isArray(req.body?.entryIds) ? req.body.entryIds.filter((x: unknown) => typeof x === "string") : null;
    const rateOverride =
      req.body?.rateCents !== undefined && req.body?.rateCents !== null
        ? Number.parseInt(String(req.body.rateCents), 10)
        : null;
    const defaultRate = client.billingPlans[0]?.rateCents ?? rateOverride ?? 0;
    const rateCents = Number.isFinite(rateOverride) && (rateOverride as number) > 0 ? (rateOverride as number) : defaultRate;
    if (!rateCents || rateCents <= 0) {
      return res.status(400).json({
        message: "Set an hourly rate on the client's hourly billing plan, or pass rateCents.",
      });
    }

    const entries = await prisma.taskTimeEntry.findMany({
      where: {
        companyId: user.companyId,
        billable: true,
        endedAt: { not: null },
        durationSeconds: { gt: 0 },
        task: { projectId: { in: projectIds } },
        ...(rawIds?.length ? { id: { in: rawIds } } : {}),
        // Skip entries already pulled (note starts with [billed-entry:id])
        NOT: { note: { startsWith: "[billed-entry:" } },
      },
      include: { task: { select: { title: true } } },
      orderBy: { endedAt: "asc" },
      take: 200,
    });

    // Also skip if note already marks as pulled
    const fresh = entries.filter((e) => !(e.note || "").includes("[billed-entry:"));

    const created = [];
    for (const e of fresh) {
      const hours = Math.round(((e.durationSeconds || 0) / 3600) * 100) / 100;
      if (hours <= 0) continue;
      const item = await prisma.billableItem.create({
        data: {
          date: e.endedAt || e.startedAt,
          description: `Time: ${e.task?.title || "Task"} (${hours}h)`,
          quantity: hours,
          rateCents,
          category: "EXTRA_WORK",
          billable: true,
          status: "UNBILLED",
          clientId,
          companyId: user.companyId,
        },
      });
      await prisma.taskTimeEntry.update({
        where: { id: e.id },
        data: { note: `${e.note || ""}\n[billed-entry:${item.id}]`.trim() },
      });
      created.push(item);
    }

    res.status(201).json({ created, count: created.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to import time entries" });
  }
});

// Create billable item
router.post("/clients/:clientId/billable-items", ...manageBillables, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { clientId } = req.params;

    if (!clientId) {
      return res.status(400).json({ message: "clientId is required" });
    }

    const {
      date,
      description,
      quantity,
      rateCents,
      category,
      billable = true,
      status = "UNBILLED",
    } = req.body;

    if (!date || !description || !category) {
      return res.status(400).json({ message: "date, description, and category are required" });
    }

    if (category !== "EXPENSE" && (!quantity || !rateCents)) {
      return res.status(400).json({ message: "quantity and rateCents are required for non-expense items" });
    }

    // Validate that client belongs to the company
    const client = await prisma.client.findFirst({
      where: {
        id: clientId as string,
        companyId: user.companyId,
      },
    });

    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }
    if (client.status === "INACTIVE") {
      return res.status(400).json({
        message: "Cannot create billable items for inactive clients. Reactivate the client first.",
        code: "CLIENT_INACTIVE",
      });
    }

    const qty = parseFloat(quantity) || 1;
    const rate = parseInt(rateCents) || 0;
    const lineTotal = Math.round(qty * rate);

    const item = await prisma.billableItem.create({
      data: {
        date: new Date(date),
        description,
        quantity: qty,
        rateCents: rate,
        category,
        billable,
        status,
        clientId: clientId as string,
        companyId: user.companyId as string,
      },
    });

    res.status(201).json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create billable item" });
  }
});

// Update billable item
router.put("/billable-items/:itemId", ...manageBillables, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { itemId } = req.params;

    if (!itemId) {
      return res.status(400).json({ message: "itemId is required" });
    }

    const {
      date,
      description,
      quantity,
      rateCents,
      category,
      billable,
      status,
    } = req.body;

    const item = await prisma.billableItem.findFirst({
      where: {
        id: itemId as string,
        companyId: user.companyId,
      },
    });

    if (!item) {
      return res.status(404).json({ message: "Billable item not found" });
    }

    // Don't allow editing if already billed
    if (item.status === "BILLED") {
      return res.status(400).json({ message: "Cannot edit billed items" });
    }

    const qty = quantity !== undefined ? parseFloat(quantity) : item.quantity;
    const rate = rateCents !== undefined ? parseInt(rateCents) : item.rateCents;
    const lineTotal = Math.round(qty * rate);

    const updated = await prisma.billableItem.update({
      where: { id: itemId as string },
      data: {
        ...(date && { date: new Date(date) }),
        ...(description !== undefined && { description }),
        ...(quantity !== undefined && { quantity: qty }),
        ...(rateCents !== undefined && { rateCents: rate }),
        ...(category && { category }),
        ...(billable !== undefined && { billable }),
        ...(status && { status }),
      },
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update billable item" });
  }
});

// Delete billable item
router.delete("/billable-items/:itemId", ...manageBillables, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { itemId } = req.params;

    if (!itemId) {
      return res.status(400).json({ message: "itemId is required" });
    }

    const item = await prisma.billableItem.findFirst({
      where: {
        id: itemId as string,
        companyId: user.companyId,
      },
    });

    if (!item) {
      return res.status(404).json({ message: "Billable item not found" });
    }

    // Don't allow deleting if already billed
    if (item.status === "BILLED") {
      return res.status(400).json({ message: "Cannot delete billed items" });
    }

    await prisma.billableItem.delete({
      where: { id: itemId as string },
    });

    res.json({ message: "Billable item deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete billable item" });
  }
});

export default router;

