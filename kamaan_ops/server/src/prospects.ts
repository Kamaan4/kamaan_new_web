import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";

const router = Router();

// The Sales cockpit is its own area: its own permission, no ties to clients or CRM contacts.
const manageSales = [requireAuth, attachPermissions, requirePermission("sales.cockpit")] as const;

const KINDS = ["BUSINESS", "PERSONAL", "UNKNOWN"];
const STATUSES = ["NEW", "CONTACTED", "INTERESTED", "MEETING", "WON", "NOT_INTERESTED", "DO_NOT_CONTACT"];
const ACTIVITY_KINDS = ["CALL", "EMAIL", "NOTE", "STAGE"];
const CALL_OUTCOMES = ["NO_ANSWER", "CALL_BACK", "INTERESTED", "MEETING", "NOT_INTERESTED", "DO_NOT_CONTACT"];
const PRESENCE_KEYS = ["web", "google", "ads", "insta"];
const MAX_IMPORT_ROWS = 5000;

function str(v: unknown, max = 500): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function longText(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, 20000) : null;
}

function oneOf(v: unknown, allowed: string[], fallback: string): string {
  const s = typeof v === "string" ? v.trim().toUpperCase() : "";
  return allowed.includes(s) ? s : fallback;
}

function score(v: unknown): number {
  const n = typeof v === "number" ? v : parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
}

function strList(v: unknown, maxItems = 8): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v.map((x) => str(x, 200)).filter(Boolean).slice(0, maxItems);
}

/** Keeps only known presence keys with true/false values; unknown ones stay "not checked". */
function presence(v: unknown): Record<string, boolean> | undefined {
  if (!v || typeof v !== "object") return undefined;
  const out: Record<string, boolean> = {};
  for (const k of PRESENCE_KEYS) {
    const val = (v as Record<string, unknown>)[k];
    if (typeof val === "boolean") out[k] = val;
  }
  return out;
}

/** Last 10 digits of a phone number, for matching the same number written differently. */
function phoneKey(v: unknown): string {
  const digits = typeof v === "string" ? v.replace(/\D/g, "") : "";
  return digits.length >= 10 ? digits.slice(-10) : "";
}

/** YYYY-MM-DD or "" (clears it). */
function day(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

/** The imported (non user-owned) fields of a prospect, cleaned. */
function importedFields(raw: any) {
  return {
    name: str(raw.name, 200) || str(raw.email, 200) || "Unknown",
    email: str(raw.email, 200).toLowerCase(),
    phone: str(raw.phone, 60),
    businessName: str(raw.businessName, 200),
    businessType: str(raw.businessType, 200),
    website: str(raw.website, 300),
    location: str(raw.location, 200),
    kind: oneOf(raw.kind, KINDS, "UNKNOWN"),
    score: score(raw.score),
    interest: str(raw.interest, 300),
    summary: longText(raw.summary),
    ownerNote: longText(raw.ownerNote),
    firstSeen: str(raw.firstSeen, 10),
    lastSeen: str(raw.lastSeen, 10),
    opener: longText(raw.opener),
    watchOut: longText(raw.watchOut),
    bestTime: str(raw.bestTime, 80),
    why: strList(raw.why),
    needs: strList(raw.needs),
    presence: presence(raw.presence),
    details: raw.details && typeof raw.details === "object" ? raw.details : undefined,
  };
}

router.get("/lead-sources", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const sources = await prisma.leadSource.findMany({
      where: { companyId: user.companyId },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { prospects: true } } },
    });
    res.json(
      sources.map(({ _count, ...s }) => ({ ...s, prospectCount: _count.prospects }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list lead sources" });
  }
});

router.patch("/lead-sources/:id", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const existing = await prisma.leadSource.findFirst({
      where: { id: String(req.params.id), companyId: user.companyId },
    });
    if (!existing) return res.status(404).json({ message: "Source not found" });

    const body = req.body || {};
    const patch: { name?: string; kind?: string; color?: string; notes?: string | null } = {};
    if (typeof body.name === "string") {
      const name = str(body.name, 120);
      if (!name) return res.status(400).json({ message: "Source name cannot be empty" });
      const clash = await prisma.leadSource.findFirst({
        where: { companyId: user.companyId, name, NOT: { id: existing.id } },
        select: { id: true },
      });
      if (clash) return res.status(400).json({ message: "Another source already has this name" });
      patch.name = name;
    }
    if (typeof body.kind === "string") patch.kind = str(body.kind, 120);
    if (typeof body.color === "string") patch.color = str(body.color, 20);
    if (body.notes !== undefined) patch.notes = longText(body.notes);

    const updated = await prisma.leadSource.update({ where: { id: existing.id }, data: patch });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update lead source" });
  }
});

