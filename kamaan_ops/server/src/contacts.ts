import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { activityLogData } from "./client-activity";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/contacts", ...guardArea(["clients.edit"]));

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/** Same client: two contacts cannot share an email (case-insensitive). */
async function contactEmailTaken(clientId: string, email: string, excludeContactId: string | null) {
  const norm = normalizeEmail(email);
  const rows = await prisma.contact.findMany({
    where: { clientId },
    select: { id: true, email: true },
  });
  for (const r of rows) {
    if (excludeContactId && r.id === excludeContactId) continue;
    if (normalizeEmail(r.email) === norm) return true;
  }
  return false;
}

router.post("/contacts", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const clientId = typeof body.clientId === "string" ? body.clientId : "";
    if (!clientId) {
      return res.status(400).json({ message: "clientId is required" });
    }
    const client = await prisma.client.findFirst({
      where: { id: clientId, companyId: user.companyId },
    });
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }

    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!firstName || !lastName || !email) {
      return res.status(400).json({ message: "firstName, lastName, and email are required" });
    }

    if (await contactEmailTaken(clientId, email, null)) {
      return res.status(400).json({
        message: "Another contact for this client already uses this email address",
        code: "CONTACT_EMAIL_NOT_UNIQUE",
      });
    }

    const isPrimaryContact = Boolean(body.isPrimaryContact);
    const isBillingContact = Boolean(body.isBillingContact);

    const contact = await prisma.$transaction(async (tx) => {
      if (isPrimaryContact) {
        await tx.contact.updateMany({
          where: { clientId },
          data: { isPrimaryContact: false },
        });
      }
      const c = await tx.contact.create({
        data: {
          companyId: user.companyId,
          clientId,
          firstName,
          lastName,
          email,
          phone: typeof body.phone === "string" ? body.phone.trim() || null : null,
          mobile: typeof body.mobile === "string" ? body.mobile.trim() || null : null,
          jobTitle: typeof body.jobTitle === "string" ? body.jobTitle.trim() || null : null,
          isPrimaryContact,
          isBillingContact,
        },
      });
      await tx.clientActivityLog.create({
        data: activityLogData({
          clientId,
          companyId: user.companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          kind: "CONTACT_ADDED",
          summary: `Contact added: ${firstName} ${lastName}`,
        }),
      });
      return c;
    });

    res.status(201).json(contact);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create contact" });
  }
});

router.patch("/contacts/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const contact = await prisma.contact.findFirst({
      where: { id },
      include: { client: true },
    });
    if (!contact || contact.companyId !== user.companyId) {
      return res.status(404).json({ message: "Contact not found" });
    }

    const body = req.body || {};
    if (body.isPrimaryContact === false && contact.isPrimaryContact) {
      return res.status(400).json({ message: "Assign primary to another contact before clearing this one" });
    }

    const patch: {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string | null;
      mobile?: string | null;
      jobTitle?: string | null;
      isBillingContact?: boolean;
      isPrimaryContact?: boolean;
    } = {};
    if (body.firstName !== undefined) patch.firstName = String(body.firstName).trim();
    if (body.lastName !== undefined) patch.lastName = String(body.lastName).trim();
    if (body.email !== undefined) patch.email = String(body.email).trim();
    if (body.phone !== undefined) patch.phone = body.phone ? String(body.phone).trim() : null;
    if (body.mobile !== undefined) patch.mobile = body.mobile ? String(body.mobile).trim() : null;
    if (body.jobTitle !== undefined) patch.jobTitle = body.jobTitle ? String(body.jobTitle).trim() : null;
    if (body.isBillingContact !== undefined) patch.isBillingContact = Boolean(body.isBillingContact);
    if (body.isPrimaryContact !== undefined) patch.isPrimaryContact = Boolean(body.isPrimaryContact);

    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ message: "No fields to update" });
    }

    const nextEmail = patch.email ?? contact.email;
    if (contact.clientId && (await contactEmailTaken(contact.clientId, nextEmail, contact.id))) {
      return res.status(400).json({
        message: "Another contact for this client already uses this email address",
        code: "CONTACT_EMAIL_NOT_UNIQUE",
      });
    }

    const displayFirst = patch.firstName ?? contact.firstName;
    const displayLast = patch.lastName ?? contact.lastName;

    await prisma.$transaction(async (tx) => {
      if (patch.isPrimaryContact === true) {
        await tx.contact.updateMany({
          where: { clientId: contact.clientId },
          data: { isPrimaryContact: false },
        });
      }
      await tx.contact.update({ where: { id }, data: patch });
      await tx.clientActivityLog.create({
        data: activityLogData({
          clientId: contact.clientId,
          companyId: user.companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          kind: "CONTACT_EDITED",
          summary: `Contact edited: ${displayFirst} ${displayLast}`,
        }),
      });
    });

    const updated = await prisma.contact.findFirst({ where: { id } });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update contact" });
  }
});

// Delete a contact (cannot remove the last contact on a client)
router.delete("/contacts/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });

    const contact = await prisma.contact.findFirst({
      where: { id },
      include: { client: true },
    });
    if (!contact || contact.companyId !== user.companyId) {
      return res.status(404).json({ message: "Contact not found" });
    }

    const count = await prisma.contact.count({ where: { clientId: contact.clientId } });
    if (count <= 1) {
      return res.status(400).json({ message: "Cannot delete the last contact. Every client must have at least one contact." });
    }

    const label = `${contact.firstName} ${contact.lastName}`.trim();

    await prisma.$transaction(async (tx) => {
      await tx.contact.delete({ where: { id } });
      if (contact.isPrimaryContact) {
        const next = await tx.contact.findFirst({
          where: { clientId: contact.clientId },
          orderBy: { createdAt: "asc" },
        });
        if (next) {
          await tx.contact.update({
            where: { id: next.id },
            data: { isPrimaryContact: true },
          });
        }
      }
      await tx.clientActivityLog.create({
        data: activityLogData({
          clientId: contact.clientId,
          companyId: user.companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          kind: "CONTACT_REMOVED",
          summary: `Contact removed: ${label}`,
        }),
      });
    });

    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete contact" });
  }
});

export default router;
