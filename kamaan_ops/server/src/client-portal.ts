/**
 * Client portal — a separate external surface for clients (not staff `User`s).
 *
 * Auth is email + password against `ClientPortalUser`, issuing a JWT marked
 * `kind: "client"`. Every read is scoped to the caller's own client id, so a
 * client can only ever see their own projects, quotes, invoices and messages.
 *
 * Staff provisioning routes (create/disable a client login) live at the bottom
 * and are guarded by the normal staff permission middleware.
 */
import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "./prisma";
import { AuthRequest, requireAuth } from "./auth";
import { attachPermissions, requirePermission } from "./permission-middleware";
import {
  TaskStatus,
  TaskType,
  ClientDecision,
  computeProgress,
  serializeTask,
  TASK_COUNT_INCLUDE,
} from "./task-workflow";
import {
  buildClientMonthlyReport,
  renderClientReportHtml,
  renderClientReportPdf,
} from "./client-report";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET!;

interface PortalRequest extends Request {
  portal?: { id: string; companyId: string; clientId: string };
}

function str(v: unknown, fb = ""): string {
  return typeof v === "string" ? v : fb;
}

function createPortalToken(p: { id: string; companyId: string; clientId: string }) {
  return jwt.sign({ sub: p.id, kind: "client", companyId: p.companyId, clientId: p.clientId }, JWT_SECRET, {
    expiresIn: "7d",
  });
}

/** Verify a client portal JWT and load the (still-enabled) portal user. */
async function requireClientAuth(req: PortalRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return res.status(401).json({ message: "Missing token" });
  try {
    const decoded = jwt.verify(authHeader.substring("Bearer ".length), JWT_SECRET) as {
      sub?: string;
      kind?: string;
    };
    if (decoded.kind !== "client" || typeof decoded.sub !== "string") {
      return res.status(401).json({ message: "Invalid token" });
    }
    const pu = await prisma.clientPortalUser.findUnique({
      where: { id: decoded.sub },
      select: { id: true, companyId: true, clientId: true, disabledAt: true },
    });
    if (!pu || pu.disabledAt) return res.status(401).json({ message: "Session expired. Please sign in again." });
    req.portal = { id: pu.id, companyId: pu.companyId, clientId: pu.clientId };
    next();
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) return res.status(401).json({ message: "Invalid token" });
    console.error(err);
    return res.status(500).json({ message: "Authentication check failed" });
  }
}

// ----------------------------------------------------------------- Portal auth