/** Removes the source and every prospect that came from it. */
router.delete("/lead-sources/:id", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const existing = await prisma.leadSource.findFirst({
      where: { id: String(req.params.id), companyId: user.companyId },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ message: "Source not found" });
    await prisma.leadSource.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete lead source" });
  }
});

router.get("/prospects", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const sourceId = typeof req.query.sourceId === "string" ? req.query.sourceId : "";
    const items = await prisma.prospect.findMany({
      where: { companyId: user.companyId, ...(sourceId ? { sourceId } : {}) },
      orderBy: [{ score: "desc" }, { lastSeen: "desc" }],
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list prospects" });
  }
});

/**
 * Bulk import a prospect file: { source: { name, kind?, notes? }, prospects: [...] }.
 * The source is matched by name (created if new) and prospects are matched by
 * externalKey, so importing an improved file again updates rows in place.
 * Status, follow-up date and the user's own notes are never overwritten.
 *
 * People who already exist under a DIFFERENT source (same email or phone) are
 * counted in `inOtherSources`; pass `skipKnown: true` to leave those out
 * instead of adding them a second time.
 */
router.post("/prospects/import", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const sourceName = str(body.source?.name, 120);
    const rows: any[] = Array.isArray(body.prospects) ? body.prospects : [];
    if (!sourceName) return res.status(400).json({ message: "The file has no source name" });
    if (rows.length === 0) return res.status(400).json({ message: "The file has no prospects in it" });
    if (rows.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({ message: `Too many prospects in one file (max ${MAX_IMPORT_ROWS})` });
    }

    const sourceKind = str(body.source?.kind, 120);
    const sourceNotes = longText(body.source?.notes);
    const source = await prisma.leadSource.upsert({
      where: { companyId_name: { companyId: user.companyId, name: sourceName } },
      create: { companyId: user.companyId, name: sourceName, kind: sourceKind, notes: sourceNotes },
      update: {
        ...(sourceKind ? { kind: sourceKind } : {}),
        ...(sourceNotes ? { notes: sourceNotes } : {}),
      },
    });

    const existing = await prisma.prospect.findMany({
      where: { sourceId: source.id },
      select: { id: true, externalKey: true },
    });
    const idByKey = new Map(existing.map((p) => [p.externalKey, p.id]));

    const elsewhere = await prisma.prospect.findMany({
      where: { companyId: user.companyId, NOT: { sourceId: source.id } },
      select: { email: true, phone: true },
    });
    const knownEmails = new Set(elsewhere.map((p) => p.email).filter(Boolean));
    const knownPhones = new Set(elsewhere.map((p) => phoneKey(p.phone)).filter(Boolean));
    const skipKnown = body.skipKnown === true;
    let inOtherSources = 0;

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const seen = new Set<string>();
    const toCreate: any[] = [];
    const toUpdate: { id: string; data: any }[] = [];
    for (const raw of rows) {
      if (!raw || typeof raw !== "object") {
        skipped++;
        continue;
      }
      const fields = importedFields(raw);
      const externalKey = (str(raw.externalKey, 200) || fields.email || fields.phone).toLowerCase();
      if (!externalKey || seen.has(externalKey)) {
        skipped++;
        continue;
      }
      seen.add(externalKey);
      const id = idByKey.get(externalKey);
      const known =
        (fields.email && knownEmails.has(fields.email)) || (phoneKey(fields.phone) && knownPhones.has(phoneKey(fields.phone)));
      if (known) inOtherSources++;
      if (known && skipKnown && !id) {
        skipped++;
        continue;
      }
      if (id) {
        toUpdate.push({ id, data: fields });
        updated++;
      } else {
        toCreate.push({ ...fields, companyId: user.companyId, sourceId: source.id, externalKey });
        created++;
      }
    }

    if (toCreate.length) await prisma.prospect.createMany({ data: toCreate });
    // Small parallel groups, not one transaction: a transaction of many updates
    // runs past Prisma's 5 second limit on a remote database and rolls back.
    // Each update is safe to repeat, so a re-import finishes anything missed.
    for (let i = 0; i < toUpdate.length; i += 10) {
      await Promise.all(
        toUpdate.slice(i, i + 10).map((u) => prisma.prospect.update({ where: { id: u.id }, data: u.data }))
      );
    }

    res.json({ sourceId: source.id, sourceName: source.name, created, updated, skipped, inOtherSources });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to import prospects" });
  }
});

