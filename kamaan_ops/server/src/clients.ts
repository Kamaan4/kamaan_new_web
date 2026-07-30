import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import { activityLogData, contactDiffLogs, valuesEqual } from "./client-activity";
import { computeClientFinancialSnapshot, type InvoiceFinancialRow } from "./client-financials";
import type { ClientType, ClientStatus, InvoiceStatus, PaymentTerms, Prisma } from "@prisma/client";

const router = Router();

type DbClient = Prisma.TransactionClient | typeof prisma;

/** Sequential, human-readable client reference: "CL-0001", scoped per company. */
async function nextClientNumber(companyId: string, db: DbClient = prisma): Promise<string> {
  const prefix = "CL-";
  const last = await db.client.findFirst({
    where: { companyId, clientNumber: { startsWith: prefix } },
    orderBy: { clientNumber: "desc" },
  });
  let seq = 1;
  if (last?.clientNumber) {
    const match = last.clientNumber.match(/^CL-(\d+)$/);
    if (match?.[1]) seq = parseInt(match[1], 10) + 1;
  }
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

type ContactInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  mobile?: string | null;
  jobTitle?: string | null;
  isPrimaryContact: boolean;
  isBillingContact: boolean;
};

function parseContacts(contacts: unknown): { ok: true; list: ContactInput[] } | { ok: false; message: string } {
  if (!Array.isArray(contacts)) {
    return { ok: true, list: [] };
  }
  const list: ContactInput[] = [];
  for (const raw of contacts) {
    if (!raw || typeof raw !== "object") continue;
    const c = raw as Record<string, unknown>;
    const firstName = typeof c.firstName === "string" ? c.firstName.trim() : "";
    const lastName = typeof c.lastName === "string" ? c.lastName.trim() : "";
    const email = typeof c.email === "string" ? c.email.trim() : "";
    const blank = !firstName && !lastName && !email;
    if (blank) continue;
    if (!firstName || !lastName || !email) {
      return {
        ok: false,
        message: "Each contact must include first name, last name, and email, or leave the row empty",
      };
    }
    list.push({
      firstName,
      lastName,
      email,
      phone: typeof c.phone === "string" ? c.phone.trim() || null : null,
      mobile: typeof c.mobile === "string" ? c.mobile.trim() || null : null,
      jobTitle: typeof c.jobTitle === "string" ? c.jobTitle.trim() || null : null,
      isPrimaryContact: Boolean(c.isPrimaryContact),
      isBillingContact: Boolean(c.isBillingContact),
    });
  }
  if (list.length === 0) {
    return { ok: true, list: [] };
  }
  if (list.length === 1) {
    const row = list[0]!;
    list[0] = {
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone ?? null,
      mobile: row.mobile ?? null,
      jobTitle: row.jobTitle ?? null,
      isPrimaryContact: true,
      isBillingContact: row.isBillingContact,
    };
  }
  const primary = list.filter((x) => x.isPrimaryContact);
  if (primary.length !== 1) {
    return { ok: false, message: "Mark exactly one contact as primary" };
  }
  const emails = new Set<string>();
  for (const row of list) {
    const key = row.email.trim().toLowerCase();
    if (emails.has(key)) {
      return { ok: false, message: "Each contact must have a unique email address" };
    }
    emails.add(key);
  }
  return { ok: true, list };
}

function validateBillingAddress(_body: Record<string, unknown>): string | null {
  return null;
}

