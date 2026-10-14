import { Router, Response } from "express";
import prisma from "./prisma";
import { AuthRequest, requireAuth } from "./auth";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/time", ...guardArea(["tasks.view"]));

function str(v: unknown, fb = ""): string {
  return typeof v === "string" ? v : fb;
}
function intOr(v: unknown, fb = 0): number {
  const n = typeof v === "number" ? v : Number.parseInt(String(v), 10);
  return Number.isFinite(n) ? n : fb;
}

function serializeEntry(e: any) {
  return {
    id: e.id,
    taskId: e.taskId,
    userId: e.userId,
    startedAt: e.startedAt ? e.startedAt.toISOString() : null,
    endedAt: e.endedAt ? e.endedAt.toISOString() : null,
    durationSeconds: e.durationSeconds ?? 0,
    billable: !!e.billable,
    source: e.source ?? "TIMER",
    note: e.note ?? null,
    running: !e.endedAt,
  };
}

/** Stop every running timer for a user; returns how many were stopped. */
async function stopRunningForUser(companyId: string, userId: string, at: Date): Promise<number> {
  const running = await prisma.taskTimeEntry.findMany({
    where: { companyId, userId, endedAt: null },
  });
  for (const e of running) {
    const secs = Math.max(0, Math.round((at.getTime() - e.startedAt.getTime()) / 1000));
    await prisma.taskTimeEntry.update({ where: { id: e.id }, data: { endedAt: at, durationSeconds: secs } });
  }
  return running.length;
}

/**
 * Time tracked + the caller's running timer, per task. Used by the task list so
 * the "Time tracked" column shows totals and a live timer.
 */
export async function timeStatsForTasks(
  companyId: string,
  userId: string,
  taskIds: string[]
): Promise<Record<string, { trackedSeconds: number; running: { entryId: string; startedAt: string } | null }>> {
  const out: Record<string, { trackedSeconds: number; running: { entryId: string; startedAt: string } | null }> = {};
  for (const id of taskIds) out[id] = { trackedSeconds: 0, running: null };
  if (!taskIds.length) return out;

  const entries = await prisma.taskTimeEntry.findMany({
    where: { companyId, taskId: { in: taskIds } },
    select: { id: true, taskId: true, userId: true, startedAt: true, endedAt: true, durationSeconds: true },
  });
  const now = Date.now();
  for (const e of entries) {
    const bucket = out[e.taskId];
    if (!bucket) continue;
    if (e.endedAt) {
      bucket.trackedSeconds += e.durationSeconds;
    } else {
      // running entry: count live elapsed; surface it if it's the caller's
      bucket.trackedSeconds += Math.max(0, Math.round((now - e.startedAt.getTime()) / 1000));
      if (e.userId === userId) bucket.running = { entryId: e.id, startedAt: e.startedAt.toISOString() };
    }
  }
  return out;
}

/** True if the task exists in the user's company. */
async function taskInCompany(taskId: string, companyId: string): Promise<boolean> {
  const t = await prisma.task.findFirst({ where: { id: taskId, companyId }, select: { id: true } });
  return !!t;
}

/** GET /time/current — the caller's running timer, or null. */
router.get("/time/current", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const running = await prisma.taskTimeEntry.findFirst({
      where: { companyId: u.companyId, userId: u.id, endedAt: null },
      orderBy: { startedAt: "desc" },
      include: { task: { select: { title: true } } },
    });
    if (!running) return res.json(null);
    res.json({ ...serializeEntry(running), taskTitle: running.task?.title ?? "" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load timer" });
  }
});

/** POST /tasks/:id/time/start — start a timer (stops any other running timer first). */
router.post("/tasks/:id/time/start", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = str(req.params.id).trim();
    if (!(await taskInCompany(taskId, u.companyId))) return res.status(404).json({ message: "Task not found" });

    const now = new Date();
    await stopRunningForUser(u.companyId, u.id, now); // one timer at a time
    const created = await prisma.taskTimeEntry.create({
      data: { companyId: u.companyId, taskId, userId: u.id, startedAt: now, source: "TIMER" },
    });
    res.status(201).json(serializeEntry(created));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to start timer" });
  }
});

/** POST /time/stop — stop the caller's running timer (any task). */
router.post("/time/stop", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const count = await stopRunningForUser(u.companyId, u.id, new Date());
    res.json({ stopped: count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to stop timer" });
  }
});

/** POST /tasks/:id/time — manual time entry { minutes?, seconds?, billable?, note?, startedAt? }. */
router.post("/tasks/:id/time", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = str(req.params.id).trim();
    if (!(await taskInCompany(taskId, u.companyId))) return res.status(404).json({ message: "Task not found" });

    const body = (req.body || {}) as Record<string, unknown>;
    const seconds = body.seconds != null ? intOr(body.seconds) : intOr(body.minutes) * 60;
    if (seconds <= 0) return res.status(400).json({ message: "A positive duration is required" });

    const startedAt = body.startedAt ? new Date(String(body.startedAt)) : new Date(Date.now() - seconds * 1000);
    const start = Number.isNaN(startedAt.getTime()) ? new Date(Date.now() - seconds * 1000) : startedAt;
    const endedAt = new Date(start.getTime() + seconds * 1000);

    const created = await prisma.taskTimeEntry.create({
      data: {
        companyId: u.companyId,
        taskId,
        userId: u.id,
        startedAt: start,
        endedAt,
        durationSeconds: seconds,
        billable: typeof body.billable === "boolean" ? body.billable : true,
        source: "MANUAL",
        note: str(body.note).slice(0, 500) || null,
      },
    });
    res.status(201).json(serializeEntry(created));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add time" });
  }
});

/** GET /tasks/:id/time — all entries on a task (with who logged them). */
router.get("/tasks/:id/time", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const taskId = str(req.params.id).trim();
    if (!(await taskInCompany(taskId, u.companyId))) return res.status(404).json({ message: "Task not found" });

    const rows = await prisma.taskTimeEntry.findMany({
      where: { companyId: u.companyId, taskId },
      orderBy: { startedAt: "desc" },
      include: { user: { select: { name: true, email: true } } },
    });
    res.json(
      rows.map((e) => ({ ...serializeEntry(e), userName: e.user?.name?.trim() || e.user?.email || "Someone" }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load time entries" });
  }
});

/** DELETE /time/:entryId — remove an entry (own entry, or admin/owner). */
router.delete("/time/:entryId", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const id = str(req.params.entryId).trim();
    const entry = await prisma.taskTimeEntry.findFirst({
      where: { id, companyId: u.companyId },
      select: { id: true, userId: true },
    });
    if (!entry) return res.status(404).json({ message: "Entry not found" });
    const isAdmin = u.role === "OWNER" || u.role === "ADMIN";
    if (entry.userId !== u.id && !isAdmin) return res.status(403).json({ message: "Not your time entry" });

    await prisma.taskTimeEntry.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete entry" });
  }
});

export default router;
