import { Router, Response } from "express";
import prisma from "./prisma";
import { AuthRequest, requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import {
  TaskStatus,
  TaskType,
  parseDateOrNull,
  serializeTask,
  TASK_COUNT_INCLUDE,
} from "./task-workflow";

const router = Router();

function str(v: unknown, fb = ""): string {
  return typeof v === "string" ? v : fb;
}

async function resolveAssigneeUserId(companyId: string, assigneeName: string): Promise<string | null> {
  const name = assigneeName.trim();
  if (!name) return null;
  const lower = name.toLowerCase();
  const users = await prisma.user.findMany({ where: { companyId }, select: { id: true, name: true, email: true } });
  const hit = users.find(
    (c) => (c.name || "").trim().toLowerCase() === lower || c.email.trim().toLowerCase() === lower
  );
  return hit?.id ?? null;
}

/**
 * GET /requests — the manager allocation inbox: incoming client requests that
 * have not yet been turned into tasks (type=REQUEST, status=REQUESTS).
 */
router.get(
  "/requests",
  requireAuth,
  attachPermissions,
  requirePermission("requests.triage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const rows = await prisma.task.findMany({
        where: { companyId: u.companyId, type: TaskType.REQUEST, status: TaskStatus.REQUEST },
        orderBy: { createdAt: "desc" },
        include: { ...TASK_COUNT_INCLUDE, project: { select: { name: true, clientId: true } } },
      });
      res.json(rows.map(serializeTask));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load requests" });
    }
  }
);

/**
 * POST /requests/:id/convert — turn a request into a real task: set a project,
 * an assignee, priority and due date, and move it to TO DO.
 */
router.post(
  "/requests/:id/convert",
  requireAuth,
  attachPermissions,
  requirePermission("requests.triage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const id = str(req.params.id).trim();
      const existing = await prisma.task.findFirst({
        where: { id, companyId: u.companyId, type: TaskType.REQUEST },
      });
      if (!existing) return res.status(404).json({ message: "Request not found" });

      const body = (req.body || {}) as Record<string, unknown>;
      const projectId = str(body.projectId).trim();
      if (projectId) {
        const project = await prisma.project.findFirst({
          where: { id: projectId, companyId: u.companyId },
          select: { id: true },
        });
        if (!project) return res.status(400).json({ message: "Project not found" });
      }

      const assigneeName = str(body.assigneeName).trim();
      const assigneeUserId =
        str(body.assigneeUserId).trim() || (await resolveAssigneeUserId(u.companyId, assigneeName));

      const updated = await prisma.task.update({
        where: { id },
        data: {
          type: TaskType.TASK,
          status: TaskStatus.TODO,
          projectId: projectId || existing.projectId,
          assigneeName: assigneeName || existing.assigneeName,
          assigneeUserId: assigneeUserId ?? existing.assigneeUserId,
          priority: str(body.priority) || existing.priority,
          dueAt: parseDateOrNull(body.dueAt) ?? existing.dueAt,
        },
        include: { ...TASK_COUNT_INCLUDE, project: { select: { name: true } } },
      });
      res.json(serializeTask(updated));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to convert request" });
    }
  }
);

/** POST /requests/:id/decline — close a request without creating work. */
router.post(
  "/requests/:id/decline",
  requireAuth,
  attachPermissions,
  requirePermission("requests.triage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const id = str(req.params.id).trim();
      const note = str((req.body || {}).note).trim();
      const result = await prisma.task.updateMany({
        where: { id, companyId: u.companyId, type: TaskType.REQUEST },
        data: { status: TaskStatus.DONE, clientDecisionNote: note || "Declined" },
      });
      if (result.count === 0) return res.status(404).json({ message: "Request not found" });
      res.status(204).send();
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to decline request" });
    }
  }
);

export default router;
