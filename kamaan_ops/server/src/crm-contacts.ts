import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/crm-contacts", ...guardArea(["crm.view"], ["crm.manage"]));

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

async function emailTaken(companyId: string, email: string, excludeId: string | null) {
  const norm = normalizeEmail(email);
  const rows = await prisma.contact.findMany({
    where: { companyId },
    select: { id: true, email: true },
  });
  for (const r of rows) {
    if (excludeId && r.id === excludeId) continue;
    if (normalizeEmail(r.email) === norm) return true;
  }
  return false;
}

router.get("/crm-contacts", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const items = await prisma.contact.findMany({
      where: { companyId: user.companyId },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      include: {
        client: { select: { id: true, displayName: true } },
      },
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list CRM contacts" });
  }
});

router.post("/crm-contacts", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};

    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!firstName || !lastName || !email) {
      return res.status(400).json({ message: "firstName, lastName, and email are required" });
    }

    if (await emailTaken(user.companyId, email, null)) {
      return res.status(400).json({
        message: "A contact with this email already exists in CRM",
        code: "CRM_CONTACT_EMAIL_DUPLICATE",
      });
    }

    let clientId: string | null = null;
    if (typeof body.clientId === "string" && body.clientId.trim()) {
      const client = await prisma.client.findFirst({
        where: { id: body.clientId.trim(), companyId: user.companyId },
        select: { id: true },
      });
      if (!client) {
        return res.status(404).json({ message: "Client not found" });
      }
      clientId = client.id;
    }

    const created = await prisma.contact.create({
      data: {
        companyId: user.companyId,
        firstName,
        lastName,
        email,
        phone: typeof body.phone === "string" ? body.phone.trim() || null : null,
        mobile: typeof body.mobile === "string" ? body.mobile.trim() || null : null,
        jobTitle: typeof body.jobTitle === "string" ? body.jobTitle.trim() || null : null,
        notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
        clientId,
      },
      include: {
        client: { select: { id: true, displayName: true } },
      },
    });

    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create CRM contact" });
  }
});

router.patch("/crm-contacts/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const existing = await prisma.contact.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) {
      return res.status(404).json({ message: "Contact not found" });
    }

    const body = req.body || {};
    const patch: {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string | null;
      mobile?: string | null;
      jobTitle?: string | null;
      notes?: string | null;
      clientId?: string | null;
    } = {};

    if (typeof body.firstName === "string") patch.firstName = body.firstName.trim();
    if (typeof body.lastName === "string") patch.lastName = body.lastName.trim();
    if (typeof body.email === "string") {
      const e = body.email.trim();
      if (e && (await emailTaken(user.companyId, e, id))) {
        return res.status(400).json({
          message: "A contact with this email already exists in CRM",
          code: "CRM_CONTACT_EMAIL_DUPLICATE",
        });
      }
      patch.email = e;
    }
    if (body.phone !== undefined) patch.phone = typeof body.phone === "string" ? body.phone.trim() || null : null;
    if (body.mobile !== undefined) patch.mobile = typeof body.mobile === "string" ? body.mobile.trim() || null : null;
    if (body.jobTitle !== undefined) patch.jobTitle = typeof body.jobTitle === "string" ? body.jobTitle.trim() || null : null;
    if (body.notes !== undefined) patch.notes = typeof body.notes === "string" ? body.notes.trim() || null : null;

    if (body.clientId !== undefined) {
      if (body.clientId === null || body.clientId === "") {
        patch.clientId = null;
      } else if (typeof body.clientId === "string") {
        const client = await prisma.client.findFirst({
          where: { id: body.clientId.trim(), companyId: user.companyId },
          select: { id: true },
        });
        if (!client) return res.status(404).json({ message: "Client not found" });
        patch.clientId = client.id;
      }
    }

    const nextFirst = patch.firstName ?? existing.firstName;
    const nextLast = patch.lastName ?? existing.lastName;
    const nextEmail = patch.email ?? existing.email;
    if (!nextFirst || !nextLast || !nextEmail) {
      return res.status(400).json({ message: "firstName, lastName, and email cannot be empty" });
    }

    const updated = await prisma.contact.update({
      where: { id },
      data: {
        ...patch,
        firstName: nextFirst,
        lastName: nextLast,
        email: nextEmail,
      },
      include: {
        client: { select: { id: true, displayName: true } },
      },
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update CRM contact" });
  }
});

router.delete("/crm-contacts/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const existing = await prisma.contact.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) {
      return res.status(404).json({ message: "Contact not found" });
    }

    // If this person is attached to a client, keep the "every client must have at
    // least one contact" rule that the client-contacts screen enforces.
    if (existing.clientId) {
      const count = await prisma.contact.count({ where: { clientId: existing.clientId } });
      if (count <= 1) {
        return res.status(400).json({
          message: "This is the only contact on their client. Add another contact to that client before removing this one.",
          code: "CONTACT_LAST_ON_CLIENT",
        });
      }
    }

    await prisma.contact.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete CRM contact" });
  }
});

export default router;
