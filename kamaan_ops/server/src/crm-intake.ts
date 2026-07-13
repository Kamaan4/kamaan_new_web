import { Router, Request, Response } from "express";
import prisma from "./prisma";

/**
 * Public-site lead intake — the bridge from the marketing website into the CRM.
 *
 * The website's Content API forwards every new enquiry (contact form, checklist
 * download, partner enquiry, …) here. We turn each one into two CRM records:
 *   1. a standalone Contact (clientId null) — the person, deduped by email;
 *   2. a Deal card on the Sales board at stage "Lead" — the pipeline entry.
 *
 * Auth: this route is NOT behind the staff JWT. It is called machine-to-machine
 * from the website server over loopback inside the same Render service. It is
 * guarded by a shared secret header (LEAD_INTAKE_SECRET); if no secret is
 * configured, it accepts loopback requests only, so it works out of the box in
 * the single-service deployment but can be locked down with one env var.
 */

const router = Router();

const SALES_BOARD_KEY = "Sales::Kanban Board";
const OPEN_STAGES = ["Lead", "Qualified", "Proposal Sent", "Negotiation"];

/** Friendly labels for the sources the website can send. */
const SOURCE_LABELS: Record<string, string> = {
  contact: "Website contact form",
  footer: "Footer contact form",
  partner: "White-label partner enquiry",
  launch_checklist: "Website Launch Checklist download",
};

function str(v: unknown, max = 2000): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Split "Ada Lovelace" → { firstName: "Ada", lastName: "Lovelace" }. */
function splitName(full: string, fallbackEmail: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length === 0) {
    return { firstName: fallbackEmail.split("@")[0] || "Website", lastName: "Lead" };
  }
  if (parts.length === 1) return { firstName: first, lastName: "—" };
  return { firstName: first, lastName: parts.slice(1).join(" ") };
}

function isLoopback(req: Request): boolean {
  const ip = (req.ip || req.socket.remoteAddress || "").replace(/^::ffff:/, "");
  return ip === "127.0.0.1" || ip === "::1" || ip === "localhost";
}

/**
 * Gate: shared secret if configured, otherwise loopback-only.
 *
 * In loopback mode we additionally reject any request carrying proxy headers:
 * public traffic reaches this server through the gateway (which itself connects
 * from 127.0.0.1 but forwards the edge's x-forwarded-for), while the website
 * server's genuine in-service call sets no such header. The gateway also 404s
 * this path outright — this check is defense in depth.
 */
function authorized(req: Request): boolean {
  const secret = process.env.LEAD_INTAKE_SECRET?.trim();
  if (secret) {
    const provided = req.header("x-intake-secret")?.trim();
    return Boolean(provided) && provided === secret;
  }
  if (req.headers["x-forwarded-for"] || req.headers["x-forwarded-host"]) return false;
  return isLoopback(req);
}

let cachedCompanyId: string | null = null;
/** Resolve the target company: explicit env override, else the single/oldest company. */
async function resolveCompanyId(): Promise<string | null> {
  const override = process.env.LEAD_INTAKE_COMPANY_ID?.trim();
  if (override) return override;
  if (cachedCompanyId) return cachedCompanyId;
  const company = await prisma.company.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  cachedCompanyId = company?.id ?? null;
  return cachedCompanyId;
}

