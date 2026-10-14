import fs from "fs";
import { Router, Response } from "express";
import prisma from "./prisma";
import { AuthRequest, authQueryToken, requireAuth } from "./auth";
import {
  absoluteAttachmentPath,
  relativeAttachmentPath,
  safeBaseName,
  taskAttachmentUpload,
} from "./task-attachment-uploads";
import { TaskStatus, ALL_TASK_STATUSES, parseDateOrNull } from "./task-workflow";
import { timeStatsForTasks } from "./time-tracking";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/tasks", ...guardArea(["tasks.view"]));

type TaskCounts = { comments: number; subtasks: number; attachments: number };

/** Pull derived counts off a task row that included `_count`. */
function countsFrom(t: {
  _count?: { commentThread?: number; subtaskItems?: number; attachmentItems?: number };
}): TaskCounts {
  return {
    comments: t._count?.commentThread ?? 0,
    subtasks: t._count?.subtaskItems ?? 0,
    attachments: t._count?.attachmentItems ?? 0,
  };
}

const COUNT_INCLUDE = {
  _count: { select: { commentThread: true, subtaskItems: true, attachmentItems: true } },
  project: { select: { name: true, client: { select: { displayName: true } } } },
  assignees: { include: { user: { select: { id: true, name: true, email: true } } } },
} as const;

type TaskRecord = {
  id: string;
  title: string;
  status: string;
  priority: string;
  assigneeName: string;
  assigneeUserId: string | null;
  startDate: string;
  dueDate: string;
  timeEstimate: string;
  trackingActive: boolean;
  tags: string[];
  description: string;
  subtasks: number;
  comments: number;
  attachments: number;
  hasCover: boolean;
  projectId?: string | null;
  project?: { name?: string; client?: { displayName?: string } | null } | null;
  type?: string;
  clientVisible?: boolean;
  startAt?: Date | null;
  dueAt?: Date | null;
  clientDecision?: string | null;
  clientDecisionAt?: Date | null;
  clientDecisionNote?: string | null;
  serviceType?: string | null;
  phase?: string | null;
  assignees?: { userId: string; user?: { id: string; name: string | null; email: string } | null }[];
};

/** Counts (comments/subtasks/attachments) are derived from real rows, not stored numbers. */
function serialize(t: TaskRecord, counts: TaskCounts) {
  return {
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    assigneeName: t.assigneeName,
    assigneeUserId: t.assigneeUserId,
    startDate: t.startDate,
    dueDate: t.dueDate,
    timeEstimate: t.timeEstimate,
    trackingActive: t.trackingActive,
    tags: t.tags,
    description: t.description,
    subtasks: counts.subtasks,
    comments: counts.comments,
    attachments: counts.attachments,
    hasCover: t.hasCover,
    projectId: t.projectId ?? null,
    projectName: t.project?.name ?? null,
    clientName: t.project?.client?.displayName ?? null,
    type: t.type ?? "TASK",
    clientVisible: !!t.clientVisible,
    startAt: t.startAt ? t.startAt.toISOString() : null,
    dueAt: t.dueAt ? t.dueAt.toISOString() : null,
    clientDecision: t.clientDecision ?? null,
    clientDecisionAt: t.clientDecisionAt ? t.clientDecisionAt.toISOString() : null,
    clientDecisionNote: t.clientDecisionNote ?? null,
    serviceType: t.serviceType ?? null,
    phase: t.phase ?? null,
    assignees: (t.assignees ?? []).map((a) => ({
      userId: a.userId,
      name: a.user?.name?.trim() || a.user?.email || "",
    })),
  };
}

function serializeSubtask(s: { id: string; taskId: string; title: string; done: boolean }) {
  return { id: s.id, taskId: s.taskId, title: s.title, done: s.done };
}

function serializeAttachment(a: {
  id: string;
  taskId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByUserId: string | null;
  createdAt: Date;
}) {
  return {
    id: a.id,
    taskId: a.taskId,
    name: a.originalName,
    mimeType: a.mimeType,
    sizeBytes: a.sizeBytes,
    uploadedByUserId: a.uploadedByUserId,
    createdAt: a.createdAt.toISOString(),
    url: `/tasks/attachments/${a.id}`,
  };
}