function buildClientData(body: Record<string, unknown>, companyId: string): Prisma.ClientCreateInput {
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const clientType = (body.clientType as ClientType) || "COMPANY";
  const status = (body.status as ClientStatus) || "ACTIVE";
  const paymentTerms = (body.paymentTerms as PaymentTerms) || "NET_30";

  return {
    displayName,
    clientType,
    status,
    billingStreet: typeof body.billingStreet === "string" ? body.billingStreet.trim() : "",
    billingCity: typeof body.billingCity === "string" ? body.billingCity.trim() : "",
    billingCountry: typeof body.billingCountry === "string" ? body.billingCountry.trim() : "",
    billingPostalCode: typeof body.billingPostalCode === "string" ? body.billingPostalCode.trim() : "",
    defaultCurrency: body.defaultCurrency != null && body.defaultCurrency !== "" ? String(body.defaultCurrency) : null,
    paymentTerms,
    chargeTax: body.chargeTax !== undefined ? Boolean(body.chargeTax) : true,
    taxNumber: body.taxNumber != null && String(body.taxNumber).trim() !== "" ? String(body.taxNumber).trim() : null,
    defaultTaxRate:
      body.defaultTaxRate != null && body.defaultTaxRate !== "" ? parseFloat(String(body.defaultTaxRate)) : null,
    website: body.website != null && String(body.website).trim() !== "" ? String(body.website).trim() : null,
    industry: body.industry != null && String(body.industry).trim() !== "" ? String(body.industry).trim() : null,
    internalNotes: body.internalNotes != null && String(body.internalNotes) !== "" ? String(body.internalNotes) : null,
    clientSince: body.clientSince ? new Date(String(body.clientSince)) : null,
    tags:
      typeof body.tags === "string"
        ? body.tags
        : Array.isArray(body.tags)
          ? body.tags.join(",")
          : null,
    company: { connect: { id: companyId } },
  };
}

const clientInclude = {
  contacts: { orderBy: { createdAt: "asc" as const } },
  _count: { select: { invoices: true } },
};

function parseStatusFilter(q: unknown): ClientStatus[] | undefined {
  if (q === undefined || q === null || q === "") return undefined;
  const raw = Array.isArray(q) ? q : [q];
  const flat = raw.flatMap((s) =>
    String(s)
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
  );
  const allowed: ClientStatus[] = ["PROSPECT", "ACTIVE", "INACTIVE"];
  const set = new Set(flat.filter((x): x is ClientStatus => allowed.includes(x as ClientStatus)));
  if (set.size === 0) return undefined;
  return Array.from(set);
}

function invoiceOutstandingParts(inv: {
  invoiceNumber: string;
  status: InvoiceStatus;
  totalCents: number;
  amountPaidCents: number;
  dueDate: Date | null;
}): { outstanding: number; overdue: number } {
  const isDraft =
    inv.status === "DRAFT" ||
    inv.invoiceNumber.startsWith("DRAFT-") ||
    /^D-\d{2}-\d{4}$/.test(inv.invoiceNumber);
  if (isDraft || inv.status === "CANCELLED" || inv.status === "PAID") {
    return { outstanding: 0, overdue: 0 };
  }
  const bal = inv.totalCents - inv.amountPaidCents;
  if (bal <= 0) return { outstanding: 0, overdue: 0 };
  const due = inv.dueDate ? new Date(inv.dueDate) : null;
  const now = new Date();
  const overdue = due !== null && due < now ? bal : 0;
  return { outstanding: bal, overdue };
}

function billingEmailFromContacts(
  contacts: Array<{ email: string; isPrimaryContact: boolean; isBillingContact: boolean }>
): string | null {
  const billing = contacts.filter((c) => c.isBillingContact);
  if (billing.length > 0) return billing[0]?.email ?? null;
  const primary = contacts.find((c) => c.isPrimaryContact);
  return primary?.email ?? contacts[0]?.email ?? null;
}

function primaryContactName(
  contacts: Array<{ firstName: string; lastName: string; isPrimaryContact: boolean }>
): string {
  const p = contacts.find((c) => c.isPrimaryContact) || contacts[0];
  if (!p) return "";
  return `${p.firstName} ${p.lastName}`.trim();
}

function clientScalarDetailsChanged(existing: Record<string, unknown>, data: Prisma.ClientUpdateInput): boolean {
  for (const key of Object.keys(data)) {
    if (key === "status") continue;
    const newVal = (data as Record<string, unknown>)[key];
    const oldVal = existing[key];
    if (!valuesEqual(oldVal, newVal)) return true;
  }
  return false;
}

const clientDetailInclude = {
  contacts: { orderBy: { createdAt: "asc" as const } },
  _count: { select: { invoices: true } },
  internalNotesUpdatedBy: { select: { id: true, email: true, name: true } },
};

