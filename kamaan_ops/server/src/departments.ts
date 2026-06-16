import { Router, Response } from "express";
import prisma from "./prisma";
import { AuthRequest, requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import { TaskStatus } from "./task-workflow";

const router = Router();

type Stat = { total: number; backlog: number; inProgress: number; done: number };
function emptyStat(): Stat {
  return { total: 0, backlog: 0, inProgress: 0, done: 0 };
}
function bucketFor(status: string): keyof Omit<Stat, "total"> {
  if (status === TaskStatus.DONE) return "done";
  if (status === TaskStatus.REQUEST || status === TaskStatus.TODO) return "backlog";
  return "inProgress";
}

/**
 * GET /departments — the manager/admin oversight tree:
 * department (team) -> member -> their assigned-task stats. People in no team
 * appear under "Unassigned".
 */
router.get(
  "/departments",
  requireAuth,
  attachPermissions,
  requirePermission("departments.view"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;

      // Per-user task stats from the multi-assignee join.
      const tasks = await prisma.task.findMany({
        where: { companyId: u.companyId },
        select: { status: true, assignees: { select: { userId: true } } },
      });
      const stats: Record<string, Stat> = {};
      for (const t of tasks) {
        for (const a of t.assignees) {
          const s = (stats[a.userId] = stats[a.userId] || emptyStat());
          s.total += 1;
          s[bucketFor(t.status)] += 1;
        }
      }

      const teams = await prisma.team.findMany({
        where: { companyId: u.companyId },
        orderBy: { name: "asc" },
        include: { members: { include: { user: { select: { id: true, name: true, email: true } } } } },
      });

      const seen = new Set<string>();
      const member = (user: { id: string; name: string | null; email: string }) => {
        seen.add(user.id);
        return {
          userId: user.id,
          name: user.name?.trim() || user.email,
          email: user.email,
          ...(stats[user.id] || emptyStat()),
        };
      };

      const departments = teams.map((tm) => ({
        teamId: tm.id,
        name: tm.name,
        members: tm.members
          .map((m) => member(m.user))
          .sort((a, b) => a.name.localeCompare(b.name)),
      }));

      // Anyone not in a team → Unassigned.
      const allUsers = await prisma.user.findMany({
        where: { companyId: u.companyId },
        select: { id: true, name: true, email: true },
      });
      const unassigned = allUsers
        .filter((x) => !seen.has(x.id))
        .map((x) => ({
          userId: x.id,
          name: x.name?.trim() || x.email,
          email: x.email,
          ...(stats[x.id] || emptyStat()),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));

      res.json({ departments, unassigned });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load departments" });
    }
  }
);

export default router;
