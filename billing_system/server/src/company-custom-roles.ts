import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth, type AuthRequest } from "./auth";
import { ALL_PERMISSION_KEYS, PERMISSION_CATALOG } from "./permission-catalog";

const router = Router();

function isAdminOrOwner(role: string | undefined): boolean {
  return role === "ADMIN" || role === "OWNER";
}

router.get("/company-custom-roles/catalog", requireAuth, (req: Request, res: Response) => {
  const authUser = (req as AuthRequest).user;
  if (!isAdminOrOwner(authUser?.role)) {
    return res.status(403).json({ message: "Only Admin or Owner can manage roles" });
  }
  res.json(PERMISSION_CATALOG);
});

router.get("/company-custom-roles", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser = (req as AuthRequest).user;
    if (!isAdminOrOwner(authUser?.role)) {
      return res.status(403).json({ message: "Only Admin or Owner can manage roles" });
    }

    const roles = await prisma.companyCustomRole.findMany({
      where: { companyId: authUser!.companyId },
      include: {
        permissions: { select: { permissionKey: true } },
        _count: { select: { users: true } },
      },
      orderBy: { name: "asc" },
    });

    res.json(
      roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        permissionKeys: r.permissions.map((p) => p.permissionKey),
        userCount: r._count.users,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list roles" });
  }
});

function normalizePermissionKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const set = new Set<string>();
  for (const x of raw) {
    if (typeof x === "string" && ALL_PERMISSION_KEYS.includes(x)) {
      set.add(x);
    }
  }
  return [...set];
}

router.post("/company-custom-roles", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser = (req as AuthRequest).user;
    if (!isAdminOrOwner(authUser?.role)) {
      return res.status(403).json({ message: "Only Admin or Owner can manage roles" });
    }

    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const description =
      typeof req.body?.description === "string" ? req.body.description.trim() || null : null;
    const permissionKeys = normalizePermissionKeys(req.body?.permissionKeys);

    if (!name) {
      return res.status(400).json({ message: "name is required" });
    }

    const created = await prisma.companyCustomRole.create({
      data: {
        companyId: authUser!.companyId,
        name,
        description,
        permissions: {
          create: permissionKeys.map((permissionKey) => ({ permissionKey })),
        },
      },
      include: { permissions: { select: { permissionKey: true } } },
    });

    res.status(201).json({
      id: created.id,
      name: created.name,
      description: created.description,
      permissionKeys: created.permissions.map((p) => p.permissionKey),
    });
  } catch (err: any) {
    console.error(err);
    if (err?.code === "P2002") {
      return res.status(409).json({ message: "A role with this name already exists" });
    }
    res.status(500).json({ message: "Failed to create role" });
  }
});

router.patch("/company-custom-roles/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser = (req as AuthRequest).user;
    if (!isAdminOrOwner(authUser?.role)) {
      return res.status(403).json({ message: "Only Admin or Owner can manage roles" });
    }

    const rid = req.params.id;
    if (!rid) {
      return res.status(400).json({ message: "Role id is required" });
    }

    const role = await prisma.companyCustomRole.findFirst({
      where: { id: rid, companyId: authUser!.companyId },
    });
    if (!role) {
      return res.status(404).json({ message: "Role not found" });
    }

    const name = typeof req.body?.name === "string" ? req.body.name.trim() : undefined;
    const description =
      typeof req.body?.description === "string" ? req.body.description.trim() || null : undefined;
    const hasPermKeys = Object.prototype.hasOwnProperty.call(req.body || {}, "permissionKeys");
    const permissionKeys = hasPermKeys ? normalizePermissionKeys(req.body?.permissionKeys) : null;

    if (name === "") {
      return res.status(400).json({ message: "name cannot be empty" });
    }

    await prisma.$transaction(async (tx) => {
      if (permissionKeys) {
        await tx.companyCustomRolePermission.deleteMany({ where: { roleId: rid } });
        if (permissionKeys.length) {
          await tx.companyCustomRolePermission.createMany({
            data: permissionKeys.map((permissionKey) => ({ roleId: rid, permissionKey })),
          });
        }
      }

      await tx.companyCustomRole.update({
        where: { id: rid },
        data: {
          ...(name != null ? { name } : {}),
          ...(description !== undefined ? { description } : {}),
        },
      });
    });

    const updated = await prisma.companyCustomRole.findUniqueOrThrow({
      where: { id: rid },
      include: { permissions: { select: { permissionKey: true } } },
    });

    res.json({
      id: updated.id,
      name: updated.name,
      description: updated.description,
      permissionKeys: updated.permissions.map((p: { permissionKey: string }) => p.permissionKey),
    });
  } catch (err: any) {
    console.error(err);
    if (err?.code === "P2002") {
      return res.status(409).json({ message: "A role with this name already exists" });
    }
    res.status(500).json({ message: "Failed to update role" });
  }
});

router.delete("/company-custom-roles/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser = (req as AuthRequest).user;
    if (!isAdminOrOwner(authUser?.role)) {
      return res.status(403).json({ message: "Only Admin or Owner can manage roles" });
    }

    const rid = req.params.id;
    if (!rid) {
      return res.status(400).json({ message: "Role id is required" });
    }

    const role = await prisma.companyCustomRole.findFirst({
      where: { id: rid, companyId: authUser!.companyId },
      include: { _count: { select: { users: true } } },
    });
    if (!role) {
      return res.status(404).json({ message: "Role not found" });
    }
    if (role._count.users > 0) {
      return res.status(400).json({
        message: "Remove this role from all users before deleting it",
        userCount: role._count.users,
      });
    }

    await prisma.companyCustomRole.delete({ where: { id: rid } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete role" });
  }
});

export default router;
