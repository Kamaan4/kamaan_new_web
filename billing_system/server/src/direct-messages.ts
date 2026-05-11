import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { authQueryToken, requireAuth } from "./auth";
import { getUserDisplayId } from "./user-display-id";

const router = Router();

const pairStreams = new Map<string, Set<Response>>();

function pairChannelKey(companyId: string, userA: string, userB: string): string {
  const [x, y] = [userA, userB].sort();
  return `${companyId}:${x}:${y}`;
}

function serializeDm(m: {
  id: string;
  text: string;
  createdAt: Date;
  senderUserId: string;
  recipientUserId: string;
  senderName: string;
  senderDisplayId: string;
  sender?: { id: string; name: string | null; email: string } | null;
}) {
  return {
    id: m.id,
    text: m.text,
    createdAt: m.createdAt,
    senderUserId: m.senderUserId,
    recipientUserId: m.recipientUserId,
    senderName: m.senderName || m.sender?.name || m.sender?.email || "User",
    senderDisplayId: m.senderDisplayId || (m.sender?.id ? getUserDisplayId(m.sender.id) : ""),
    senderEmail: m.sender?.email || "",
  };
}

async function assertPeerInCompany(peerUserId: string, companyId: string): Promise<boolean> {
  const peer = await prisma.user.findFirst({
    where: { id: peerUserId, companyId },
    select: { id: true },
  });
  return !!peer;
}

/** GET /direct-messages?peerUserId= */
router.get("/direct-messages", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    const peerRaw = typeof req.query.peerUserId === "string" ? req.query.peerUserId.trim() : "";
    if (!peerRaw) return res.status(400).json({ message: "peerUserId is required" });

    if (!(await assertPeerInCompany(peerRaw, authUser.companyId))) {
      return res.status(404).json({ message: "User not found in your company" });
    }

    const messages = await prisma.directMessage.findMany({
      where: {
        companyId: authUser.companyId,
        OR: [
          { senderUserId: authUser.id, recipientUserId: peerRaw },
          { senderUserId: peerRaw, recipientUserId: authUser.id },
        ],
      },
      include: {
        sender: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    const rows = messages.map((m) => serializeDm({ ...m, sender: m.sender }));
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch direct messages" });
  }
});

/** SSE: GET /direct-messages/stream?peerUserId=&token= */
router.get("/direct-messages/stream", authQueryToken, requireAuth, async (req: Request, res: Response) => {
  const authUser: any = (req as any).user;
  const peerRaw = typeof req.query.peerUserId === "string" ? req.query.peerUserId.trim() : "";
  if (!peerRaw) {
    res.status(400).end();
    return;
  }

  const ok = await assertPeerInCompany(peerRaw, authUser.companyId);
  if (!ok) {
    res.status(404).end();
    return;
  }

  const key = pairChannelKey(authUser.companyId, authUser.id, peerRaw);

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
  res.write(`event: ping\ndata: {"ok":true}\n\n`);

  const set = pairStreams.get(key) ?? new Set<Response>();
  set.add(res);
  pairStreams.set(key, set);

  req.on("close", () => {
    const target = pairStreams.get(key);
    if (!target) return;
    target.delete(res);
    if (target.size === 0) pairStreams.delete(key);
  });
});

/** POST /direct-messages */
router.post("/direct-messages", requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    const peerUserId = typeof req.body?.peerUserId === "string" ? req.body.peerUserId.trim() : "";
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!peerUserId || !text) {
      return res.status(400).json({ message: "peerUserId and text are required" });
    }

    if (!(await assertPeerInCompany(peerUserId, authUser.companyId))) {
      return res.status(404).json({ message: "User not found in your company" });
    }

    const account = await prisma.user.findUnique({
      where: { id: authUser.id },
      select: { name: true, email: true },
    });
    const senderName = account?.name?.trim() || account?.email || authUser.email || "User";

    const created = await prisma.directMessage.create({
      data: {
        companyId: authUser.companyId,
        senderUserId: authUser.id,
        recipientUserId: peerUserId,
        text,
        senderName,
        senderDisplayId: getUserDisplayId(authUser.id),
      },
      include: {
        sender: { select: { id: true, name: true, email: true } },
      },
    });

    const payload = serializeDm({ ...created, sender: created.sender });
    const key = pairChannelKey(authUser.companyId, authUser.id, peerUserId);
    const listeners = pairStreams.get(key);
    if (listeners?.size) {
      const packet = `event: message\ndata: ${JSON.stringify(payload)}\n\n`;
      listeners.forEach((streamRes) => streamRes.write(packet));
    }

    res.status(201).json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to send direct message" });
  }
});

export default router;
