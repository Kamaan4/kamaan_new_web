import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";

const router = Router();

// List billable items for a client (with optional filters)
router.get("/clients/:clientId/billable-items", requireAuth, async (req: Request, res: Response) => {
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

// Create billable item
router.post("/clients/:clientId/billable-items", requireAuth, async (req: Request, res: Response) => {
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
router.put("/billable-items/:itemId", requireAuth, async (req: Request, res: Response) => {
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
router.delete("/billable-items/:itemId", requireAuth, async (req: Request, res: Response) => {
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

