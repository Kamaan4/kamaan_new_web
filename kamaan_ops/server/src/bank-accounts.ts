import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";

const router = Router();
const viewBanks = [requireAuth, attachPermissions, requirePermission("bank_accounts.view")] as const;
const manageBanks = [requireAuth, attachPermissions, requirePermission("bank_accounts.manage")] as const;

// List bank accounts for the company
router.get("/bank-accounts", ...viewBanks, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const accounts = await prisma.bankAccount.findMany({
      where: { companyId: user.companyId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
    res.json(accounts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch bank accounts" });
  }
});

// Create bank account
router.post("/bank-accounts", ...manageBanks, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const {
      name, bankName, bankAddress, accountNumber, accountType, sortCode, iban,
      routingNumber, swiftCode, transferType, beneficiaryName, isDefault,
    } = req.body;

    if (!name) {
      return res.status(400).json({ message: "name is required" });
    }

    if (isDefault) {
      await prisma.bankAccount.updateMany({
        where: { companyId: user.companyId },
        data: { isDefault: false },
      });
    }

    const account = await prisma.bankAccount.create({
      data: {
        name,
        bankName: bankName || null,
        bankAddress: bankAddress || null,
        accountNumber: accountNumber || null,
        accountType: accountType || null,
        sortCode: sortCode || null,
        iban: iban || null,
        routingNumber: routingNumber || null,
        swiftCode: swiftCode || null,
        transferType: transferType || null,
        beneficiaryName: beneficiaryName || null,
        isDefault: !!isDefault,
        companyId: user.companyId,
      },
    });

    res.status(201).json(account);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create bank account" });
  }
});

// Update bank account
router.put("/bank-accounts/:id", ...manageBanks, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const {
      name, bankName, bankAddress, accountNumber, accountType, sortCode, iban,
      routingNumber, swiftCode, transferType, beneficiaryName, isDefault,
    } = req.body;

    const existing = await prisma.bankAccount.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) {
      return res.status(404).json({ message: "Bank account not found" });
    }

    if (isDefault) {
      await prisma.bankAccount.updateMany({
        where: { companyId: user.companyId },
        data: { isDefault: false },
      });
    }

    const updated = await prisma.bankAccount.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(bankName !== undefined && { bankName }),
        ...(bankAddress !== undefined && { bankAddress }),
        ...(accountNumber !== undefined && { accountNumber }),
        ...(accountType !== undefined && { accountType }),
        ...(sortCode !== undefined && { sortCode }),
        ...(iban !== undefined && { iban }),
        ...(routingNumber !== undefined && { routingNumber }),
        ...(swiftCode !== undefined && { swiftCode }),
        ...(transferType !== undefined && { transferType }),
        ...(beneficiaryName !== undefined && { beneficiaryName }),
        ...(isDefault !== undefined && { isDefault }),
      },
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update bank account" });
  }
});

// Delete bank account
router.delete("/bank-accounts/:id", ...manageBanks, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const existing = await prisma.bankAccount.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) {
      return res.status(404).json({ message: "Bank account not found" });
    }

    await prisma.bankAccount.delete({ where: { id } });
    res.json({ message: "Bank account deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete bank account" });
  }
});

export default router;