function serializeComment(c: {
  id: string;
  taskId: string;
  authorUserId: string | null;
  authorName: string;
  body: string;
  createdAt: Date;
}) {
  return {
    id: c.id,
    taskId: c.taskId,
    authorUserId: c.authorUserId,
    authorName: c.authorName,
    body: c.body,
    createdAt: c.createdAt.toISOString(),
  };
}

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function asBool(v: unknown, fallback = false): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function asTags(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x).trim()).filter(Boolean).slice(0, 50);
}

/** Resolve a free-text assignee to a company user (match on name or email). */
async function resolveAssigneeUserId(companyId: string, assigneeName: string): Promise<string | null> {
  const name = assigneeName.trim();
  if (!name) return null;
  const lower = name.toLowerCase();
  const candidates = await prisma.user.findMany({
    where: { companyId },
    select: { id: true, name: true, email: true },
  });
  const hit = candidates.find(
    (c) => (c.name || "").trim().toLowerCase() === lower || c.email.trim().toLowerCase() === lower
  );
  return hit?.id ?? null;
}

/** Fields a client may write on create/update. */
async function buildWriteData(companyId: string, body: Record<string, unknown>) {
  const assigneeName = asString(body.assigneeName).trim();
  return {
    assigneeName,
    assigneeUserId: await resolveAssigneeUserId(companyId, assigneeName),
    status: asString(body.status, "TO DO") || "TO DO",
    priority: asString(body.priority),
    description: asString(body.description),
    startDate: asString(body.startDate),
    dueDate: asString(body.dueDate),
    timeEstimate: asString(body.timeEstimate),
    trackingActive: asBool(body.trackingActive),
    tags: asTags(body.tags),
    // comments / subtasks / attachments are NOT written here — each is derived from
    // its real rows (TaskComment / TaskSubtask / TaskAttachment), not a typed number.
    hasCover: asBool(body.hasCover),
    // Project-keystone fields are only written when explicitly present, so editing a
    // task from the legacy board (which omits them) never clears the link.
    ...("projectId" in body ? { projectId: asString(body.projectId).trim() || null } : {}),
    ...("type" in body ? { type: asString(body.type, "TASK") || "TASK" } : {}),
    ...("clientVisible" in body ? { clientVisible: asBool(body.clientVisible) } : {}),
    ...("startAt" in body ? { startAt: parseDateOrNull(body.startAt) } : {}),
    ...("dueAt" in body ? { dueAt: parseDateOrNull(body.dueAt) } : {}),
    ...("serviceType" in body ? { serviceType: asString(body.serviceType).trim() || null } : {}),
    ...("phase" in body ? { phase: asString(body.phase).trim() || null } : {}),
  };
}

/** Replace a task's assignee set and mirror the first onto the legacy scalar fields. */
async function setTaskAssignees(taskId: string, companyId: string, userIds: string[]): Promise<void> {
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  await prisma.taskAssignee.deleteMany({ where: { taskId, companyId } });
  if (unique.length) {
    await prisma.taskAssignee.createMany({
      data: unique.map((userId) => ({ companyId, taskId, userId })),
      skipDuplicates: true,
    });
  }
  const first = unique[0];
  let firstName = "";
  if (first) {
    const u = await prisma.user.findUnique({ where: { id: first }, select: { name: true, email: true } });
    firstName = u?.name?.trim() || u?.email || "";
  }
  await prisma.task.update({
    where: { id: taskId },
    data: { assigneeUserId: first ?? null, assigneeName: firstName },
  });
}

