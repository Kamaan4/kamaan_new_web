import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { getUserDisplayId } from "./user-display-id";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/teams", ...guardArea(["tasks.chat"]));
router.use("/users/search", ...guardArea(["tasks.chat", "tasks.view", "projects.view"]));

function isOwner(role: string | undefined): boolean {
  return role === "OWNER";
}

async function resolveUserByAnyId(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const direct = await prisma.user.findUnique({ where: { id: trimmed } });
  if (direct) return direct;

  const m = /^USR-([A-Z0-9]{6})$/i.exec(trimmed);
  if (!m) return null;
  const suffix = m[1]!.toUpperCase();

  const candidates = await prisma.user.findMany({
    where: { id: { contains: suffix.toLowerCase(), mode: "insensitive" } },
    take: 50,
  });
  return candidates.find((u) => getUserDisplayId(u.id).toUpperCase() === `USR-${suffix}`) || null;
}

router.get("/teams", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const teams = await prisma.team.findMany({
      where: { companyId: user.companyId },
      orderBy: { createdAt: "desc" },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    res.json(
      teams.map((t) => ({
        ...t,
        members: t.members.map((m) => ({
          ...m,
          user: {
            ...m.user,
            displayId: getUserDisplayId(m.user.id),
          },
        })),
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch teams" });
  }
});

router.get("/users/search", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    if (!isOwner(user.role)) {
      return res.status(403).json({ message: "Only Superadmin can search users for teams" });
    }
    const raw = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!raw) {
      return res.json([]);
    }

    const users = await prisma.user.findMany({
      where: {
        OR: [
          { id: { contains: raw, mode: "insensitive" } },
          { name: { contains: raw, mode: "insensitive" } },
          { email: { contains: raw, mode: "insensitive" } },
        ],
      },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    res.json(
      users.map((u) => ({
        ...u,
        displayId: getUserDisplayId(u.id),
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to search users" });
  }
});

router.post("/teams", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    if (!isOwner(user.role)) {
      return res.status(403).json({ message: "Only Superadmin can create teams" });
    }

    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : null;
    const memberUserIdsRaw: string[] = Array.isArray(req.body?.memberUserIds) ? (req.body.memberUserIds as string[]) : [];
    const memberUserIds = [...new Set(memberUserIdsRaw.filter((x) => typeof x === "string" && x.trim().length > 0))];

    if (!name) {
      return res.status(400).json({ message: "Team name is required" });
    }

    const allUsers = await prisma.user.findMany({
      where: { id: { in: memberUserIds } },
      select: { id: true },
    });
    const validUserIds = new Set(allUsers.map((u) => u.id));
    const safeMemberIds = memberUserIds.filter((id) => validUserIds.has(id));

    const created = await prisma.team.create({
      data: {
        name,
        description,
        companyId: user.companyId,
        createdByUserId: user.id,
        members: {
          create: safeMemberIds.map((id) => ({ user: { connect: { id } }, role: "USER" })),
        },
      },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
        },
      },
    });
    res.status(201).json({
      ...created,
      members: created.members.map((m) => ({
        ...m,
        user: {
          ...m.user,
          displayId: getUserDisplayId(m.user.id),
        },
      })),
    });
  } catch (err: any) {
    console.error(err);
    if (err?.code === "P2002") {
      return res.status(409).json({ message: "A team with this name already exists" });
    }
    res.status(500).json({ message: "Failed to create team" });
  }
});

router.post("/teams/:id/members", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    if (!isOwner(authUser.role)) {
      return res.status(403).json({ message: "Only Superadmin can manage team members" });
    }

    const teamId = req.params.id;
    if (!teamId) return res.status(400).json({ message: "team id is required" });

    const userId = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
    if (!userId) {
      return res.status(400).json({ message: "userId is required" });
    }

    const [team, targetUser] = await Promise.all([
      prisma.team.findUnique({ where: { id: teamId } }),
      resolveUserByAnyId(userId),
    ]);
    if (!team) return res.status(404).json({ message: "Team not found" });
    if (!targetUser) return res.status(404).json({ message: "User not found" });
    const canonicalUserId = targetUser.id;

    await prisma.teamMember.upsert({
      where: { teamId_userId: { teamId, userId: canonicalUserId } },
      update: {},
      create: { teamId, userId: canonicalUserId, role: "USER" },
    });

    const updated = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    res.json({
      ...updated,
      members: (updated?.members || []).map((m) => ({
        ...m,
        user: {
          ...m.user,
          displayId: getUserDisplayId(m.user.id),
        },
      })),
    });
  } catch (err) {
    console.error(err);
    if ((err as any)?.code === "P2003") {
      return res.status(400).json({ message: "Invalid USER ID format or unresolved user" });
    }
    res.status(500).json({ message: "Failed to add team member" });
  }
});

router.patch("/teams/:id/members/:userId/role", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    if (!isOwner(authUser.role)) {
      return res.status(403).json({ message: "Only Superadmin can manage team members" });
    }

    const teamId = req.params.id;
    const userId = req.params.userId;
    const role = typeof req.body?.role === "string" ? req.body.role.trim() : "";
    if (!teamId || !userId) return res.status(400).json({ message: "team id and user id are required" });
    if (!role) return res.status(400).json({ message: "role is required" });

    const team = await prisma.team.findUnique({ where: { id: teamId } });
    if (!team) return res.status(404).json({ message: "Team not found" });

    await prisma.teamMember.update({
      where: { teamId_userId: { teamId, userId } },
      data: { role },
    });

    const updated = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    res.json({
      ...updated,
      members: (updated?.members || []).map((m) => ({
        ...m,
        user: {
          ...m.user,
          displayId: getUserDisplayId(m.user.id),
        },
      })),
    });
  } catch (err) {
    console.error(err);
    if ((err as any)?.code === "P2025") {
      return res.status(404).json({ message: "Team member not found" });
    }
    res.status(500).json({ message: "Failed to update member role" });
  }
});

export default router;
