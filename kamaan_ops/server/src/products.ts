import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";

const router = Router();
const viewProducts = [requireAuth, attachPermissions, requirePermission("products.view")] as const;
const manageProducts = [requireAuth, attachPermissions, requirePermission("products.manage")] as const;

// List all products for the company
router.get("/products", ...viewProducts, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { active } = req.query;

    const where: any = {
      companyId: user.companyId,
    };

    if (active !== undefined) {
      where.isActive = active === "true";
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch products" });
  }
});

// Create product
router.post("/products", ...manageProducts, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { name, description, rateCents, category, isActive = true } = req.body;

    if (!name || !rateCents || !category) {
      return res.status(400).json({ message: "name, rateCents, and category are required" });
    }

    const product = await prisma.product.create({
      data: {
        name,
        description,
        rateCents: parseInt(rateCents),
        category,
        isActive,
        companyId: user.companyId as string,
      },
    });

    res.status(201).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create product" });
  }
});

// Update product
router.put("/products/:productId", ...manageProducts, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { productId } = req.params;
    const { name, description, rateCents, category, isActive } = req.body;

    if (!productId) {
      return res.status(400).json({ message: "productId is required" });
    }

    const product = await prisma.product.findFirst({
      where: {
        id: productId as string,
        companyId: user.companyId,
      },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const updated = await prisma.product.update({
      where: { id: productId as string },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(rateCents !== undefined && { rateCents: parseInt(rateCents) }),
        ...(category && { category }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update product" });
  }
});

// Delete product
router.delete("/products/:productId", ...manageProducts, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const { productId } = req.params;

    if (!productId) {
      return res.status(400).json({ message: "productId is required" });
    }

    const product = await prisma.product.findFirst({
      where: {
        id: productId as string,
        companyId: user.companyId,
      },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    await prisma.product.delete({
      where: { id: productId as string },
    });

    res.json({ message: "Product deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete product" });
  }
});

export default router;