/** GET /tasks — every task in the current user's company (shared board). */
router.get("/tasks", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    // ?assignedTo=me|<userId> → the Departments / "my tasks" view (filter by assignee).
    // ?createdBy=me|<userId> → tasks I created (the "Your work › Created" tab).
    const assignedTo = asString(req.query.assignedTo).trim();
    const assigneeId = assignedTo === "me" ? u.id : assignedTo;
    const createdBy = asString(req.query.createdBy).trim();
    const creatorId = createdBy === "me" ? u.id : createdBy;
    const rows = await prisma.task.findMany({
      where: {
        companyId: u.companyId,
        ...(assigneeId ? { assignees: { some: { userId: assigneeId } } } : {}),
        ...(creatorId ? { createdByUserId: creatorId } : {}),
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: COUNT_INCLUDE,
    });
    const stats = await timeStatsForTasks(u.companyId, u.id, rows.map((r) => r.id));
    res.json(
      rows.map((t) => ({
        ...serialize(t, countsFrom(t)),
        timeTrackedSeconds: stats[t.id]?.trackedSeconds ?? 0,
        runningTimer: stats[t.id]?.running ?? null,
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load tasks" });
  }
});

/** POST /tasks — create a task for the company. */
router.post("/tasks", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const body = (req.body || {}) as Record<string, unknown>;
    const title = asString(body.title).trim();
    if (!title) return res.status(400).json({ message: "Task name is required" });

    const data = await buildWriteData(u.companyId, body);
    const created = await prisma.task.create({
      data: {
        companyId: u.companyId,
        createdByUserId: u.id,
        title,
        ...data,
      },
    });
    // Multi-assignee: seed the set from explicit assigneeIds, else the resolved single assignee.
    const ids = Array.isArray(body.assigneeIds) ? (body.assigneeIds as unknown[]).map(String) : [];
    const seed = ids.length ? ids : created.assigneeUserId ? [created.assigneeUserId] : [];
    if (seed.length) await setTaskAssignees(created.id, u.companyId, seed);
    res.status(201).json(serialize(created, { comments: 0, subtasks: 0, attachments: 0 }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create task" });
  }
});

/** PATCH /tasks/:id — update a task in the company. */
router.patch("/tasks/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const id = asString(req.params.id).trim();
    if (!id) return res.status(400).json({ message: "Invalid id" });

    const existing = await prisma.task.findFirst({ where: { id, companyId: u.companyId } });
    if (!existing) return res.status(404).json({ message: "Task not found" });

    const body = (req.body || {}) as Record<string, unknown>;
    const title = typeof body.title === "string" ? body.title.trim() : existing.title;
    if (!title) return res.status(400).json({ message: "Task name is required" });

    const data = await buildWriteData(u.companyId, body);
    const updated = await prisma.task.update({
      where: { id },
      data: { title, ...data },
      include: COUNT_INCLUDE,
    });
    res.json(serialize(updated, countsFrom(updated)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update task" });
  }
});

/** DELETE /tasks/:id */
router.delete("/tasks/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const id = asString(req.params.id).trim();
    if (!id) return res.status(400).json({ message: "Invalid id" });

    const result = await prisma.task.deleteMany({ where: { id, companyId: u.companyId } });
    if (result.count === 0) return res.status(404).json({ message: "Task not found" });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete task" });
  }
});

/** GET /tasks/:id/comments — the discussion thread for a task. */
router.get("/tasks/:id/comments", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = asString(req.params.id).trim();
    if (!taskId) return res.status(400).json({ message: "Invalid id" });

    const task = await prisma.task.findFirst({ where: { id: taskId, companyId: u.companyId }, select: { id: true } });
    if (!task) return res.status(404).json({ message: "Task not found" });

    const rows = await prisma.taskComment.findMany({
      where: { taskId, companyId: u.companyId },
      orderBy: { createdAt: "asc" },
    });
    res.json(rows.map(serializeComment));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load comments" });
  }
});

/** POST /tasks/:id/comments — add a comment to a task. */
router.post("/tasks/:id/comments", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = asString(req.params.id).trim();
    if (!taskId) return res.status(400).json({ message: "Invalid id" });

    const body = asString((req.body || {}).body).trim();
    if (!body) return res.status(400).json({ message: "Comment text is required" });

    const task = await prisma.task.findFirst({ where: { id: taskId, companyId: u.companyId }, select: { id: true } });
    if (!task) return res.status(404).json({ message: "Task not found" });

    const author = await prisma.user.findUnique({ where: { id: u.id }, select: { name: true, email: true } });
    const authorName = author?.name?.trim() || author?.email || "Someone";

    const created = await prisma.taskComment.create({
      data: {
        companyId: u.companyId,
        taskId,
        authorUserId: u.id,
        authorName,
        body: body.slice(0, 5000),
      },
    });
    res.status(201).json(serializeComment(created));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add comment" });
  }
});

