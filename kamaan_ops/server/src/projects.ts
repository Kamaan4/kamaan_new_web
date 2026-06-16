import { Router, Response } from "express";
import prisma from "./prisma";
import { AuthRequest, requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import {
  TaskStatus,
  TaskType,
  ALL_TASK_STATUSES,
  parseDateOrNull,
  serializeTask,
  TASK_COUNT_INCLUDE,
  computeProgress,
} from "./task-workflow";

const router = Router();

function str(v: unknown, fb = ""): string {
  return typeof v === "string" ? v : fb;
}
function bool(v: unknown, fb = false): boolean {
  return typeof v === "boolean" ? v : fb;
}

const PROJECT_STATUSES = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"];

const PROJECT_INCLUDE = {
  client: { select: { id: true, displayName: true } },
  manager: { select: { id: true, name: true, email: true } },
  team: { select: { id: true, name: true } },
  _count: { select: { tasks: true } },
} as const;

function serializeProject(p: any, progress?: number) {
  return {
    id: p.id,
    name: p.name,
    description: p.description ?? "",
    status: p.status,
    clientId: p.clientId ?? null,
    clientName: p.client?.displayName ?? null,
    managerUserId: p.managerUserId ?? null,
    managerName: p.manager?.name?.trim() || p.manager?.email || null,
    teamId: p.teamId ?? null,
    teamName: p.team?.name ?? null,
    startAt: p.startAt ? p.startAt.toISOString() : null,
    dueAt: p.dueAt ? p.dueAt.toISOString() : null,
    archivedAt: p.archivedAt ? p.archivedAt.toISOString() : null,
    sortOrder: p.sortOrder ?? 0,
    taskCount: p._count?.tasks ?? 0,
    progress: progress ?? 0,
    createdAt: p.createdAt ? p.createdAt.toISOString() : null,
  };
}

/** Progress per project id, computed in one query for a set of projects. */
async function progressByProject(companyId: string, projectIds: string[]): Promise<Record<string, number>> {
  if (!projectIds.length) return {};
  const rows = await prisma.task.groupBy({
    by: ["projectId", "status"],
    where: { companyId, projectId: { in: projectIds } },
    _count: { _all: true },
  });
  const total: Record<string, number> = {};
  const done: Record<string, number> = {};
  for (const r of rows) {
    const pid = r.projectId as string;
    const n = r._count._all;
    total[pid] = (total[pid] ?? 0) + n;
    if (r.status === TaskStatus.DONE) done[pid] = (done[pid] ?? 0) + n;
  }
  const out: Record<string, number> = {};
  for (const pid of projectIds) {
    out[pid] = total[pid] ? Math.round(((done[pid] ?? 0) / total[pid]) * 100) : 0;
  }
  return out;
}

/** Resolve a free-text assignee to a company user (match on name or email). */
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

// ---------------------------------------------------------------- Projects

/** GET /projects — list (filter: clientId, status, mine=1 for projects I manage). */
router.get(
  "/projects",
  requireAuth,
  attachPermissions,
  requirePermission("projects.view"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const clientId = str(req.query.clientId).trim();
      const status = str(req.query.status).trim();
      const mine = str(req.query.mine).trim() === "1";
      const includeArchived = str(req.query.archived).trim() === "1";

      const projects = await prisma.project.findMany({
        where: {
          companyId: u.companyId,
          ...(clientId ? { clientId } : {}),
          ...(status ? { status } : {}),
          ...(mine ? { managerUserId: u.id } : {}),
          ...(includeArchived ? {} : { archivedAt: null }),
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        include: PROJECT_INCLUDE,
      });

      const progress = await progressByProject(
        u.companyId,
        projects.map((p) => p.id)
      );
      res.json(projects.map((p) => serializeProject(p, progress[p.id])));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load projects" });
    }
  }
);

/** GET /clients/:id/projects — all projects for one client. */
router.get(
  "/clients/:id/projects",
  requireAuth,
  attachPermissions,
  requirePermission("projects.view"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const clientId = str(req.params.id).trim();
      const projects = await prisma.project.findMany({
        where: { companyId: u.companyId, clientId, archivedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        include: PROJECT_INCLUDE,
      });
      const progress = await progressByProject(u.companyId, projects.map((p) => p.id));
      res.json(projects.map((p) => serializeProject(p, progress[p.id])));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load client projects" });
    }
  }
);

/** GET /projects/:id — detail + tasks + progress. */
router.get(
  "/projects/:id",
  requireAuth,
  attachPermissions,
  requirePermission("projects.view"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const id = str(req.params.id).trim();
      const project = await prisma.project.findFirst({
        where: { id, companyId: u.companyId },
        include: PROJECT_INCLUDE,
      });
      if (!project) return res.status(404).json({ message: "Project not found" });

      const tasks = await prisma.task.findMany({
        where: { companyId: u.companyId, projectId: id },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: { ...TASK_COUNT_INCLUDE, project: { select: { name: true } } },
      });
      const progress = computeProgress(tasks.map((t) => t.status));
      res.json({ ...serializeProject(project, progress), tasks: tasks.map(serializeTask) });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load project" });
    }
  }
);