router.get("/clients", requireAuth, attachPermissions, requirePermission("clients.view"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const companyId = user.companyId as string;
    const pageQ = req.query.page;
    const useTable = pageQ !== undefined && pageQ !== null && String(pageQ).trim() !== "";

    if (!useTable) {
      const clients = await prisma.client.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        include: clientInclude,
      });
      const ids = clients.map((c) => c.id);
      const invRows =
        ids.length === 0
          ? []
          : await prisma.invoice.findMany({
              where: { companyId, clientId: { in: ids } },
              select: {
                clientId: true,
                invoiceNumber: true,
                status: true,
                totalCents: true,
                amountPaidCents: true,
                dueDate: true,
              },
            });
      const byClient = new Map<string, InvoiceFinancialRow[]>();
      for (const inv of invRows) {
        if (!inv.clientId) continue;
        const list = byClient.get(inv.clientId) ?? [];
        list.push({
          invoiceNumber: inv.invoiceNumber,
          status: inv.status,
          totalCents: inv.totalCents,
          amountPaidCents: inv.amountPaidCents,
          dueDate: inv.dueDate,
        });
        byClient.set(inv.clientId, list);
      }
      const enriched = clients.map((c) => {
        const snap = computeClientFinancialSnapshot(byClient.get(c.id) ?? []);
        return {
          ...c,
          outstandingBalanceCents: snap.outstandingBalanceCents,
          totalInvoicedCents: snap.totalInvoicedCents,
          totalPaidCents: snap.totalPaidCents,
          overdueCents: snap.overdueCents,
        };
      });
      res.json(enriched);
      return;
    }

    const page = Math.max(1, parseInt(String(pageQ), 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "25"), 10) || 25));
    const search =
      typeof req.query.search === "string" && req.query.search.trim() !== "" ? req.query.search.trim() : "";
    const statusFilter = parseStatusFilter(req.query.status);
    const sortField = ["name", "outstanding", "lastActivity", "createdAt"].includes(String(req.query.sort))
      ? String(req.query.sort)
      : "name";
    const order = String(req.query.order).toLowerCase() === "desc" ? "desc" : "asc";

    const whereBase: Prisma.ClientWhereInput = { companyId };
    if (statusFilter && statusFilter.length > 0) {
      whereBase.status = { in: statusFilter };
    }
    if (search) {
      whereBase.OR = [
        { displayName: { contains: search, mode: "insensitive" } },
        {
          contacts: {
            some: {
              OR: [
                { firstName: { contains: search, mode: "insensitive" } },
                { lastName: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
              ],
            },
          },
        },
      ];
    }

    const clientsRaw = await prisma.client.findMany({
      where: whereBase,
      include: {
        contacts: { orderBy: { createdAt: "asc" } },
        _count: { select: { invoices: true } },
      },
    });
    const ids = clientsRaw.map((c) => c.id);
    if (ids.length === 0) {
      res.json({ items: [], total: 0, page, pageSize });
      return;
    }

    const [invoices, quotes, payments] = await Promise.all([
      prisma.invoice.findMany({
        where: { companyId, clientId: { in: ids } },
        select: {
          clientId: true,
          invoiceNumber: true,
          status: true,
          totalCents: true,
          amountPaidCents: true,
          dueDate: true,
          updatedAt: true,
        },
      }),
      prisma.quote.findMany({
        where: { companyId, clientId: { in: ids } },
        select: { clientId: true, updatedAt: true },
      }),
      prisma.payment.findMany({
        where: { invoice: { companyId, clientId: { in: ids } } },
        select: { paidAt: true, invoice: { select: { clientId: true } } },
      }),
    ]);

    const invByClient = new Map<string, typeof invoices>();
    for (const inv of invoices) {
      if (!inv.clientId) continue;
      const list = invByClient.get(inv.clientId) ?? [];
      list.push(inv);
      invByClient.set(inv.clientId, list);
    }

    const quoteMax = new Map<string, Date>();
    for (const q of quotes) {
      const prev = quoteMax.get(q.clientId);
      if (!prev || q.updatedAt > prev) quoteMax.set(q.clientId, q.updatedAt);
    }

    const invMax = new Map<string, Date>();
    for (const inv of invoices) {
      if (!inv.clientId) continue;
      const prev = invMax.get(inv.clientId);
      if (!prev || inv.updatedAt > prev) invMax.set(inv.clientId, inv.updatedAt);
    }

    const payMax = new Map<string, Date>();
    for (const p of payments) {
      const cid = p.invoice.clientId;
      if (!cid) continue;
      const prev = payMax.get(cid);
      if (!prev || p.paidAt > prev) payMax.set(cid, p.paidAt);
    }

    type Row = {
      id: string;
      clientNumber: string | null;
      displayName: string;
      status: ClientStatus;
      createdAt: string;
      defaultCurrency: string | null;
      primaryContactName: string;
      billingEmail: string | null;
      outstandingCents: number;
      overdueCents: number;
      lastActivityAt: string | null;
      invoiceCount: number;
    };

    const rows: Row[] = clientsRaw.map((c) => {
      const list = invByClient.get(c.id) ?? [];
      let outstandingCents = 0;
      let overdueCents = 0;
      for (const inv of list) {
        const { outstanding, overdue } = invoiceOutstandingParts(inv);
        outstandingCents += outstanding;
        overdueCents += overdue;
      }
      const qm = quoteMax.get(c.id);
      const im = invMax.get(c.id);
      const pm = payMax.get(c.id);
      const candidates = [qm, im, pm].filter((d): d is Date => d != null);
      let last: Date | null = null;
      for (const d of candidates) {
        if (!last || d > last) last = d;
      }

      return {
        id: c.id,
        clientNumber: c.clientNumber,
        displayName: c.displayName,
        status: c.status,
        createdAt: c.createdAt.toISOString(),
        defaultCurrency: c.defaultCurrency,
        primaryContactName: primaryContactName(c.contacts),
        billingEmail: billingEmailFromContacts(c.contacts),
        outstandingCents,
        overdueCents,
        lastActivityAt: last ? last.toISOString() : null,
        invoiceCount: c._count.invoices,
      };
    });

    const cmpStr = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base" });
    rows.sort((a, b) => {
      let v = 0;
      if (sortField === "name") {
        v = cmpStr(a.displayName, b.displayName);
      } else if (sortField === "outstanding") {
        v = a.outstandingCents - b.outstandingCents;
      } else if (sortField === "lastActivity") {
        const at = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : null;
        const bt = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : null;
        if (at == null && bt == null) v = 0;
        else if (at == null) v = 1;
        else if (bt == null) v = -1;
        else v = at - bt;
      } else {
        v = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (v !== 0) return order === "asc" ? v : -v;
      return cmpStr(a.displayName, b.displayName);
    });

    const total = rows.length;
    const start = (page - 1) * pageSize;
    const items = rows.slice(start, start + pageSize);

    res.json({ items, total, page, pageSize });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch clients" });
  }
});