/**
 * POST /tasks/:id/submit — staff workflow step. Moves a task forward:
 *   IN PROGRESS    -> MANAGER REVIEW (internal QA)
 *   MANAGER REVIEW -> SENT TO CLIENT (visible to the client for approval)
 * An explicit `to` (a valid status) overrides the default next step.
 */
router.patch("/tasks/:id/submit", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const id = asString(req.params.id).trim();
    const existing = await prisma.task.findFirst({ where: { id, companyId: u.companyId } });
    if (!existing) return res.status(404).json({ message: "Task not found" });

    const requested = asString((req.body || {}).to).trim();
    let to: string;
    if (requested && ALL_TASK_STATUSES.includes(requested)) {
      to = requested;
    } else if (existing.status === TaskStatus.IN_PROGRESS) {
      to = TaskStatus.INTERNAL_REVIEW;
    } else {
      to = TaskStatus.CLIENT_REVIEW;
    }

    // Sending to the client implies the deliverable is client-visible.
    const clientVisible = to === TaskStatus.CLIENT_REVIEW ? true : existing.clientVisible;

    const updated = await prisma.task.update({
      where: { id },
      data: { status: to, clientVisible },
      include: COUNT_INCLUDE,
    });
    res.json(serialize(updated, countsFrom(updated)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to submit task" });
  }
});

/** PUT /tasks/:id/assignees { userIds: [] } — replace the people on a task. */
router.put("/tasks/:id/assignees", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const id = asString(req.params.id).trim();
    const existing = await prisma.task.findFirst({ where: { id, companyId: u.companyId }, select: { id: true } });
    if (!existing) return res.status(404).json({ message: "Task not found" });

    const userIds = Array.isArray((req.body || {}).userIds) ? (req.body.userIds as unknown[]).map(String) : [];
    // Only accept users that belong to this company.
    const valid = userIds.length
      ? (await prisma.user.findMany({ where: { companyId: u.companyId, id: { in: userIds } }, select: { id: true } })).map((x) => x.id)
      : [];
    await setTaskAssignees(id, u.companyId, valid);

    const updated = await prisma.task.findFirst({ where: { id }, include: COUNT_INCLUDE });
    res.json(serialize(updated!, countsFrom(updated!)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update assignees" });
  }
});

/** True if the task exists and belongs to the user's company. */
async function taskInCompany(taskId: string, companyId: string): Promise<boolean> {
  const t = await prisma.task.findFirst({ where: { id: taskId, companyId }, select: { id: true } });
  return !!t;
}

// ----- Subtasks -----

/** GET /tasks/:id/subtasks */
router.get("/tasks/:id/subtasks", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = asString(req.params.id).trim();
    if (!(await taskInCompany(taskId, u.companyId))) return res.status(404).json({ message: "Task not found" });

    const rows = await prisma.taskSubtask.findMany({
      where: { taskId, companyId: u.companyId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    res.json(rows.map(serializeSubtask));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load subtasks" });
  }
});

/** POST /tasks/:id/subtasks { title } */
router.post("/tasks/:id/subtasks", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = asString(req.params.id).trim();
    const title = asString((req.body || {}).title).trim();
    if (!title) return res.status(400).json({ message: "Subtask title is required" });
    if (!(await taskInCompany(taskId, u.companyId))) return res.status(404).json({ message: "Task not found" });

    const created = await prisma.taskSubtask.create({
      data: { companyId: u.companyId, taskId, title: title.slice(0, 500) },
    });
    res.status(201).json(serializeSubtask(created));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add subtask" });
  }
});

/** PATCH /tasks/:id/subtasks/:subId { title?, done? } */
router.patch("/tasks/:id/subtasks/:subId", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = asString(req.params.id).trim();
    const subId = asString(req.params.subId).trim();
    const body = (req.body || {}) as Record<string, unknown>;

    const existing = await prisma.taskSubtask.findFirst({
      where: { id: subId, taskId, companyId: u.companyId },
    });
    if (!existing) return res.status(404).json({ message: "Subtask not found" });

    const data: { title?: string; done?: boolean } = {};
    if (typeof body.title === "string" && body.title.trim()) data.title = body.title.trim().slice(0, 500);
    if (typeof body.done === "boolean") data.done = body.done;

    const updated = await prisma.taskSubtask.update({ where: { id: subId }, data });
    res.json(serializeSubtask(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update subtask" });
  }
});

