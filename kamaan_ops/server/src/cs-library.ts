import crypto from "crypto";
import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import { listClientFiles, readClientImage, setUpClientFolder, uploadClientFile } from "./cs-drive";
import { logActivity } from "./cs-sync";

/**
 * Client services › Library: a client's Google Drive files and their Vault.
 *
 * The Vault is owner-only and must never be reachable from the Claude tools
 * (kamaan-mcp): do not add an MCP tool that calls any /vault route.
 */
const router = Router();

const view = [requireAuth, attachPermissions, requirePermission("client_services.view")] as const;
const manage = [requireAuth, attachPermissions, requirePermission("client_services.manage")] as const;

function ownerOnly(req: Request, res: Response, next: NextFunction) {
  if ((req as any).user?.role !== "OWNER") {
    return res.status(403).json({ message: "Only the account owner can open the Vault.", code: "PERMISSION_DENIED" });
  }
  next();
}
const vault = [requireAuth, ownerOnly] as const;

const text = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function ownedClient(req: Request) {
  const user: any = (req as any).user;
  return prisma.serviceClient.findFirst({ where: { id: String(req.params.id), companyId: user.companyId } });
}

// --- Files (Google Drive) ---

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } }).single("file");

router.get("/service-clients/:id/files", ...view, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    if (!client.driveFolderId) return res.json({ ready: false });
    const folderId = typeof req.query.folderId === "string" ? req.query.folderId : undefined;
    res.json({ ready: true, ...(await listClientFiles(client.companyId, client.driveFolderId, folderId)) });
  } catch (err: any) {
    res.status(502).json({ message: err?.message || "Could not read Google Drive" });
  }
});

router.post("/service-clients/:id/files/setup", ...manage, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const folderId = await setUpClientFolder(client.companyId, client.id);
    if (!client.driveFolderId) await logActivity(client.id, (req as any).user.email, "Created the Google Drive folder");
    res.json({ ready: true, ...(await listClientFiles(client.companyId, folderId)) });
  } catch (err: any) {
    res.status(502).json({ message: err?.message || "Could not set up Google Drive" });
  }
});

router.post("/service-clients/:id/files/upload", ...manage, (req: Request, res: Response) => {
  upload(req, res, async (uploadErr: unknown) => {
    try {
      if (uploadErr) return res.status(400).json({ message: "That file could not be uploaded. The limit is 25 MB." });
      const client = await ownedClient(req);
      if (!client) return res.status(404).json({ message: "Client not found" });
      if (!client.driveFolderId) return res.status(400).json({ message: "Set up the client's Drive folder first." });
      const file = (req as any).file as { originalname: string; mimetype: string; buffer: Buffer } | undefined;
      const folderId = text(req.body?.folderId, 200);
      if (!file || !folderId) return res.status(400).json({ message: "Choose a file and a folder." });
      const saved = await uploadClientFile(client.companyId, client.driveFolderId, folderId, {
        name: file.originalname,
        mimeType: file.mimetype || "application/octet-stream",
        data: file.buffer,
      });
      await logActivity(client.id, (req as any).user.email, `Uploaded ${saved.name}`);
      res.status(201).json(saved);
    } catch (err: any) {
      res.status(502).json({ message: err?.message || "Upload to Google Drive failed" });
    }
  });
});

router.get("/service-clients/:id/files/:fileId/image", ...view, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client?.driveFolderId) return res.status(404).json({ message: "Not found" });
    const image = await readClientImage(client.companyId, client.driveFolderId, String(req.params.fileId));
    res.setHeader("Content-Type", image.mimeType);
    res.setHeader("Cache-Control", "private, max-age=300");
    res.send(image.data);
  } catch (err: any) {
    res.status(502).json({ message: err?.message || "Could not load the image" });
  }
});

// --- Vault ---

/** Key from the server environment only; a leaked database alone reveals nothing. */
function vaultKey(): Buffer {
  const material = (process.env.SECRETS_ENCRYPTION_KEY || process.env.JWT_SECRET || "").trim();
  if (!material) throw new Error("No encryption key available.");
  return crypto.createHash("sha256").update(`client-vault:${material}`).digest();
}