/** POST /projects — create. */
router.post(
  "/projects",
  requireAuth,
  attachPermissions,
  requirePermission("projects.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const body = (req.body || {}) as Record<string, unknown>;
      const name = str(body.name).trim();
      if (!name) return res.status(400).json({ message: "Project name is required" });

      const status = PROJECT_STATUSES.includes(str(body.status)) ? str(body.status) : "ACTIVE";

      const created = await prisma.project.create({
        data: {
          companyId: u.companyId,
          createdByUserId: u.id,
          name,
          description: str(body.description),
          status,
          clientId: str(body.clientId).trim() || null,
          managerUserId: str(body.managerUserId).trim() || null,
          teamId: str(body.teamId).trim() || null,
          startAt: parseDateOrNull(body.startAt),
          dueAt: parseDateOrNull(body.dueAt),
        },
        include: PROJECT_INCLUDE,
      });
      res.status(201).json(serializeProject(created, 0));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to create project" });
    }
  }
);

/** PATCH /projects/:id — edit. */
router.patch(
  "/projects/:id",
  requireAuth,
  attachPermissions,
  requirePermission("projects.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const id = str(req.params.id).trim();
      const existing = await prisma.project.findFirst({ where: { id, companyId: u.companyId } });
      if (!existing) return res.status(404).json({ message: "Project not found" });

      const body = (req.body || {}) as Record<string, unknown>;
      const data: Record<string, unknown> = {};
      if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
      if (typeof body.description === "string") data.description = body.description;
      if (typeof body.status === "string" && PROJECT_STATUSES.includes(body.status)) data.status = body.status;
      if ("clientId" in body) data.clientId = str(body.clientId).trim() || null;
      if ("managerUserId" in body) data.managerUserId = str(body.managerUserId).trim() || null;
      if ("teamId" in body) data.teamId = str(body.teamId).trim() || null;
      if ("startAt" in body) data.startAt = parseDateOrNull(body.startAt);
      if ("dueAt" in body) data.dueAt = parseDateOrNull(body.dueAt);

      const updated = await prisma.project.update({ where: { id }, data, include: PROJECT_INCLUDE });
      const progress = await progressByProject(u.companyId, [id]);
      res.json(serializeProject(updated, progress[id]));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to update project" });
    }
  }
);

/** POST /projects/:id/archive — soft archive. */
router.post(
  "/projects/:id/archive",
  requireAuth,
  attachPermissions,
  requirePermission("projects.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const id = str(req.params.id).trim();
      const result = await prisma.project.updateMany({
        where: { id, companyId: u.companyId },
        data: { archivedAt: new Date() },
      });
      if (result.count === 0) return res.status(404).json({ message: "Project not found" });
      res.status(204).send();
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to archive project" });
    }
  }
);