/** DELETE /tasks/:id/subtasks/:subId */
router.delete("/tasks/:id/subtasks/:subId", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = asString(req.params.id).trim();
    const subId = asString(req.params.subId).trim();
    const result = await prisma.taskSubtask.deleteMany({
      where: { id: subId, taskId, companyId: u.companyId },
    });
    if (result.count === 0) return res.status(404).json({ message: "Subtask not found" });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete subtask" });
  }
});

// ----- Attachments -----

/** GET /tasks/:id/attachments */
router.get("/tasks/:id/attachments", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = asString(req.params.id).trim();
    if (!(await taskInCompany(taskId, u.companyId))) return res.status(404).json({ message: "Task not found" });

    const rows = await prisma.taskAttachment.findMany({
      where: { taskId, companyId: u.companyId },
      orderBy: { createdAt: "asc" },
    });
    res.json(rows.map(serializeAttachment));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load attachments" });
  }
});

/** POST /tasks/:id/attachments — multipart upload (field name: "file"). */
router.post(
  "/tasks/:id/attachments",
  requireAuth,
  taskAttachmentUpload.single("file"),
  async (req: AuthRequest, res: Response) => {
    const file = (req as unknown as { file?: Express.Multer.File }).file;
    try {
      const u = req.user!;
      const taskId = asString(req.params.id).trim();
      if (!file) return res.status(400).json({ message: "A file is required" });

      if (!(await taskInCompany(taskId, u.companyId))) {
        fs.unlink(file.path, () => undefined);
        return res.status(404).json({ message: "Task not found" });
      }

      const created = await prisma.taskAttachment.create({
        data: {
          companyId: u.companyId,
          taskId,
          uploadedByUserId: u.id,
          filePath: relativeAttachmentPath(file.filename),
          originalName: file.originalname || "file",
          mimeType: file.mimetype || "application/octet-stream",
          sizeBytes: file.size ?? 0,
        },
      });
      res.status(201).json(serializeAttachment(created));
    } catch (err: any) {
      if (file) fs.unlink(file.path, () => undefined);
      console.error(err);
      res.status(500).json({ message: err?.message || "Failed to upload attachment" });
    }
  }
);

/** GET /tasks/attachments/:attachmentId — download/preview (token allowed via query). */
router.get(
  "/tasks/attachments/:attachmentId",
  authQueryToken,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const attachmentId = asString(req.params.attachmentId).trim();
      if (!attachmentId) return res.status(400).json({ message: "attachmentId is required" });

      const row = await prisma.taskAttachment.findFirst({
        where: { id: attachmentId, companyId: u.companyId },
        select: { filePath: true, originalName: true, mimeType: true },
      });
      if (!row?.filePath) return res.status(404).json({ message: "Attachment not found" });

      const abs = absoluteAttachmentPath(row.filePath);
      if (!fs.existsSync(abs)) return res.status(404).json({ message: "File missing on server" });

      const name = safeBaseName(row.originalName || "download");
      const mime = row.mimeType || "application/octet-stream";
      const disposition = mime.startsWith("image/") ? "inline" : "attachment";
      res.setHeader("Content-Type", mime);
      res.setHeader("Content-Disposition", `${disposition}; filename="${name}"`);
      fs.createReadStream(abs).pipe(res);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load attachment" });
    }
  }
);

/** DELETE /tasks/attachments/:attachmentId */
router.delete("/tasks/attachments/:attachmentId", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const attachmentId = asString(req.params.attachmentId).trim();
    const row = await prisma.taskAttachment.findFirst({
      where: { id: attachmentId, companyId: u.companyId },
      select: { id: true, filePath: true },
    });
    if (!row) return res.status(404).json({ message: "Attachment not found" });

    await prisma.taskAttachment.delete({ where: { id: row.id } });
    const abs = absoluteAttachmentPath(row.filePath);
    fs.unlink(abs, () => undefined);
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete attachment" });
  }
});

export default router;
