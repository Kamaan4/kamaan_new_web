import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { getUserDisplayId } from "./user-display-id";

const router = Router();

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

export default router;