router.get("/clients/:id/overview", requireAuth, attachPermissions, requirePermission("clients.view"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const companyId = user.companyId as string;

    const client = await prisma.client.findFirst({
      where: { id, companyId },
      include: clientDetailInclude,
    });
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }

    const invoices = await prisma.invoice.findMany({
      where: { clientId: id, companyId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        invoiceNumber: true,
        totalCents: true,
        amountPaidCents: true,
        status: true,
        dueDate: true,
        issueDate: true,
        currency: true,
      },
    });

    const quotes = await prisma.quote.findMany({
      where: { clientId: id, companyId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        quoteNumber: true,
        title: true,
        totalCents: true,
        status: true,
        issueDate: true,
        currency: true,
        convertedInvoiceId: true,
      },
    });

    const activity = await prisma.clientActivityLog.findMany({
      where: { clientId: id },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    const snap = computeClientFinancialSnapshot(
      invoices.map((inv) => ({
        invoiceNumber: inv.invoiceNumber,
        status: inv.status,
        totalCents: inv.totalCents,
        amountPaidCents: inv.amountPaidCents,
        dueDate: inv.dueDate,
      }))
    );

    const { outstandingBalanceCents: _staleOb, ...clientRest } = client;

    res.json({
      client: {
        ...clientRest,
        outstandingBalanceCents: snap.outstandingBalanceCents,
        totalInvoicedCents: snap.totalInvoicedCents,
        totalPaidCents: snap.totalPaidCents,
        overdueCents: snap.overdueCents,
      },
      financial: {
        totalInvoicedCents: snap.totalInvoicedCents,
        totalPaidCents: snap.totalPaidCents,
        outstandingCents: snap.outstandingBalanceCents,
        overdueCents: snap.overdueCents,
      },
      invoices,
      quotes,
      activity,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch client overview" });
  }
});

router.get("/clients/:id", requireAuth, attachPermissions, requirePermission("clients.view"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const companyId = user.companyId as string;
    const client = await prisma.client.findFirst({
      where: { id, companyId },
      include: clientDetailInclude,
    });
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }
    const invoices = await prisma.invoice.findMany({
      where: { clientId: id, companyId },
      select: {
        invoiceNumber: true,
        status: true,
        totalCents: true,
        amountPaidCents: true,
        dueDate: true,
      },
    });
    const snap = computeClientFinancialSnapshot(invoices);
    const { outstandingBalanceCents: _stale, ...rest } = client;
    res.json({
      ...rest,
      outstandingBalanceCents: snap.outstandingBalanceCents,
      totalInvoicedCents: snap.totalInvoicedCents,
      totalPaidCents: snap.totalPaidCents,
      overdueCents: snap.overdueCents,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch client" });
  }
});

router.post("/clients", requireAuth, attachPermissions, requirePermission("clients.create"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    if (!displayName) {
      return res.status(400).json({ message: "displayName is required" });
    }
    const addrErr = validateBillingAddress(body);
    if (addrErr) {
      return res.status(400).json({ message: addrErr });
    }
    const cv = parseContacts(body.contacts);
    if (!cv.ok) {
      return res.status(400).json({ message: cv.message });
    }

    const data = buildClientData(body, user.companyId);
    data.displayName = displayName;

    const client = await prisma.$transaction(async (tx) => {
      data.clientNumber = await nextClientNumber(user.companyId, tx);
      const created = await tx.client.create({ data });
      if (cv.list.length > 0) {
        await tx.contact.createMany({
          data: cv.list.map((row) => ({
            companyId: user.companyId,
            clientId: created.id,
            firstName: row.firstName,
            lastName: row.lastName,
            email: row.email,
            phone: row.phone ?? null,
            mobile: row.mobile ?? null,
            jobTitle: row.jobTitle ?? null,
            isPrimaryContact: row.isPrimaryContact,
            isBillingContact: row.isBillingContact,
          })),
        });
      }
      await tx.clientActivityLog.create({
        data: activityLogData({
          clientId: created.id,
          companyId: user.companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          kind: "CLIENT_CREATED",
          summary: `Client created: ${displayName}`,
        }),
      });
      return tx.client.findUniqueOrThrow({
        where: { id: created.id },
        include: clientDetailInclude,
      });
    });

    res.status(201).json(client);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create client" });
  }
});

router.put("/clients/:id", requireAuth, attachPermissions, requirePermission("clients.edit"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const body = req.body || {};

    const existing = await prisma.client.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) {
      return res.status(404).json({ message: "Client not found" });
    }

    const oldContacts = await prisma.contact.findMany({
      where: { clientId: id },
      orderBy: { createdAt: "asc" },
    });

    const addrErr = validateBillingAddress(body);
    if (addrErr) {
      return res.status(400).json({ message: addrErr });
    }
    const cv = parseContacts(body.contacts);
    if (!cv.ok) {
      return res.status(400).json({ message: cv.message });
    }

    const data: Prisma.ClientUpdateInput = {};
    if (body.displayName !== undefined) {
      const d = typeof body.displayName === "string" ? body.displayName.trim() : "";
      if (!d) {
        return res.status(400).json({ message: "displayName cannot be empty" });
      }
      data.displayName = d;
    }
    if (body.clientType !== undefined) data.clientType = body.clientType as ClientType;
    if (body.status !== undefined) data.status = body.status as ClientStatus;
    if (body.billingStreet !== undefined) data.billingStreet = String(body.billingStreet).trim();
    if (body.billingCity !== undefined) data.billingCity = String(body.billingCity).trim();
    if (body.billingCountry !== undefined) data.billingCountry = String(body.billingCountry).trim();
    if (body.billingPostalCode !== undefined) data.billingPostalCode = String(body.billingPostalCode).trim();
    if (body.defaultCurrency !== undefined) data.defaultCurrency = body.defaultCurrency ? String(body.defaultCurrency) : null;
    if (body.paymentTerms !== undefined) data.paymentTerms = body.paymentTerms as PaymentTerms;
    if (body.chargeTax !== undefined) data.chargeTax = Boolean(body.chargeTax);
    if (body.taxNumber !== undefined) data.taxNumber = body.taxNumber ? String(body.taxNumber).trim() : null;
    if (body.defaultTaxRate !== undefined) {
      data.defaultTaxRate = body.defaultTaxRate !== null && body.defaultTaxRate !== "" ? parseFloat(String(body.defaultTaxRate)) : null;
    }
    if (body.website !== undefined) data.website = body.website ? String(body.website).trim() : null;
    if (body.industry !== undefined) data.industry = body.industry ? String(body.industry).trim() : null;
    if (body.internalNotes !== undefined) data.internalNotes = body.internalNotes != null ? String(body.internalNotes) : null;
    if (body.clientSince !== undefined) data.clientSince = body.clientSince ? new Date(String(body.clientSince)) : null;
    if (body.tags !== undefined) {
      data.tags =
        typeof body.tags === "string"
          ? body.tags
          : Array.isArray(body.tags)
            ? body.tags.join(",")
            : null;
    }

    const addrErr2 = validateBillingAddress({
      billingStreet: (data.billingStreet as string) ?? existing.billingStreet,
      billingCity: (data.billingCity as string) ?? existing.billingCity,
      billingCountry: (data.billingCountry as string) ?? existing.billingCountry,
      billingPostalCode: (data.billingPostalCode as string) ?? existing.billingPostalCode,
    } as Record<string, unknown>);
    if (addrErr2) {
      return res.status(400).json({ message: addrErr2 });
    }

    const statusChanged =
      body.status !== undefined && (body.status as ClientStatus) !== existing.status;
    const detailsChanged = clientScalarDetailsChanged(existing as Record<string, unknown>, data);
    const contactLogs = contactDiffLogs(oldContacts, cv.list);

    const client = await prisma.$transaction(async (tx) => {
      await tx.client.update({ where: { id }, data });
      if (statusChanged && body.status !== undefined) {
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: id,
            companyId: user.companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: "CLIENT_STATUS_CHANGED",
            fromStatus: existing.status,
            toStatus: body.status as ClientStatus,
            summary: `Status changed (${existing.status} → ${body.status})`,
          }),
        });
      }
      if (detailsChanged) {
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: id,
            companyId: user.companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: "CLIENT_DETAILS_EDITED",
            summary: "Client details updated",
          }),
        });
      }
      for (const cl of contactLogs) {
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: id,
            companyId: user.companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: cl.kind,
            summary: cl.summary,
          }),
        });
      }
      await tx.contact.deleteMany({ where: { clientId: id } });
      if (cv.list.length > 0) {
        await tx.contact.createMany({
          data: cv.list.map((row) => ({
            companyId: user.companyId,
            clientId: id,
            firstName: row.firstName,
            lastName: row.lastName,
            email: row.email,
            phone: row.phone ?? null,
            mobile: row.mobile ?? null,
            jobTitle: row.jobTitle ?? null,
            isPrimaryContact: row.isPrimaryContact,
            isBillingContact: row.isBillingContact,
          })),
        });
      }
      return tx.client.findUniqueOrThrow({
        where: { id },
        include: clientDetailInclude,
      });
    });

    res.json(client);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update client" });
  }
});