/** POST /projects/:id/tasks — allocate a task into the project (assign to a person). */
router.post(
  "/projects/:id/tasks",
  requireAuth,
  attachPermissions,
  requirePermission("tasks.assign"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const projectId = str(req.params.id).trim();
      const project = await prisma.project.findFirst({
        where: { id: projectId, companyId: u.companyId },
        select: { id: true },
      });
      if (!project) return res.status(404).json({ message: "Project not found" });

      const body = (req.body || {}) as Record<string, unknown>;
      const title = str(body.title).trim();
      if (!title) return res.status(400).json({ message: "Task name is required" });

      const assigneeName = str(body.assigneeName).trim();
      const assigneeUserId =
        str(body.assigneeUserId).trim() || (await resolveAssigneeUserId(u.companyId, assigneeName));
      const status = ALL_TASK_STATUSES.includes(str(body.status)) ? str(body.status) : TaskStatus.TODO;

      const created = await prisma.task.create({
        data: {
          companyId: u.companyId,
          createdByUserId: u.id,
          projectId,
          title,
          type: TaskType.TASK,
          description: str(body.description),
          status,
          priority: str(body.priority),
          assigneeName,
          assigneeUserId,
          clientVisible: bool(body.clientVisible),
          dueAt: parseDateOrNull(body.dueAt),
          startAt: parseDateOrNull(body.startAt),
        },
        include: { ...TASK_COUNT_INCLUDE, project: { select: { name: true } } },
      });
      // Mirror the single assignee into the multi-assignee set so the Departments view sees it.
      if (created.assigneeUserId) {
        await prisma.taskAssignee
          .create({ data: { companyId: u.companyId, taskId: created.id, userId: created.assigneeUserId } })
          .catch(() => undefined);
      }
      res.status(201).json(serializeTask(created));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to add task" });
    }
  }
);

// ---------------------------------------------------------------- Project messages (staff side)

function serializeMessage(m: any) {
  return {
    id: m.id,
    projectId: m.projectId,
    senderType: m.senderType,
    senderName: m.senderName ?? "",
    body: m.body,
    createdAt: m.createdAt ? m.createdAt.toISOString() : null,
  };
}

/** GET /projects/:id/messages — the client thread for a project. */
router.get(
  "/projects/:id/messages",
  requireAuth,
  attachPermissions,
  requirePermission("projects.view"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const projectId = str(req.params.id).trim();
      const project = await prisma.project.findFirst({
        where: { id: projectId, companyId: u.companyId },
        select: { id: true },
      });
      if (!project) return res.status(404).json({ message: "Project not found" });
      const rows = await prisma.projectMessage.findMany({
        where: { projectId, companyId: u.companyId },
        orderBy: { createdAt: "asc" },
      });
      res.json(rows.map(serializeMessage));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load messages" });
    }
  }
);

/** POST /projects/:id/messages — staff replies to the client. */
router.post(
  "/projects/:id/messages",
  requireAuth,
  attachPermissions,
  requirePermission("projects.view"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const projectId = str(req.params.id).trim();
      const text = str((req.body || {}).body).trim();
      if (!text) return res.status(400).json({ message: "Message text is required" });

      const project = await prisma.project.findFirst({
        where: { id: projectId, companyId: u.companyId },
        select: { id: true },
      });
      if (!project) return res.status(404).json({ message: "Project not found" });

      const author = await prisma.user.findUnique({ where: { id: u.id }, select: { name: true, email: true } });
      const created = await prisma.projectMessage.create({
        data: {
          companyId: u.companyId,
          projectId,
          senderType: "STAFF",
          senderUserId: u.id,
          senderName: author?.name?.trim() || author?.email || "Kamaan",
          body: text.slice(0, 5000),
        },
      });
      res.status(201).json(serializeMessage(created));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to send message" });
    }
  }
);

export default router;