function seal(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", vaultKey(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), body.toString("base64")].join(":");
}

function unseal(stored: string): string {
  const [version, iv, tag, body] = stored.split(":");
  if (version !== "v1" || !iv || !tag || body === undefined) throw new Error("This entry can't be read.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", vaultKey(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString("utf8");
}

const ENTRY_FIELDS = { id: true, name: true, username: true, url: true, notes: true, updatedAt: true } as const;

async function vaultLog(serviceClientId: string, entryName: string, action: string, req: Request) {
  await prisma.serviceClientVaultLog.create({
    data: { serviceClientId, entryName, action, userEmail: (req as any).user.email },
  });
}

router.get("/service-clients/:id/vault", ...vault, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const [entries, log] = await Promise.all([
      prisma.serviceClientVaultEntry.findMany({ where: { serviceClientId: client.id }, orderBy: { name: "asc" }, select: ENTRY_FIELDS }),
      prisma.serviceClientVaultLog.findMany({ where: { serviceClientId: client.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    ]);
    res.json({ entries, log });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to open the Vault" });
  }
});

router.post("/service-clients/:id/vault", ...vault, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const body = req.body || {};
    const name = text(body.name, 200);
    const password = typeof body.password === "string" ? body.password : "";
    if (!name) return res.status(400).json({ message: "Say what this login is for." });
    if (!password) return res.status(400).json({ message: "Enter the password." });
    const entry = await prisma.serviceClientVaultEntry.create({
      data: {
        serviceClientId: client.id,
        name,
        username: text(body.username, 300),
        secretEnc: seal(password.slice(0, 2000)),
        url: text(body.url, 500) || null,
        notes: text(body.notes, 2000) || null,
      },
      select: ENTRY_FIELDS,
    });
    await vaultLog(client.id, name, "ADDED", req);
    res.status(201).json(entry);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save the login" });
  }
});

router.patch("/service-clients/:id/vault/:entryId", ...vault, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const existing = await prisma.serviceClientVaultEntry.findFirst({ where: { id: String(req.params.entryId), serviceClientId: client.id } });
    if (!existing) return res.status(404).json({ message: "Login not found" });
    const body = req.body || {};
    const name = text(body.name, 200);
    if (!name) return res.status(400).json({ message: "Say what this login is for." });
    const password = typeof body.password === "string" ? body.password : "";
    const entry = await prisma.serviceClientVaultEntry.update({
      where: { id: existing.id },
      data: {
        name,
        username: text(body.username, 300),
        url: text(body.url, 500) || null,
        notes: text(body.notes, 2000) || null,
        // Blank password = keep the current one.
        ...(password ? { secretEnc: seal(password.slice(0, 2000)) } : {}),
      },
      select: ENTRY_FIELDS,
    });
    await vaultLog(client.id, name, "EDITED", req);
    res.json(entry);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update the login" });
  }
});

router.post("/service-clients/:id/vault/:entryId/reveal", ...vault, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const entry = await prisma.serviceClientVaultEntry.findFirst({ where: { id: String(req.params.entryId), serviceClientId: client.id } });
    if (!entry) return res.status(404).json({ message: "Login not found" });
    const password = unseal(entry.secretEnc);
    await vaultLog(client.id, entry.name, "REVEALED", req);
    res.setHeader("Cache-Control", "no-store");
    res.json({ password });
  } catch (err: any) {
    console.error("[vault] reveal failed:", err?.message || err);
    res.status(500).json({ message: "This login could not be unlocked." });
  }
});

router.delete("/service-clients/:id/vault/:entryId", ...vault, async (req: Request, res: Response) => {
  try {
    const client = await ownedClient(req);
    if (!client) return res.status(404).json({ message: "Client not found" });
    const entry = await prisma.serviceClientVaultEntry.findFirst({ where: { id: String(req.params.entryId), serviceClientId: client.id } });
    if (!entry) return res.status(404).json({ message: "Login not found" });
    await prisma.serviceClientVaultEntry.delete({ where: { id: entry.id } });
    await vaultLog(client.id, entry.name, "REMOVED", req);
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to remove the login" });
  }
});

export default router;
