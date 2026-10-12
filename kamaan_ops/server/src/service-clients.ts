import { Router, Response } from "express";
import prisma from "./prisma";
import { AuthRequest, requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import { logActivity } from "./cs-sync";

/**
 * Client services mode — the clients whose marketing accounts Kamaan manages.
 * Separate from billing `Client` rows and the CRM: nothing here reads or writes those.
 */
const router = Router();

const SERVICES = ["GSC", "GA4", "GOOGLE_ADS", "META_ADS", "META_PAGE", "INSTAGRAM"];
const STATUSES = ["ACTIVE", "ARCHIVED"];

function text(v: unknown, max = 500): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function optText(v: unknown, max = 500): string | null {
  return text(v, max) || null;
}
/** "YYYY-MM-DD" → Date, empty → null, anything else → undefined (invalid). */
function parseDay(v: unknown): Date | null | undefined {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(v)) return undefined;
  const d = new Date(`${v.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

type BrandKit = { colors: { name: string; hex: string }[]; fonts: { heading: string; body: string } };

/** Validates the Brand kit payload; null if a colour is not a hex code. */
function parseBrandKit(raw: unknown): BrandKit | null {
  const src = (raw && typeof raw === "object" ? raw : {}) as { colors?: unknown; fonts?: { heading?: unknown; body?: unknown } };
  const colors: BrandKit["colors"] = [];
  for (const c of Array.isArray(src.colors) ? src.colors.slice(0, 12) : []) {
    const hex = text((c as any)?.hex, 9);
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
    colors.push({ name: text((c as any)?.name, 60), hex: hex.toUpperCase() });
  }
  return { colors, fonts: { heading: text(src.fonts?.heading, 100), body: text(src.fonts?.body, 100) } };
}

const DETAIL_INCLUDE = {
  connections: { orderBy: { createdAt: "asc" as const } },
  infoItems: { orderBy: { createdAt: "asc" as const } },
  linkedClient: { select: { id: true, displayName: true, clientNumber: true } },
};

/** The agency client to link to, checked against the caller's company. `undefined` = not allowed. */
async function resolveLinkedClient(companyId: string, raw: unknown): Promise<string | null | undefined> {
  if (raw === null || raw === "") return null;
  if (typeof raw !== "string") return undefined;
  const found = await prisma.client.findFirst({ where: { id: raw, companyId }, select: { id: true } });
  return found ? found.id : undefined;
}

/** The service client named in the URL, if it belongs to the caller's company. */
async function findOwned(req: AuthRequest) {
  return prisma.serviceClient.findFirst({
    where: { id: String(req.params.id), companyId: req.user!.companyId },
  });
}

router.get(
  "/service-clients",
  requireAuth,
  attachPermissions,
  requirePermission("client_services.view"),
  async (req: AuthRequest, res: Response) => {
    try {
      const clients = await prisma.serviceClient.findMany({
        where: { companyId: req.user!.companyId },
        orderBy: { name: "asc" },
        include: { connections: { orderBy: { createdAt: "asc" } } },
      });
      res.json(clients);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load clients" });
    }
  }
);

router.post(
  "/service-clients",
  requireAuth,
  attachPermissions,
  requirePermission("client_services.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body || {};
      const name = text(body.name, 200);
      if (!name) return res.status(400).json({ message: "Client name is required" });
      const linkedClientId = await resolveLinkedClient(req.user!.companyId, body.linkedClientId ?? null);
      if (linkedClientId === undefined) return res.status(400).json({ message: "That agency client was not found." });
      const created = await prisma.serviceClient.create({
        data: {
          companyId: req.user!.companyId,
          linkedClientId,
          name,
          website: optText(body.website, 300),
          industry: optText(body.industry, 200),
        },
        include: DETAIL_INCLUDE,
      });
      res.status(201).json(created);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to add client" });
    }
  }
);

router.get(
  "/service-clients/:id",
  requireAuth,
  attachPermissions,
  requirePermission("client_services.view"),
  async (req: AuthRequest, res: Response) => {
    try {
      const client = await prisma.serviceClient.findFirst({
        where: { id: String(req.params.id), companyId: req.user!.companyId },
        include: DETAIL_INCLUDE,
      });
      if (!client) return res.status(404).json({ message: "Client not found" });
      res.json(client);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load client" });
    }
  }
);

router.patch(
  "/service-clients/:id",
  requireAuth,
  attachPermissions,
  requirePermission("client_services.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const existing = await findOwned(req);
      if (!existing) return res.status(404).json({ message: "Client not found" });
      const body = req.body || {};
      const data: {
        name?: string;
        website?: string | null;
        industry?: string | null;
        notes?: string | null;
        status?: string;
        adSpendCapCents?: number | null;
        brandKit?: BrandKit;
        linkedClientId?: string | null;
      } = {};
      if ("linkedClientId" in body) {
        const linkedClientId = await resolveLinkedClient(existing.companyId, body.linkedClientId);
        if (linkedClientId === undefined) return res.status(400).json({ message: "That agency client was not found." });
        data.linkedClientId = linkedClientId;
      }
      if ("name" in body) {
        const name = text(body.name, 200);
        if (!name) return res.status(400).json({ message: "Client name is required" });
        data.name = name;
      }
      if ("website" in body) data.website = optText(body.website, 300);
      if ("industry" in body) data.industry = optText(body.industry, 200);
      if ("notes" in body) data.notes = optText(body.notes, 20000);
      if ("adSpendCapCents" in body) {
        // null = use the company default.
        const cents = body.adSpendCapCents === null ? null : Math.round(Number(body.adSpendCapCents));
        if (cents !== null && !(Number.isFinite(cents) && cents >= 0)) {
          return res.status(400).json({ message: "The spending cap must be zero or more." });
        }
        data.adSpendCapCents = cents;
      }
      if ("brandKit" in body) {
        const kit = parseBrandKit(body.brandKit);
        if (!kit) return res.status(400).json({ message: "Colours must be codes like #1A2B3C." });
        data.brandKit = kit;
      }
      if ("status" in body) {
        if (!STATUSES.includes(body.status)) return res.status(400).json({ message: "Unknown status" });
        data.status = body.status;
      }
      const updated = await prisma.serviceClient.update({
        where: { id: existing.id },
        data,
        include: DETAIL_INCLUDE,
      });
      res.json(updated);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to update client" });
    }
  }
);

// --- Connections: which external account belongs to this client ---

router.post(
  "/service-clients/:id/connections",
  requireAuth,
  attachPermissions,
  requirePermission("client_services.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const client = await findOwned(req);
      if (!client) return res.status(404).json({ message: "Client not found" });
      const body = req.body || {};
      const service = text(body.service, 40);
      const externalId = text(body.externalId, 300);
      if (!SERVICES.includes(service)) return res.status(400).json({ message: "Unknown service" });
      if (!externalId) return res.status(400).json({ message: "Account ID is required" });
      const created = await prisma.serviceClientConnection.create({
        data: { serviceClientId: client.id, service, externalId, label: optText(body.label, 200) },
      });
      await logActivity(client.id, req.user!.email, `Linked ${service} account ${externalId}`);
      res.status(201).json(created);
    } catch (err) {
      if (isUniqueViolation(err)) {
        return res.status(409).json({ message: "That account is already linked to this client" });
      }
      console.error(err);
      res.status(500).json({ message: "Failed to link account" });
    }
  }
);

router.delete(
  "/service-clients/:id/connections/:connectionId",
  requireAuth,
  attachPermissions,
  requirePermission("client_services.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const client = await findOwned(req);
      if (!client) return res.status(404).json({ message: "Client not found" });
      const { count } = await prisma.serviceClientConnection.deleteMany({
        where: { id: String(req.params.connectionId), serviceClientId: client.id },
      });
      if (count === 0) return res.status(404).json({ message: "Connection not found" });
      res.status(204).end();
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to unlink account" });
    }
  }
);

// --- Key info: contacts, registrar, hosting, renewal dates ---

router.post(
  "/service-clients/:id/info-items",
  requireAuth,
  attachPermissions,
  requirePermission("client_services.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const client = await findOwned(req);
      if (!client) return res.status(404).json({ message: "Client not found" });
      const body = req.body || {};
      const label = text(body.label, 200);
      if (!label) return res.status(400).json({ message: "A label is required" });
      const expiresOn = parseDay(body.expiresOn);
      if (expiresOn === undefined) return res.status(400).json({ message: "Date must be YYYY-MM-DD" });
      const created = await prisma.serviceClientInfoItem.create({
        data: { serviceClientId: client.id, label, value: text(body.value, 2000), expiresOn },
      });
      res.status(201).json(created);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to add key info" });
    }
  }
);

router.patch(
  "/service-clients/:id/info-items/:itemId",
  requireAuth,
  attachPermissions,
  requirePermission("client_services.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const client = await findOwned(req);
      if (!client) return res.status(404).json({ message: "Client not found" });
      const item = await prisma.serviceClientInfoItem.findFirst({
        where: { id: String(req.params.itemId), serviceClientId: client.id },
      });
      if (!item) return res.status(404).json({ message: "Key info not found" });
      const body = req.body || {};
      const data: { label?: string; value?: string; expiresOn?: Date | null } = {};
      if ("label" in body) {
        const label = text(body.label, 200);
        if (!label) return res.status(400).json({ message: "A label is required" });
        data.label = label;
      }
      if ("value" in body) data.value = text(body.value, 2000);
      if ("expiresOn" in body) {
        const expiresOn = parseDay(body.expiresOn);
        if (expiresOn === undefined) return res.status(400).json({ message: "Date must be YYYY-MM-DD" });
        data.expiresOn = expiresOn;
      }
      const updated = await prisma.serviceClientInfoItem.update({ where: { id: item.id }, data });
      res.json(updated);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to update key info" });
    }
  }
);

router.delete(
  "/service-clients/:id/info-items/:itemId",
  requireAuth,
  attachPermissions,
  requirePermission("client_services.manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const client = await findOwned(req);
      if (!client) return res.status(404).json({ message: "Client not found" });
      const { count } = await prisma.serviceClientInfoItem.deleteMany({
        where: { id: String(req.params.itemId), serviceClientId: client.id },
      });
      if (count === 0) return res.status(404).json({ message: "Key info not found" });
      res.status(204).end();
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to remove key info" });
    }
  }
);

export default router;