router.patch("/clients/:id/notes", requireAuth, attachPermissions, requirePermission("clients.internal_notes"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const body = req.body || {};
    const internalNotes =
      body.internalNotes != null && String(body.internalNotes) !== "" ? String(body.internalNotes) : null;

    const existing = await prisma.client.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) {
      return res.status(404).json({ message: "Client not found" });
    }

    const prevNotes = existing.internalNotes ?? null;
    const notesChanged = prevNotes !== internalNotes;

    await prisma.$transaction(async (tx) => {
      await tx.client.update({
        where: { id },
        data: {
          internalNotes,
          internalNotesUpdatedAt: new Date(),
          internalNotesUpdatedByUserId: user.id,
        },
      });
      if (notesChanged) {
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: id,
            companyId: user.companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: "NOTE_UPDATED",
            summary: "Note updated",
          }),
        });
      }
    });

    const client = await prisma.client.findFirst({
      where: { id },
      include: clientDetailInclude,
    });
    res.json(client);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save notes" });
  }
});

router.patch("/clients/:id/billing", requireAuth, attachPermissions, requirePermission("clients.edit"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const body = req.body || {};

    const existing = await prisma.client.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) {
      return res.status(404).json({ message: "Client not found" });
    }

    const merged: Record<string, unknown> = {
      billingStreet: body.billingStreet !== undefined ? String(body.billingStreet).trim() : existing.billingStreet,
      billingCity: body.billingCity !== undefined ? String(body.billingCity).trim() : existing.billingCity,
      billingCountry: body.billingCountry !== undefined ? String(body.billingCountry).trim() : existing.billingCountry,
      billingPostalCode:
        body.billingPostalCode !== undefined ? String(body.billingPostalCode).trim() : existing.billingPostalCode,
    };
    const addrErr = validateBillingAddress(merged);
    if (addrErr) {
      return res.status(400).json({ message: addrErr });
    }

    const data: Prisma.ClientUpdateInput = {
      billingStreet: merged.billingStreet as string,
      billingCity: merged.billingCity as string,
      billingCountry: merged.billingCountry as string,
      billingPostalCode: merged.billingPostalCode as string,
    };
    if (body.defaultCurrency !== undefined) {
      data.defaultCurrency = body.defaultCurrency ? String(body.defaultCurrency) : null;
    }
    if (body.paymentTerms !== undefined) {
      data.paymentTerms = body.paymentTerms as PaymentTerms;
    }
    if (body.taxNumber !== undefined) {
      data.taxNumber = body.taxNumber ? String(body.taxNumber).trim() : null;
    }
    if (body.chargeTax !== undefined) {
      data.chargeTax = Boolean(body.chargeTax);
    }

    const billingChanged = clientScalarDetailsChanged(existing as Record<string, unknown>, data);

    await prisma.$transaction(async (tx) => {
      await tx.client.update({ where: { id }, data });
      if (billingChanged) {
        await tx.clientActivityLog.create({
          data: activityLogData({
            clientId: id,
            companyId: user.companyId,
            userId: user.id,
            userEmail: user.email ?? null,
            kind: "CLIENT_DETAILS_EDITED",
            summary: "Billing details updated",
          }),
        });
      }
    });

    const client = await prisma.client.findFirst({
      where: { id },
      include: clientDetailInclude,
    });
    res.json(client);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update billing details" });
  }
});