router.post("/crm/intake", async (req: Request, res: Response) => {
  if (!authorized(req)) {
    return res.status(403).json({ message: "Forbidden" });
  }

  try {
    const body = req.body || {};
    const email = normalizeEmail(str(body.email, 320));
    const name = str(body.name, 160);
    const source = str(body.source, 40);

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ message: "A valid email is required." });
    }
    if (!source) {
      return res.status(400).json({ message: "A source is required." });
    }

    const companyId = await resolveCompanyId();
    if (!companyId) {
      return res.status(500).json({ message: "No company configured to receive leads." });
    }

    const sourceLabel = SOURCE_LABELS[source] || str(body.sourceLabel, 80) || source;
    const phone = str(body.phone, 40);
    const companyName = str(body.company, 160);
    const service = str(body.service, 80);
    const message = str(body.message, 2000);
    const pagePath = str(body.pagePath, 512);
    const utm = (body.utm && typeof body.utm === "object" ? body.utm : {}) as Record<string, unknown>;
    const utmParts = [str(utm.source, 120), str(utm.medium, 120), str(utm.campaign, 120)].filter(Boolean);

    // A dated, human-readable line we append to the contact's notes each time
    // they come in, so the founder sees the full enquiry history in one place.
    const stamp = new Date().toISOString().slice(0, 10);
    const noteLines = [
      `[${stamp}] ${sourceLabel}`,
      service ? `Service: ${service}` : "",
      message ? `Message: ${message}` : "",
      pagePath ? `Page: ${pagePath}` : "",
      utmParts.length ? `UTM: ${utmParts.join(" / ")}` : "",
    ].filter(Boolean);
    const noteBlock = noteLines.join("\n");

    // --- Contact: dedupe by (company, email), case-insensitive ---
    const existingContacts = await prisma.contact.findMany({
      where: { companyId },
      select: { id: true, email: true, firstName: true, lastName: true, phone: true, notes: true },
    });
    const match = existingContacts.find((c) => normalizeEmail(c.email) === email);

    let contactId: string;
    let contactFullName: string;
    let contactCreated = false;

    if (match) {
      const nextNotes = [match.notes?.trim(), noteBlock].filter(Boolean).join("\n\n").slice(0, 8000);
      const updated = await prisma.contact.update({
        where: { id: match.id },
        data: {
          notes: nextNotes,
          // Only fill blanks — never overwrite data the founder may have curated.
          phone: match.phone || (phone || null),
        },
        select: { id: true, firstName: true, lastName: true },
      });
      contactId = updated.id;
      contactFullName = `${updated.firstName} ${updated.lastName}`.trim();
    } else {
      const { firstName, lastName } = splitName(name, email);
      const created = await prisma.contact.create({
        data: {
          companyId,
          firstName,
          lastName,
          email,
          phone: phone || null,
          notes: noteBlock || null,
          clientId: null,
        },
        select: { id: true, firstName: true, lastName: true },
      });
      contactId = created.id;
      contactFullName = `${created.firstName} ${created.lastName}`.trim();
      contactCreated = true;
    }

    // --- Deal: one open card per person on the Sales board ---
    // Reuse an existing open deal for this contact instead of piling up duplicates
    // when someone enquires more than once.
    const openDeals = await prisma.deal.findMany({
      where: { companyId, boardKey: SALES_BOARD_KEY, stage: { in: OPEN_STAGES } },
      select: { id: true, contactName: true, tag: true },
    });
    const dealMatch = openDeals.find(
      (d) => d.contactName.trim().toLowerCase() === contactFullName.toLowerCase(),
    );

    const cardName = companyName || contactFullName;
    let dealId: string;
    let dealCreated = false;

    if (dealMatch) {
      const updated = await prisma.deal.update({
        where: { id: dealMatch.id },
        data: { dealDate: stamp, tag: dealMatch.tag || sourceLabel },
        select: { id: true },
      });
      dealId = updated.id;
    } else {
      const created = await prisma.deal.create({
        data: {
          companyId,
          boardKey: SALES_BOARD_KEY,
          clientName: cardName,
          contactName: contactFullName,
          stage: "Lead",
          tag: sourceLabel,
          dealDate: stamp,
        },
        select: { id: true },
      });
      dealId = created.id;
      dealCreated = true;
    }

    return res.status(201).json({
      ok: true,
      contactId,
      contactCreated,
      dealId,
      dealCreated,
    });
  } catch (err) {
    console.error("[crm:intake]", err);
    return res.status(500).json({ message: "Failed to record lead." });
  }
});

export default router;