/** POST /portal/login */
router.post("/portal/login", async (req: Request, res: Response) => {
  try {
    const email = str(req.body?.email).trim().toLowerCase();
    const password = str(req.body?.password);
    if (!email || !password) return res.status(400).json({ message: "email and password are required" });

    const pu = await prisma.clientPortalUser.findUnique({
      where: { email },
      include: { client: { select: { displayName: true } }, company: { select: { name: true } } },
    });
    if (!pu || pu.disabledAt) return res.status(401).json({ message: "Invalid credentials" });

    const ok = await bcrypt.compare(password, pu.passwordHash);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });

    await prisma.clientPortalUser.update({ where: { id: pu.id }, data: { lastLoginAt: new Date() } });
    const token = createPortalToken({ id: pu.id, companyId: pu.companyId, clientId: pu.clientId });
    res.json({
      token,
      profile: {
        id: pu.id,
        name: pu.name ?? "",
        email: pu.email,
        clientId: pu.clientId,
        clientName: pu.client.displayName,
        companyName: pu.company.name,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Login failed" });
  }
});

/** GET /portal/me */
router.get("/portal/me", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const pu = await prisma.clientPortalUser.findUnique({
      where: { id: p.id },
      include: { client: { select: { displayName: true } }, company: { select: { name: true } } },
    });
    if (!pu) return res.status(404).json({ message: "Not found" });
    res.json({
      id: pu.id,
      name: pu.name ?? "",
      email: pu.email,
      clientId: pu.clientId,
      clientName: pu.client.displayName,
      companyName: pu.company.name,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load profile" });
  }
});

// ------------------------------------------------------------- Portal: projects

/** GET /portal/projects — the client's own projects with progress. */
router.get("/portal/projects", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const projects = await prisma.project.findMany({
      where: { companyId: p.companyId, clientId: p.clientId, archivedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    const tasks = await prisma.task.findMany({
      where: { companyId: p.companyId, projectId: { in: projects.map((x) => x.id) } },
      select: { projectId: true, status: true },
    });
    const byProject: Record<string, string[]> = {};
    for (const t of tasks) {
      const pid = t.projectId as string;
      (byProject[pid] = byProject[pid] || []).push(t.status);
    }
    res.json(
      projects.map((pr) => ({
        id: pr.id,
        name: pr.name,
        description: pr.description,
        status: pr.status,
        dueAt: pr.dueAt ? pr.dueAt.toISOString() : null,
        progress: computeProgress(byProject[pr.id] || []),
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load projects" });
  }
});

/** GET /portal/projects/:id — detail with only the client-visible tasks. */
router.get("/portal/projects/:id", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const id = str(req.params.id).trim();
    const project = await prisma.project.findFirst({
      where: { id, companyId: p.companyId, clientId: p.clientId },
    });
    if (!project) return res.status(404).json({ message: "Project not found" });

    const allStatuses = await prisma.task.findMany({ where: { projectId: id }, select: { status: true } });
    const visible = await prisma.task.findMany({
      where: { projectId: id, clientVisible: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { ...TASK_COUNT_INCLUDE, project: { select: { name: true } } },
    });
    res.json({
      id: project.id,
      name: project.name,
      description: project.description,
      status: project.status,
      dueAt: project.dueAt ? project.dueAt.toISOString() : null,
      progress: computeProgress(allStatuses.map((t) => t.status)),
      deliverables: visible.map(serializeTask),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load project" });
  }
});

/** Confirm a task is a client-visible deliverable on one of the caller's projects. */
async function clientCanActOnTask(taskId: string, companyId: string, clientId: string) {
  return prisma.task.findFirst({
    where: { id: taskId, companyId, clientVisible: true, project: { clientId } },
  });
}

/** POST /portal/tasks/:id/approve — approve a deliverable in review. */
router.post("/portal/tasks/:id/approve", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const id = str(req.params.id).trim();
    const task = await clientCanActOnTask(id, p.companyId, p.clientId);
    if (!task) return res.status(404).json({ message: "Deliverable not found" });
    if (task.status !== TaskStatus.CLIENT_REVIEW) {
      return res.status(409).json({ message: "This deliverable is not awaiting your review" });
    }
    const updated = await prisma.task.update({
      where: { id },
      data: { status: TaskStatus.DONE, clientDecision: ClientDecision.APPROVED, clientDecisionAt: new Date() },
      include: { ...TASK_COUNT_INCLUDE, project: { select: { name: true } } },
    });
    res.json(serializeTask(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to approve" });
  }
});

/** POST /portal/tasks/:id/request-changes { note } — send a deliverable back. */
router.post("/portal/tasks/:id/request-changes", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const id = str(req.params.id).trim();
    const note = str(req.body?.note).trim();
    const task = await clientCanActOnTask(id, p.companyId, p.clientId);
    if (!task) return res.status(404).json({ message: "Deliverable not found" });
    if (task.status !== TaskStatus.CLIENT_REVIEW) {
      return res.status(409).json({ message: "This deliverable is not awaiting your review" });
    }
    const updated = await prisma.task.update({
      where: { id },
      data: {
        status: TaskStatus.IN_PROGRESS,
        clientDecision: ClientDecision.CHANGES_REQUESTED,
        clientDecisionAt: new Date(),
        clientDecisionNote: note.slice(0, 2000),
      },
      include: { ...TASK_COUNT_INCLUDE, project: { select: { name: true } } },
    });
    res.json(serializeTask(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to request changes" });
  }
});

/** POST /portal/requests — the client raises a new request (lands in triage). */
router.post("/portal/requests", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const title = str(req.body?.title).trim();
    const description = str(req.body?.description).trim();
    if (!title) return res.status(400).json({ message: "A short title is required" });

    let projectId: string | null = null;
    const requestedProject = str(req.body?.projectId).trim();
    if (requestedProject) {
      const proj = await prisma.project.findFirst({
        where: { id: requestedProject, companyId: p.companyId, clientId: p.clientId },
        select: { id: true },
      });
      projectId = proj?.id ?? null;
    }

    const created = await prisma.task.create({
      data: {
        companyId: p.companyId,
        createdByUserId: await firstStaffUserId(p.companyId),
        projectId,
        title: title.slice(0, 300),
        description: description.slice(0, 5000),
        type: TaskType.REQUEST,
        status: TaskStatus.REQUEST,
        clientVisible: true,
        assigneeName: "",
      },
    });
    res.status(201).json({ id: created.id, title: created.title, status: created.status });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to submit request" });
  }
});

/** A request needs a non-null createdByUserId; attribute it to any company user. */
async function firstStaffUserId(companyId: string): Promise<string> {
  const owner = await prisma.user.findFirst({
    where: { companyId },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!owner) throw new Error("No staff user to attribute the request to");
  return owner.id;
}

// ------------------------------------------------------------- Portal: messages

function serializeMessage(m: any) {
  return {
    id: m.id,
    projectId: m.projectId,
    senderType: m.senderType,
    senderName: m.senderName ?? "",
    body: m.body,
    createdAt: m.createdAt ? m.createdAt.toISOString() : null,
  };
}

router.get("/portal/projects/:id/messages", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const projectId = str(req.params.id).trim();
    const project = await prisma.project.findFirst({
      where: { id: projectId, companyId: p.companyId, clientId: p.clientId },
      select: { id: true },
    });
    if (!project) return res.status(404).json({ message: "Project not found" });
    const rows = await prisma.projectMessage.findMany({
      where: { projectId, companyId: p.companyId },
      orderBy: { createdAt: "asc" },
    });
    res.json(rows.map(serializeMessage));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load messages" });
  }
});

router.post("/portal/projects/:id/messages", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const projectId = str(req.params.id).trim();
    const body = str(req.body?.body).trim();
    if (!body) return res.status(400).json({ message: "Message text is required" });

    const project = await prisma.project.findFirst({
      where: { id: projectId, companyId: p.companyId, clientId: p.clientId },
      select: { id: true },
    });
    if (!project) return res.status(404).json({ message: "Project not found" });

    const pu = await prisma.clientPortalUser.findUnique({
      where: { id: p.id },
      include: { client: { select: { displayName: true } } },
    });
    const created = await prisma.projectMessage.create({
      data: {
        companyId: p.companyId,
        projectId,
        senderType: "CLIENT",
        senderPortalUserId: p.id,
        senderName: pu?.name?.trim() || pu?.client.displayName || "Client",
        body: body.slice(0, 5000),
      },
    });
    res.status(201).json(serializeMessage(created));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to send message" });
  }
});

// ------------------------------------------------------- Portal: quotes & invoices

/** GET /portal/quotes — the client's own non-draft quotes. */
router.get("/portal/quotes", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const rows = await prisma.quote.findMany({
      where: { companyId: p.companyId, clientId: p.clientId, status: { not: "DRAFT" } },
      orderBy: { issueDate: "desc" },
    });
    res.json(
      rows.map((q) => ({
        id: q.id,
        quoteNumber: q.quoteNumber,
        title: q.title,
        status: q.status,
        totalCents: q.totalCents,
        currency: q.currency,
        issueDate: q.issueDate.toISOString(),
        dueDate: q.dueDate ? q.dueDate.toISOString() : null,
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load quotes" });
  }
});

async function decideQuote(
  req: PortalRequest,
  res: Response,
  decision: "ACCEPTED" | "DECLINED"
) {
  try {
    const p = req.portal!;
    const id = String(req.params.id || "").trim();
    if (!id) return res.status(400).json({ message: "id required" });

    const quote = await prisma.quote.findFirst({
      where: { id, companyId: p.companyId, clientId: p.clientId, status: { not: "DRAFT" } },
    });
    if (!quote) return res.status(404).json({ message: "Quote not found" });
    if (quote.status !== "SENT") {
      return res.status(400).json({ message: `Only sent quotes can be ${decision === "ACCEPTED" ? "approved" : "declined"} (current: ${quote.status}).` });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.quote.update({
        where: { id },
        data: { status: decision },
      });
      await tx.clientActivityLog.create({
        data: {
          clientId: p.clientId,
          companyId: p.companyId,
          userId: null,
          userEmail: null,
          kind: decision === "ACCEPTED" ? "QUOTE_ACCEPTED" : "QUOTE_DECLINED",
          summary: `Quote ${quote.quoteNumber} ${decision === "ACCEPTED" ? "approved" : "declined"} by client`,
          quoteId: id,
        },
      });
      return row;
    });

    res.json({
      id: updated.id,
      quoteNumber: updated.quoteNumber,
      title: updated.title,
      status: updated.status,
      totalCents: updated.totalCents,
      currency: updated.currency,
      issueDate: updated.issueDate.toISOString(),
      dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update quote" });
  }
}

/** POST /portal/quotes/:id/approve */
router.post("/portal/quotes/:id/approve", requireClientAuth, (req, res) => decideQuote(req, res, "ACCEPTED"));
/** POST /portal/quotes/:id/decline */
router.post("/portal/quotes/:id/decline", requireClientAuth, (req, res) => decideQuote(req, res, "DECLINED"));

/** GET /portal/invoices — the client's own non-draft invoices. */
router.get("/portal/invoices", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const rows = await prisma.invoice.findMany({
      where: { companyId: p.companyId, clientId: p.clientId, status: { not: "DRAFT" } },
      orderBy: { issueDate: "desc" },
    });

    // First portal open marks unpaid invoices as viewed (honest activity log).
    const unviewed = rows.filter((inv) => !inv.viewedAt && (inv.status === "SENT" || inv.status === "OVERDUE"));
    if (unviewed.length) {
      const now = new Date();
      await prisma.$transaction(async (tx) => {
        for (const inv of unviewed) {
          await tx.invoice.update({ where: { id: inv.id }, data: { viewedAt: now } });
          await tx.clientActivityLog.create({
            data: {
              clientId: p.clientId,
              companyId: p.companyId,
              userId: null,
              userEmail: null,
              kind: "INVOICE_VIEWED_BY_CLIENT",
              summary: `Invoice ${inv.invoiceNumber} viewed in client portal`,
              invoiceId: inv.id,
            },
          });
        }
      });
    }

    res.json(
      rows.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        status: inv.status,
        currency: inv.currency,
        totalCents: inv.totalCents,
        amountPaidCents: inv.amountPaidCents,
        dueCents: Math.max(0, inv.totalCents - inv.amountPaidCents),
        issueDate: inv.issueDate.toISOString(),
        dueDate: inv.dueDate ? inv.dueDate.toISOString() : null,
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load invoices" });
  }
});

/** GET /portal/report?month=YYYY-MM — monthly delivery & billing summary for this client. */
router.get("/portal/report", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const monthParam = typeof req.query.month === "string" ? req.query.month : "";
    const result = await buildClientMonthlyReport(p.companyId, p.clientId, monthParam);
    if (!result.ok) return res.status(result.status).json({ message: result.message });
    res.json(result.report);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to build monthly report" });
  }
});

/** GET /portal/report/pdf?month=YYYY-MM — PDF of the monthly report. */
router.get("/portal/report/pdf", requireClientAuth, async (req: PortalRequest, res: Response) => {
  try {
    const p = req.portal!;
    const monthParam = typeof req.query.month === "string" ? req.query.month : "";
    const result = await buildClientMonthlyReport(p.companyId, p.clientId, monthParam);
    if (!result.ok) return res.status(result.status).json({ message: result.message });

    const company = await prisma.company.findFirst({
      where: { id: p.companyId },
      select: { name: true },
    });
    const html = renderClientReportHtml(result.report, company?.name || "Kamaan");
    const pdf = await renderClientReportPdf(html);
    const filename = `monthly-report-${result.report.period.month}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(pdf);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to generate report PDF" });
  }
});

// =================================================== Staff: provision client logins

function serializePortalUser(pu: any) {
  return {
    id: pu.id,
    clientId: pu.clientId,
    email: pu.email,
    name: pu.name ?? "",
    disabled: !!pu.disabledAt,
    lastLoginAt: pu.lastLoginAt ? pu.lastLoginAt.toISOString() : null,
    createdAt: pu.createdAt ? pu.createdAt.toISOString() : null,
  };
}

/** GET /clients/:id/portal-users — list logins for a client. */
router.get(
  "/clients/:id/portal-users",
  requireAuth,
  attachPermissions,
  requirePermission("clients.view"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const clientId = str(req.params.id).trim();
      const rows = await prisma.clientPortalUser.findMany({
        where: { companyId: u.companyId, clientId },
        orderBy: { createdAt: "asc" },
      });
      res.json(rows.map(serializePortalUser));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to load client logins" });
    }
  }
);

/** POST /clients/:id/portal-users { email, password, name } — create a client login. */
router.post(
  "/clients/:id/portal-users",
  requireAuth,
  attachPermissions,
  requirePermission("clients.edit"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const clientId = str(req.params.id).trim();
      const email = str(req.body?.email).trim().toLowerCase();
      const password = str(req.body?.password);
      const name = str(req.body?.name).trim();
      if (!email || !password) return res.status(400).json({ message: "email and password are required" });
      if (password.length < 8) return res.status(400).json({ message: "Password must be at least 8 characters" });

      const client = await prisma.client.findFirst({
        where: { id: clientId, companyId: u.companyId },
        select: { id: true },
      });
      if (!client) return res.status(404).json({ message: "Client not found" });

      const existing = await prisma.clientPortalUser.findUnique({ where: { email }, select: { id: true } });
      if (existing) return res.status(409).json({ message: "That email already has a login" });

      const passwordHash = await bcrypt.hash(password, 10);
      const created = await prisma.clientPortalUser.create({
        data: { companyId: u.companyId, clientId, email, passwordHash, name: name || null },
      });
      res.status(201).json(serializePortalUser(created));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to create client login" });
    }
  }
);

/** PATCH /portal-users/:id { disabled?, password? } — disable/enable or reset password. */
router.patch(
  "/portal-users/:id",
  requireAuth,
  attachPermissions,
  requirePermission("clients.edit"),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.user!;
      const id = str(req.params.id).trim();
      const existing = await prisma.clientPortalUser.findFirst({
        where: { id, companyId: u.companyId },
        select: { id: true },
      });
      if (!existing) return res.status(404).json({ message: "Login not found" });

      const data: Record<string, unknown> = {};
      if (typeof req.body?.disabled === "boolean") data.disabledAt = req.body.disabled ? new Date() : null;
      if (typeof req.body?.password === "string" && req.body.password.length >= 8) {
        data.passwordHash = await bcrypt.hash(req.body.password, 10);
      }
      const updated = await prisma.clientPortalUser.update({ where: { id }, data });
      res.json(serializePortalUser(updated));
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to update login" });
    }
  }
);

export default router;
