import fs from "fs";
import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { authQueryToken, requireAuth } from "./auth";
import { getUserDisplayId } from "./user-display-id";
import {
  absoluteGroupAttachmentPath,
  groupMessageUpload,
  relativeGroupAttachmentPath,
  safeBaseName,
} from "./group-message-uploads";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/group-messages", ...guardArea(["tasks.chat"]));
const companyStreams = new Map<string, Set<Response>>();

type GroupRow = {
  id: string;
  text: string;
  createdAt: Date;
  userId: string;
  senderName: string;
  senderDisplayId: string;
  attachmentPath?: string | null;
  attachmentOriginalName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
  user?: { id: string; name: string | null; email: string } | null;
};

function serializeMessage(m: GroupRow) {
  const hasAttachment = !!m.attachmentPath;
  return {
    id: m.id,
    text: m.text || "",
    createdAt: m.createdAt,
    senderUserId: m.userId,
    senderName: m.senderName || m.user?.name || m.user?.email || "User",
    senderDisplayId: m.senderDisplayId || (m.user?.id ? getUserDisplayId(m.user.id) : ""),
    senderEmail: m.user?.email || "",
    attachment: hasAttachment
      ? {
          name: m.attachmentOriginalName || "file",
          mimeType: m.attachmentMimeType || "application/octet-stream",
          sizeBytes: m.attachmentSizeBytes ?? 0,
          url: `/group-messages/attachments/${m.id}`,
        }
      : null,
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
    res.json(messages.map((m) => serializeMessage({ ...m, user: m.user })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch group messages" });
  }
});

router.get("/group-messages/attachments/:messageId", authQueryToken, requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    const messageId = typeof req.params.messageId === "string" ? req.params.messageId.trim() : "";
    if (!messageId) return res.status(400).json({ message: "messageId is required" });

    const row = await prisma.groupMessage.findFirst({
      where: { id: messageId, companyId: authUser.companyId },
      select: {
        attachmentPath: true,
        attachmentOriginalName: true,
        attachmentMimeType: true,
      },
    });
    if (!row?.attachmentPath) return res.status(404).json({ message: "Attachment not found" });

    const abs = absoluteGroupAttachmentPath(row.attachmentPath);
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

router.post("/group-messages", requireAuth, groupMessageUpload.single("file"), async (req: Request, res: Response) => {
  try {
    const authUser: any = (req as any).user;
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    const file = req.file;

    if (!text && !file) {
      return res.status(400).json({ message: "Message text or a file is required" });
    }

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
      attachmentPath = relativeGroupAttachmentPath(file.filename);
      attachmentOriginalName = file.originalname || file.filename;
      attachmentMimeType = file.mimetype;
      attachmentSizeBytes = file.size;
    }

    const created = await prisma.groupMessage.create({
      data: {
        companyId: authUser.companyId,
        userId: authUser.id,
        text,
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
        user: { select: { id: true, name: true, email: true } },
      },
    });

    const payload = serializeMessage({ ...created, user: created.user });
    const listeners = companyStreams.get(authUser.companyId);
    if (listeners?.size) {
      const packet = `event: message\ndata: ${JSON.stringify(payload)}\n\n`;
      listeners.forEach((streamRes) => streamRes.write(packet));
    }

    res.status(201).json(payload);
  } catch (err: any) {
    if (req.file) fs.unlink(req.file.path, () => undefined);
    console.error(err);
    res.status(500).json({ message: err?.message || "Failed to send group message" });
  }
});

export default router;
