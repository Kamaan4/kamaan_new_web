import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";

const router = Router();

// List billing plans for a client
router.get("/clients/:clientId/billing-plans", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { clientId } = req.params;

    if (!clientId) {
      return res.status(400).json({ message: "clientId is required" });
    }

    const plans = await prisma.clientBillingPlan.findMany({
      where: {
        clientId: clientId as string,
        companyId: user.companyId,
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(plans);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch billing plans" });
  }
});

// Create billing plan for a client
router.post("/clients/:clientId/billing-plans", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { clientId } = req.params;

    if (!clientId) {
      return res.status(400).json({ message: "clientId is required" });
    }

    const {
      type,
      amountCents,
      rateCents,
      startDate,
      frequency,
      scopeText,
      overageRules,
      isActive = true,
    } = req.body;

    if (!type || !startDate || !frequency) {
      return res.status(400).json({ message: "type, startDate, and frequency are required" });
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
        message: "Cannot create billing plans for inactive clients. Reactivate the client first.",
        code: "CLIENT_INACTIVE",
      });
    }

    const plan = await prisma.clientBillingPlan.create({
      data: {
        type,
        amountCents: amountCents ? parseInt(amountCents) : null,
        rateCents: rateCents ? parseInt(rateCents) : null,
        startDate: new Date(startDate),
        frequency,
        scopeText,
        overageRules,
        isActive,
        clientId: clientId as string,
        companyId: user.companyId,
      },
    });

    res.status(201).json(plan);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create billing plan" });
  }
});

// Update billing plan
router.put("/billing-plans/:planId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { planId } = req.params;

    if (!planId) {
      return res.status(400).json({ message: "planId is required" });
    }

    const {
      type,
      amountCents,
      rateCents,
      startDate,
      frequency,
      scopeText,
      overageRules,
      isActive,
    } = req.body;

    const plan = await prisma.clientBillingPlan.findFirst({
      where: {
        id: planId as string,
        companyId: user.companyId,
      },
    });

    if (!plan) {
      return res.status(404).json({ message: "Billing plan not found" });
    }

    const updated = await prisma.clientBillingPlan.update({
      where: { id: planId as string },
      data: {
        ...(type && { type }),
        ...(amountCents !== undefined && { amountCents: amountCents ? parseInt(amountCents) : null }),
        ...(rateCents !== undefined && { rateCents: rateCents ? parseInt(rateCents) : null }),
        ...(startDate && { startDate: new Date(startDate) }),
        ...(frequency && { frequency }),
        ...(scopeText !== undefined && { scopeText }),
        ...(overageRules !== undefined && { overageRules }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update billing plan" });
  }
});

// Delete billing plan
router.delete("/billing-plans/:planId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { planId } = req.params;

    if (!planId) {
      return res.status(400).json({ message: "planId is required" });
    }

    const plan = await prisma.clientBillingPlan.findFirst({
      where: {
        id: planId as string,
        companyId: user.companyId,
      },
    });

    if (!plan) {
      return res.status(404).json({ message: "Billing plan not found" });
    }

    await prisma.clientBillingPlan.delete({
      where: { id: planId as string },
    });

    res.json({ message: "Billing plan deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete billing plan" });
  }
});

export default router;