/** Counts for a quick picture of the whole cockpit. `today` (YYYY-MM-DD) is the caller's local day. */
router.get("/prospects/summary", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const today = day(req.query.today) || new Date().toISOString().slice(0, 10);
    const where = { companyId: user.companyId };
    const open = { notIn: ["WON", "NOT_INTERESTED", "DO_NOT_CONTACT"] };
    const [sources, byStatus, byKind, due, overdue, reviewed] = await Promise.all([
      prisma.leadSource.findMany({ where, orderBy: { createdAt: "desc" }, include: { _count: { select: { prospects: true } } } }),
      prisma.prospect.groupBy({ by: ["status"], where, _count: true }),
      prisma.prospect.groupBy({ by: ["kind"], where, _count: true }),
      prisma.prospect.count({ where: { ...where, followUpAt: today, status: open } }),
      prisma.prospect.count({ where: { ...where, followUpAt: { lt: today, not: "" }, status: open } }),
      prisma.prospect.count({ where: { ...where, NOT: { ownerNote: null } } }),
    ]);
    res.json({
      sources: sources.map((s) => ({ id: s.id, name: s.name, kind: s.kind, leads: s._count.prospects })),
      total: byStatus.reduce((n, r) => n + r._count, 0),
      byStage: Object.fromEntries(byStatus.map((r) => [r.status, r._count])),
      byKind: Object.fromEntries(byKind.map((r) => [r.kind, r._count])),
      followUpsDueToday: due,
      followUpsOverdue: overdue,
      withWrittenProfile: reviewed,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to summarise prospects" });
  }
});

/** Find leads by text and filters. Returns a short row per lead, strongest first. */
router.get("/prospects/search", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const q = str(req.query.q, 100);
    const limit = Math.max(1, Math.min(100, parseInt(String(req.query.limit ?? "25"), 10) || 25));
    const where: any = { companyId: user.companyId };
    if (typeof req.query.sourceId === "string" && req.query.sourceId) where.sourceId = req.query.sourceId;
    if (req.query.status) where.status = oneOf(req.query.status, STATUSES, "NEW");
    if (req.query.kind) where.kind = oneOf(req.query.kind, KINDS, "UNKNOWN");
    const minScore = parseInt(String(req.query.minScore ?? ""), 10);
    if (Number.isFinite(minScore)) where.score = { gte: minScore };
    if (q) {
      where.OR = ["name", "businessName", "businessType", "email", "phone", "interest", "location"].map((field) => ({
        [field]: { contains: q, mode: "insensitive" },
      }));
    }
    const [total, rows] = await Promise.all([
      prisma.prospect.count({ where }),
      prisma.prospect.findMany({
        where,
        orderBy: [{ score: "desc" }, { lastSeen: "desc" }],
        take: limit,
        select: {
          id: true, name: true, businessName: true, businessType: true, email: true, phone: true, kind: true,
          status: true, score: true, interest: true, needs: true, followUpAt: true, lastSeen: true,
          source: { select: { name: true } },
        },
      }),
    ]);
    res.json({ total, shown: rows.length, leads: rows.map(({ source, ...r }) => ({ ...r, source: source.name })) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to search prospects" });
  }
});

/**
 * Cross-check before adding people: which of these emails / phone numbers are
 * already in the cockpit, under any source? Body: { emails?: string[], phones?: string[] }.
 */
router.post("/prospects/known", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const emails: string[] = (Array.isArray(req.body?.emails) ? req.body.emails : [])
      .slice(0, MAX_IMPORT_ROWS)
      .map((e: unknown) => str(e, 200).toLowerCase())
      .filter(Boolean);
    const phones = new Set<string>(
      (Array.isArray(req.body?.phones) ? req.body.phones : []).slice(0, MAX_IMPORT_ROWS).map(phoneKey).filter(Boolean)
    );
    const all = await prisma.prospect.findMany({
      where: { companyId: user.companyId },
      select: { id: true, name: true, businessName: true, email: true, phone: true, status: true, source: { select: { name: true } } },
    });
    const wanted = new Set(emails);
    const matches = all
      .filter((p) => (p.email && wanted.has(p.email)) || (phoneKey(p.phone) && phones.has(phoneKey(p.phone))))
      .map(({ source, ...p }) => ({ ...p, source: source.name }));
    res.json({ checked: wanted.size + phones.size, alreadyKnown: matches.length, matches });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to check prospects" });
  }
});