// Status-only update (reactivate, etc.) with activity log
router.patch("/clients/:id/status", requireAuth, attachPermissions, requirePermission("clients.edit"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const { status } = req.body || {};
    if (!status || !["ACTIVE", "INACTIVE"].includes(status)) {
      return res.status(400).json({ message: "status must be ACTIVE or INACTIVE" });
    }
    const nextStatus = status as ClientStatus;
    const existing = await prisma.client.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) {
      return res.status(404).json({ message: "Client not found" });
    }
    if (existing.status === nextStatus) {
      const unchanged = await prisma.client.findFirst({
        where: { id },
        include: clientDetailInclude,
      });
      return res.json(unchanged);
    }

    await prisma.$transaction(async (tx) => {
      await tx.client.update({ where: { id }, data: { status: nextStatus } });
      await tx.clientActivityLog.create({
        data: activityLogData({
          clientId: id,
          companyId: user.companyId,
          userId: user.id,
          userEmail: user.email ?? null,
          fromStatus: existing.status,
          toStatus: nextStatus,
          kind: "CLIENT_STATUS_CHANGED",
          summary: `Status changed (${existing.status} → ${nextStatus})`,
        }),
      });
    });

    const updated = await prisma.client.findFirst({
      where: { id },
      include: clientDetailInclude,
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update status" });
  }
});

router.get("/clients/:id/activity", requireAuth, attachPermissions, requirePermission("clients.view"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const ok = await prisma.client.findFirst({
      where: { id, companyId: user.companyId },
      select: { id: true },
    });
    if (!ok) {
      return res.status(404).json({ message: "Client not found" });
    }
    const logs = await prisma.clientActivityLog.findMany({
      where: { clientId: id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json(logs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch activity" });
  }
});

router.delete("/clients/:id", requireAuth, attachPermissions, requirePermission("clients.delete"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const existing = await prisma.client.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) {
      return res.status(404).json({ message: "Client not found" });
    }
    const [invCount, quoteCount] = await Promise.all([
      prisma.invoice.count({ where: { clientId: id } }),
      prisma.quote.count({ where: { clientId: id } }),
    ]);
    if (invCount > 0 || quoteCount > 0) {
      return res.status(400).json({
        message:
          "Cannot delete a client that has invoice or quote history. Deactivate the client instead.",
        code: "CLIENT_HAS_HISTORY",
      });
    }
    await prisma.client.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete client" });
  }
});

export default router;
