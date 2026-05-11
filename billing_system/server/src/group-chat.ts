import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { authQueryToken, requireAuth } from "./auth";
import { getUserDisplayId } from "./user-display-id";

const router = Router();
const companyStreams = new Map<string, Set<Response>>();

function serializeMessage(m: any) {
  return {
    id: m.id,
    text: m.text,
    createdAt: m.createdAt,
    senderUserId: m.userId,
    senderName: m.senderName || m.user?.name || m.user?.email || "User",
    senderDisplayId: m.senderDisplayId || (m.user?.id ? getUserDisplayId(m.user.id) : ""),
    senderEmail: m.user?.email || "",
  };
}

router.get("/group-messages", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    const messages = await prisma.groupMessage.findMany({
      where: { companyId: authUser.companyId },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    res.json(messages.map(serializeMessage));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch group messages" });
  }
});

router.get("/group-messages/stream", authQueryToken, requireAuth, async (req: Request, res: Response) => {
  const authUser: any = (req as any).user;
  const companyId = authUser.companyId as string;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
  res.write(`event: ping\ndata: {"ok":true}\n\n`);

  const set = companyStreams.get(companyId) ?? new Set<Response>();
  set.add(res);
  companyStreams.set(companyId, set);

  req.on("close", () => {
    const target = companyStreams.get(companyId);
    if (!target) return;
    target.delete(res);
    if (target.size === 0) companyStreams.delete(companyId);
  });
});

router.post("/group-messages", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) return res.status(400).json({ message: "Message text is required" });

    const created = await prisma.groupMessage.create({
      data: {
        companyId: authUser.companyId,
        userId: authUser.id,
        text,
        senderName: authUser.email || "User",
        senderDisplayId: getUserDisplayId(authUser.id),
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!created.senderName || created.senderName === authUser.email) {
      const account = await prisma.user.findUnique({
        where: { id: authUser.id },
        select: { name: true, email: true },
      });
      if (account && created.senderName !== (account.name || account.email || "User")) {
        await prisma.groupMessage.update({
          where: { id: created.id },
          data: { senderName: account.name || account.email || "User" },
        });
        created.senderName = account.name || account.email || "User";
      }
    }

    const payload = serializeMessage(created);
    const listeners = companyStreams.get(authUser.companyId);
    if (listeners?.size) {
      const packet = `event: message\ndata: ${JSON.stringify(payload)}\n\n`;
      listeners.forEach((streamRes) => streamRes.write(packet));
    }

    res.status(201).json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to send group message" });
  }
});

export default router;

