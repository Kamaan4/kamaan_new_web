import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/home-spaces", ...guardArea(["tasks.view"]));

type AuthUser = { id: string; companyId: string; role: string };

type ShareUserInput = { enabled?: boolean; permission?: string };

function canManageSpace(auth: AuthUser, ownerUserId: string): boolean {
  if (auth.role === "OWNER" || auth.role === "ADMIN") return true;
  return auth.id === ownerUserId;
}

function serializeSharing(space: {
  workspaceEnabled: boolean;
  defaultPermission: string;
  members: Array<{ userId: string; enabled: boolean; permission: string }>;
}) {
  const users: Record<string, { enabled: boolean; permission: string }> = {};
  for (const m of space.members) {
    users[m.userId] = { enabled: m.enabled, permission: m.permission };
  }
  return {
    workspaceEnabled: space.workspaceEnabled,
    defaultPermission: space.defaultPermission,
    users,
    pendingInvites: [] as string[],
  };
}

/** Owner, explicit grant, or workspace-wide unless this user was explicitly revoked. */
function visibleWhere(companyId: string, userId: string) {
  return {
    companyId,
    OR: [
      { ownerUserId: userId },
      { members: { some: { userId, enabled: true } } },
      {
        AND: [
          { workspaceEnabled: true },
          {
            NOT: {
              members: {
                some: {
                  userId,
                  enabled: false,
                },
              },
            },
          },
        ],
      },
    ],
  };
}

/** GET /home-spaces — spaces visible to the current user */
router.get("/home-spaces", requireAuth, async (req: Request, res: Response) => {
  try {
    const auth = (req as any).user as AuthUser;
    const rows = await prisma.homeSpace.findMany({
      where: visibleWhere(auth.companyId, auth.id),
      include: {
        owner: { select: { id: true, name: true, email: true } },
        members: { where: { enabled: true }, select: { userId: true, enabled: true, permission: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    res.json(
      rows.map((s) => ({
        id: s.id,
        spaceKey: s.spaceKey,
        name: s.name,
        payload: s.payload,
        ownerUserId: s.ownerUserId,
        ownerName: s.owner.name?.trim() || s.owner.email,
        isOwner: s.ownerUserId === auth.id,
        workspaceEnabled: s.workspaceEnabled,
        defaultPermission: s.defaultPermission,
        sharing: serializeSharing(s),
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load spaces" });
  }
});

/** GET /home-spaces/:spaceKey/sharing — sharing config for a space (owner's row) */
router.get("/home-spaces/:spaceKey/sharing", requireAuth, async (req: Request, res: Response) => {
  try {
    const auth = (req as any).user as AuthUser;
    const spaceKey = String(req.params.spaceKey || "").trim();
    if (!spaceKey) return res.status(400).json({ message: "spaceKey is required" });

    const space = await prisma.homeSpace.findFirst({
      where: { companyId: auth.companyId, ownerUserId: auth.id, spaceKey },
      include: { members: true },
    });

    if (!space) {
      return res.json({
        workspaceEnabled: true,
        defaultPermission: "full-edit",
        users: {},
        pendingInvites: [],
      });
    }

    res.json(serializeSharing(space));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load sharing" });
  }
});

/** PUT /home-spaces/:spaceKey/sharing — save space payload + sharing (owner) */
router.put("/home-spaces/:spaceKey/sharing", requireAuth, async (req: Request, res: Response) => {
  try {
    const auth = (req as any).user as AuthUser;
    const spaceKey = String(req.params.spaceKey || "").trim();
    if (!spaceKey) return res.status(400).json({ message: "spaceKey is required" });

    const body = req.body || {};
    const workspaceEnabled = body.workspaceEnabled !== false;
    const defaultPermission =
      typeof body.defaultPermission === "string" ? body.defaultPermission : "full-edit";
    const usersInput = body.users && typeof body.users === "object" ? (body.users as Record<string, ShareUserInput>) : {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const payload = body.payload;

    if (!name && spaceKey !== "builtin:all-tasks") {
      return res.status(400).json({ message: "Space name is required" });
    }

    const spaceName = name || "All Tasks";

    const space = await prisma.homeSpace.upsert({
      where: {
        companyId_ownerUserId_spaceKey: {
          companyId: auth.companyId,
          ownerUserId: auth.id,
          spaceKey,
        },
      },
      create: {
        companyId: auth.companyId,
        ownerUserId: auth.id,
        spaceKey,
        name: spaceName,
        payload: payload ?? {},
        workspaceEnabled,
        defaultPermission,
      },
      update: {
        name: spaceName,
        ...(payload !== undefined ? { payload } : {}),
        workspaceEnabled,
        defaultPermission,
      },
    });

    const userIds = Object.keys(usersInput);
    const validUsers = userIds.length
      ? await prisma.user.findMany({
          where: { companyId: auth.companyId, id: { in: userIds } },
          select: { id: true },
        })
      : [];
    const validIds = [...new Set(validUsers.map((u) => u.id))];

    await prisma.$transaction(async (tx) => {
      if (validIds.length) {
        await tx.homeSpaceMember.deleteMany({
          where: { spaceId: space.id, userId: { notIn: validIds } },
        });
        for (const userId of validIds) {
          const row = usersInput[userId] || {};
          await tx.homeSpaceMember.upsert({
            where: { spaceId_userId: { spaceId: space.id, userId } },
            create: {
              spaceId: space.id,
              userId,
              enabled: row.enabled !== false,
              permission: typeof row.permission === "string" ? row.permission : defaultPermission,
            },
            update: {
              enabled: row.enabled !== false,
              permission: typeof row.permission === "string" ? row.permission : defaultPermission,
            },
          });
        }
      } else {
        await tx.homeSpaceMember.deleteMany({ where: { spaceId: space.id } });
      }
    });

    const full = await prisma.homeSpace.findUnique({
      where: { id: space.id },
      include: { members: true },
    });

    res.json(serializeSharing(full!));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save sharing" });
  }
});

export default router;