/** One lead in full, with its source and history. */
router.get("/prospects/:id", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const prospect = await prisma.prospect.findFirst({
      where: { id: String(req.params.id), companyId: user.companyId },
      include: { source: { select: { name: true } }, activities: { orderBy: { createdAt: "desc" }, take: 50 } },
    });
    if (!prospect) return res.status(404).json({ message: "Prospect not found" });
    res.json(prospect);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load prospect" });
  }
});

router.patch("/prospects/:id", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const existing = await prisma.prospect.findFirst({
      where: { id: String(req.params.id), companyId: user.companyId },
      select: { id: true, status: true },
    });
    if (!existing) return res.status(404).json({ message: "Prospect not found" });

    const body = req.body || {};
    const patch: Record<string, unknown> = {};
    if (body.followUpAt !== undefined) patch.followUpAt = day(body.followUpAt);
    if (typeof body.name === "string" && body.name.trim()) patch.name = str(body.name, 200);
    if (typeof body.email === "string") patch.email = str(body.email, 200).toLowerCase();
    if (typeof body.phone === "string") patch.phone = str(body.phone, 60);
    if (typeof body.businessName === "string") patch.businessName = str(body.businessName, 200);
    if (typeof body.businessType === "string") patch.businessType = str(body.businessType, 200);
    if (typeof body.website === "string") patch.website = str(body.website, 300);
    if (typeof body.location === "string") patch.location = str(body.location, 200);
    if (body.kind !== undefined) patch.kind = oneOf(body.kind, KINDS, "UNKNOWN");
    if (body.status !== undefined) patch.status = oneOf(body.status, STATUSES, "NEW");
    if (body.myNotes !== undefined) patch.myNotes = longText(body.myNotes);

    const updated = await prisma.prospect.update({ where: { id: existing.id }, data: patch });
    if (typeof patch.status === "string" && patch.status !== existing.status) {
      await prisma.prospectActivity.create({
        data: { companyId: user.companyId, prospectId: existing.id, kind: "STAGE", text: `Moved to ${patch.status}` },
      });
    }
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update prospect" });
  }
});

/** Recent activity across all prospects (for the dashboard). */
router.get("/prospect-activities", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const days = Math.max(1, Math.min(120, parseInt(String(req.query.days ?? "35"), 10) || 35));
    const since = new Date(Date.now() - days * 86400000);
    const items = await prisma.prospectActivity.findMany({
      where: { companyId: user.companyId, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list activity" });
  }
});

router.get("/prospects/:id/activities", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const items = await prisma.prospectActivity.findMany({
      where: { companyId: user.companyId, prospectId: String(req.params.id) },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list activity" });
  }
});

/**
 * Log a call, email or note and, in the same step, optionally move the stage
 * and set the next follow-up day. Returns the updated prospect and the new entry.
 */
router.post("/prospects/:id/log", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const existing = await prisma.prospect.findFirst({
      where: { id: String(req.params.id), companyId: user.companyId },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ message: "Prospect not found" });

    const body = req.body || {};
    const kind = oneOf(body.kind, ACTIVITY_KINDS, "NOTE");
    const outcome = kind === "CALL" ? oneOf(body.outcome, CALL_OUTCOMES, "") : "";
    const patch: Record<string, unknown> = {};
    if (body.status !== undefined) patch.status = oneOf(body.status, STATUSES, "NEW");
    if (body.followUpAt !== undefined) patch.followUpAt = day(body.followUpAt);

    const [activity, prospect] = await prisma.$transaction([
      prisma.prospectActivity.create({
        data: { companyId: user.companyId, prospectId: existing.id, kind, outcome, text: str(body.text, 4000) },
      }),
      prisma.prospect.update({ where: { id: existing.id }, data: patch }),
    ]);
    res.status(201).json({ activity, prospect });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save" });
  }
});

router.delete("/prospects/:id", ...manageSales, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const existing = await prisma.prospect.findFirst({
      where: { id: String(req.params.id), companyId: user.companyId },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ message: "Prospect not found" });
    await prisma.prospect.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete prospect" });
  }
});

export default router;
