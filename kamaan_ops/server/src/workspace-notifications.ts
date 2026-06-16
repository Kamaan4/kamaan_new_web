import { Router, Response } from "express";
import prisma from "./prisma";
import { AuthRequest, requireAuth } from "./auth";

const router = Router();

const TASK_ASSIGNED = "TASK_ASSIGNED";
const DIRECT_MESSAGE = "DIRECT_MESSAGE";

router.get("/workspace-notifications", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const rows = await prisma.workspaceNotification.findMany({
      where: { userId: u.id, companyId: u.companyId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
    });
    res.json(
      rows.map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        body: r.body,
        taskLocalRef: r.taskLocalRef,
        readAt: r.readAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        actor: r.actor ? { id: r.actor.id, name: r.actor.name, email: r.actor.email } : null,
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load notifications" });
  }
});

/** Mark DM notifications from a given peer as read (opening that chat). */
router.patch("/workspace-notifications/read-dm", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const peerUserId = typeof req.query.peerUserId === "string" ? req.query.peerUserId.trim() : "";
    if (!peerUserId) return res.status(400).json({ message: "peerUserId is required" });

    await prisma.workspaceNotification.updateMany({
      where: {
        userId: u.id,
        companyId: u.companyId,
        type: DIRECT_MESSAGE,
        taskLocalRef: `dm:${peerUserId}`,
        readAt: null,
      },
      data: { readAt: new Date() },
    });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update notifications" });
  }
});

router.patch("/workspace-notifications/read-all", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    await prisma.workspaceNotification.updateMany({
      where: { userId: u.id, companyId: u.companyId, readAt: null },
      data: { readAt: new Date() },
    });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to clear notifications" });
  }
});

router.patch("/workspace-notifications/:id/read", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
    if (!id) return res.status(400).json({ message: "Invalid id" });

    const updated = await prisma.workspaceNotification.updateMany({
      where: { id, userId: u.id, companyId: u.companyId },
      data: { readAt: new Date() },
    });
    if (updated.count === 0) return res.status(404).json({ message: "Not found" });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update notification" });
  }
});

/** Create a task-assignment alert for a colleague (same company). */
router.post("/workspace-notifications/task-assigned", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.user!;
    const recipientUserId = typeof req.body?.recipientUserId === "string" ? req.body.recipientUserId.trim() : "";
    const taskTitle = typeof req.body?.taskTitle === "string" ? req.body.taskTitle.trim() : "";
    const taskLocalRef =
      typeof req.body?.taskLocalRef === "string" && req.body.taskLocalRef.trim() ? req.body.taskLocalRef.trim() : null;

    if (!recipientUserId || !taskTitle) {
      return res.status(400).json({ message: "recipientUserId and taskTitle are required" });
    }
    if (recipientUserId === u.id) {
      return res.status(400).json({ message: "Cannot notify yourself" });
    }

    const recipient = await prisma.user.findFirst({
      where: { id: recipientUserId, companyId: u.companyId },
      select: { id: true, name: true, email: true },
    });
    if (!recipient) return res.status(404).json({ message: "Recipient not found in your company" });

    const actor = await prisma.user.findUnique({
      where: { id: u.id },
      select: { name: true, email: true },
    });
    const who = actor?.name?.trim() || actor?.email || "Someone";

    const created = await prisma.workspaceNotification.create({
      data: {
        companyId: u.companyId,
        userId: recipient.id,
        actorUserId: u.id,
        type: TASK_ASSIGNED,
        title: `${who} assigned you a task`,
        body: taskTitle,
        taskLocalRef,
      },
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
    });

    res.status(201).json({
      id: created.id,
      type: created.type,
      title: created.title,
      body: created.body,
      taskLocalRef: created.taskLocalRef,
      readAt: null,
      createdAt: created.createdAt.toISOString(),
      actor: created.actor ? { id: created.actor.id, name: created.actor.name, email: created.actor.email } : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create notification" });
  }
});

export default router;
