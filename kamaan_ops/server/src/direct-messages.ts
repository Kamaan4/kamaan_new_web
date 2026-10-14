import fs from "fs";
import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { authQueryToken, requireAuth } from "./auth";
import { getUserDisplayId } from "./user-display-id";
import {
  absoluteAttachmentPath,
  directMessageUpload,
  relativeAttachmentPath,
  safeBaseName,
} from "./direct-message-uploads";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/direct-messages", ...guardArea(["tasks.chat"]));

const DIRECT_MESSAGE = "DIRECT_MESSAGE";

const pairStreams = new Map<string, Set<Response>>();

function pairChannelKey(companyId: string, userA: string, userB: string): string {
  const [x, y] = [userA, userB].sort();
  return `${companyId}:${x}:${y}`;
}

type DmRow = {
  id: string;
  text: string;
  createdAt: Date;
  senderUserId: string;
  recipientUserId: string;
  senderName: string;
  senderDisplayId: string;
  attachmentPath?: string | null;
  attachmentOriginalName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
  sender?: { id: string; name: string | null; email: string } | null;
};

function serializeDm(m: DmRow) {
  const hasAttachment = !!m.attachmentPath;
  return {
    id: m.id,
    text: m.text || "",
    createdAt: m.createdAt,
    senderUserId: m.senderUserId,
    recipientUserId: m.recipientUserId,
    senderName: m.senderName || m.sender?.name || m.sender?.email || "User",
    senderDisplayId: m.senderDisplayId || (m.sender?.id ? getUserDisplayId(m.sender.id) : ""),
    senderEmail: m.sender?.email || "",
    attachment: hasAttachment
      ? {
          name: m.attachmentOriginalName || "file",
          mimeType: m.attachmentMimeType || "application/octet-stream",
          sizeBytes: m.attachmentSizeBytes ?? 0,
          url: `/direct-messages/attachments/${m.id}`,
        }
      : null,
  };
}

async function assertPeerInCompany(peerUserId: string, companyId: string): Promise<boolean> {
  const peer = await prisma.user.findFirst({
    where: { id: peerUserId, companyId },
    select: { id: true },
  });
  return !!peer;
}

async function userCanAccessMessage(authUser: { id: string; companyId: string }, messageId: string) {
  const row = await prisma.directMessage.findFirst({
    where: {
      id: messageId,
      companyId: authUser.companyId,
      OR: [{ senderUserId: authUser.id }, { recipientUserId: authUser.id }],
    },
    select: { attachmentPath: true, attachmentOriginalName: true, attachmentMimeType: true },
  });
  return row;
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

    res.json(messages.map((m) => serializeDm({ ...m, sender: m.sender })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch direct messages" });
  }
});

/** GET /direct-messages/attachments/:messageId */
router.get("/direct-messages/attachments/:messageId", authQueryToken, requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    const messageId = typeof req.params.messageId === "string" ? req.params.messageId.trim() : "";
    if (!messageId) return res.status(400).json({ message: "messageId is required" });

    const row = await userCanAccessMessage(authUser, messageId);
    if (!row?.attachmentPath) return res.status(404).json({ message: "Attachment not found" });

    const abs = absoluteAttachmentPath(row.attachmentPath);
    if (!fs.existsSync(abs)) return res.status(404).json({ message: "File missing on server" });

    const name = safeBaseName(row.attachmentOriginalName || "download");
    const mime = row.attachmentMimeType || "application/octet-stream";
    const disposition = mime.startsWith("image/") ? "inline" : "attachment";
    res.setHeader("Content-Type", mime);
    res.setHeader("Content-Disposition", `${disposition}; filename="${name}"`);
    fs.createReadStream(abs).pipe(res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load attachment" });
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

async function createAndBroadcast(
  authUser: { id: string; companyId: string; email?: string },
  peerUserId: string,
  text: string,
  file?: Express.Multer.File
) {
  const account = await prisma.user.findUnique({
    where: { id: authUser.id },
    select: { name: true, email: true },
  });
  const senderName = account?.name?.trim() || account?.email || authUser.email || "User";

  let attachmentPath: string | undefined;
  let attachmentOriginalName: string | undefined;
  let attachmentMimeType: string | undefined;
  let attachmentSizeBytes: number | undefined;

  if (file) {
    attachmentPath = relativeAttachmentPath(file.filename);
    attachmentOriginalName = file.originalname || file.filename;
    attachmentMimeType = file.mimetype;
    attachmentSizeBytes = file.size;
  }

  const created = await prisma.directMessage.create({
    data: {
      companyId: authUser.companyId,
      senderUserId: authUser.id,
      recipientUserId: peerUserId,
      text: text.trim(),
      senderName,
      senderDisplayId: getUserDisplayId(authUser.id),
      ...(file
        ? {
            attachmentPath: attachmentPath!,
            attachmentOriginalName: attachmentOriginalName!,
            attachmentMimeType: attachmentMimeType!,
            attachmentSizeBytes: attachmentSizeBytes!,
          }
        : {}),
    },
    include: {
      sender: { select: { id: true, name: true, email: true } },
    },
  });

  const preview = text.trim()
    ? text.trim().slice(0, 240)
    : file
      ? `Sent a file: ${attachmentOriginalName || "attachment"}`
      : "Sent a message";

  await prisma.workspaceNotification.create({
    data: {
      companyId: authUser.companyId,
      userId: peerUserId,
      actorUserId: authUser.id,
      type: DIRECT_MESSAGE,
      title: `${senderName} sent you a message`,
      body: preview,
      taskLocalRef: `dm:${authUser.id}`,
    },
  });

  const payload = serializeDm({ ...created, sender: created.sender ?? null });
  const key = pairChannelKey(authUser.companyId, authUser.id, peerUserId);
  const listeners = pairStreams.get(key);
  if (listeners?.size) {
    const packet = `event: message\ndata: ${JSON.stringify(payload)}\n\n`;
    listeners.forEach((streamRes) => streamRes.write(packet));
  }
  return payload;
}

/** POST /direct-messages — JSON { peerUserId, text } or multipart with optional file */
router.post("/direct-messages", requireAuth, directMessageUpload.single("file"), async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    const peerUserId = typeof req.body?.peerUserId === "string" ? req.body.peerUserId.trim() : "";
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    const file = req.file;

    if (!peerUserId) {
      if (file) fs.unlink(file.path, () => undefined);
      return res.status(400).json({ message: "peerUserId is required" });
    }
    if (!text && !file) {
      return res.status(400).json({ message: "Message text or a file is required" });
    }

    if (!(await assertPeerInCompany(peerUserId, authUser.companyId))) {
      if (file) fs.unlink(file.path, () => undefined);
      return res.status(404).json({ message: "User not found in your company" });
    }

    const payload = await createAndBroadcast(authUser, peerUserId, text, file);
    res.status(201).json(payload);
  } catch (err: any) {
    if (req.file) fs.unlink(req.file.path, () => undefined);
    console.error(err);
    res.status(500).json({ message: err?.message || "Failed to send direct message" });
  }
});

export default router;
