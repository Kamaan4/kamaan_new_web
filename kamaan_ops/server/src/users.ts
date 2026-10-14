import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { getUserDisplayId } from "./user-display-id";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/users/colleagues", ...guardArea(["tasks.chat", "tasks.view", "projects.view"]));

function isAdminOrOwner(role: string | undefined): boolean {
  return role === "ADMIN" || role === "OWNER";
}

/** Any company member — for home sidebar / DMs (not admin-only). */
router.get("/users/colleagues", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    const users = await prisma.user.findMany({
      where: { companyId: authUser.companyId },
      select: { id: true, name: true, email: true },
      orderBy: [{ name: "asc" }, { email: "asc" }],
    });
    res.json(
      users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        displayId: getUserDisplayId(u.id),
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load colleagues" });
  }
});

router.get("/users", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    if (!isAdminOrOwner(authUser.role)) {
      return res.status(403).json({ message: "Only Admin/Superadmin can view users" });
    }

    const users = await prisma.user.findMany({
      where: { companyId: authUser.companyId },
      include: {
        createdByAdmin: {
          select: { id: true, name: true, email: true },
        },
        teamMemberships: {
          include: { team: { select: { id: true, name: true } } },
        },
        companyCustomRole: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(
      users.map((u) => ({
        id: u.id,
        displayId: getUserDisplayId(u.id),
        name: u.name,
        email: u.email,
        role: u.role,
        companyCustomRoleId: u.companyCustomRoleId,
        companyCustomRole: u.companyCustomRole,
        createdAt: u.createdAt,
        createdByAdmin: u.createdByAdmin
          ? {
              id: u.createdByAdmin.id,
              displayId: getUserDisplayId(u.createdByAdmin.id),
              name: u.createdByAdmin.name,
              email: u.createdByAdmin.email,
            }
          : null,
        teams: u.teamMemberships.map((tm) => ({ id: tm.team.id, name: tm.team.name, memberRole: tm.role })),
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch users" });
  }
});

router.post("/users", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    if (!isAdminOrOwner(authUser.role)) {
      return res.status(403).json({ message: "Only Admin/Superadmin can create users" });
    }

    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const roleRaw = typeof req.body?.role === "string" ? req.body.role.trim().toUpperCase() : "USER";
    const teamId = typeof req.body?.teamId === "string" ? req.body.teamId.trim() : "";
    const teamRole = typeof req.body?.teamRole === "string" ? req.body.teamRole.trim() : "USER";
    const accessRoleId =
      typeof req.body?.companyCustomRoleId === "string" ? req.body.companyCustomRoleId.trim() : "";

    if (!email || !password || !teamId) {
      return res.status(400).json({ message: "email, password and teamId are required" });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const role = roleRaw === "OWNER" ? "ADMIN" : roleRaw === "ADMIN" ? "ADMIN" : "USER";
    const team = await prisma.team.findFirst({
      where: { id: teamId, companyId: authUser.companyId },
      select: { id: true },
    });
    if (!team) return res.status(404).json({ message: "Team not found in your company" });

    // Set the access role in the same step, so the account never exists with the default employee access.
    if (accessRoleId) {
      if (role !== "USER") {
        return res.status(400).json({ message: "Access roles apply only to USER accounts" });
      }
      const accessRole = await prisma.companyCustomRole.findFirst({
        where: { id: accessRoleId, companyId: authUser.companyId },
        select: { id: true },
      });
      if (!accessRole) return res.status(404).json({ message: "Access role not found in your company" });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ message: "Email already in use" });

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.user.create({
      data: {
        name: name || null,
        email,
        passwordHash,
        role: role as any,
        companyId: authUser.companyId,
        createdByUserId: authUser.id,
        companyCustomRoleId: accessRoleId || null,
      },
    });

    await prisma.teamMember.create({
      data: {
        teamId: team.id,
        userId: created.id,
        role: teamRole || "USER",
      },
    });

    res.status(201).json({
      id: created.id,
      displayId: getUserDisplayId(created.id),
      name: created.name,
      email: created.email,
      role: created.role,
      companyCustomRoleId: created.companyCustomRoleId,
      createdByAdmin: {
        id: authUser.id,
        displayId: getUserDisplayId(authUser.id),
      },
    });
  } catch (err: any) {
    console.error(err);
    if (err?.code === "P2002") {
      return res.status(409).json({ message: "Email already in use" });
    }
    res.status(500).json({ message: "Failed to create user" });
  }
});

router.patch("/users/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    if (!isAdminOrOwner(authUser.role)) {
      return res.status(403).json({ message: "Only Admin/Superadmin can update users" });
    }

    const id = req.params.id;
    if (!id) {
      return res.status(400).json({ message: "id is required" });
    }

    const target = await prisma.user.findFirst({
      where: { id, companyId: authUser.companyId },
      select: { id: true, role: true },
    });
    if (!target) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!Object.prototype.hasOwnProperty.call(req.body || {}, "companyCustomRoleId")) {
      return res.status(400).json({ message: "companyCustomRoleId is required (null to clear)" });
    }

    const rawRoleId = (req.body as any).companyCustomRoleId;
    if (rawRoleId !== null && typeof rawRoleId !== "string") {
      return res.status(400).json({ message: "companyCustomRoleId must be a string id or null" });
    }

    if (target.role !== "USER" && rawRoleId != null) {
      return res.status(400).json({ message: "Custom roles can only be assigned to USER accounts" });
    }

    if (rawRoleId === null) {
      await prisma.user.update({
        where: { id: target.id },
        data: { companyCustomRoleId: null },
      });
    } else {
      const cr = await prisma.companyCustomRole.findFirst({
        where: { id: rawRoleId, companyId: authUser.companyId },
        select: { id: true },
      });
      if (!cr) {
        return res.status(404).json({ message: "Role not found in your company" });
      }
      await prisma.user.update({
        where: { id: target.id },
        data: { companyCustomRoleId: cr.id },
      });
    }

    const updated = await prisma.user.findUnique({
      where: { id: target.id },
      include: { companyCustomRole: { select: { id: true, name: true } } },
    });

    res.json({
      id: updated!.id,
      displayId: getUserDisplayId(updated!.id),
      name: updated!.name,
      email: updated!.email,
      role: updated!.role,
      companyCustomRoleId: updated!.companyCustomRoleId,
      companyCustomRole: updated!.companyCustomRole,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update user" });
  }
});

export default router;

