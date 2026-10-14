import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/ems", ...guardArea(["ems.view"]));

function parseIsoDate(s: unknown): Date | null {
  if (typeof s !== "string" || !s.trim()) return null;
  const d = new Date(s.trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

/** GET /ems/overview */
router.get("/ems/overview", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const companyId = user.companyId as string;

    const now = new Date();
    const weekEnd = new Date(now);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const [userCount, activeProfiles, shiftsThisWeek, openRequisitions, candidatesByStage, shiftsActiveNow, primaryOwner] =
      await Promise.all([
        prisma.user.count({ where: { companyId } }),
        prisma.emsEmployeeProfile.count({
          where: { companyId, employmentStatus: "ACTIVE" },
        }),
        prisma.emsShiftAssignment.count({
          where: {
            companyId,
            startsAt: { gte: now, lte: weekEnd },
            status: { not: "CANCELLED" },
          },
        }),
        prisma.emsJobRequisition.count({
          where: { companyId, status: "OPEN" },
        }),
        prisma.emsCandidate.groupBy({
          by: ["stage"],
          where: { companyId },
          _count: { _all: true },
        }),
        prisma.emsShiftAssignment.count({
          where: {
            companyId,
            status: { not: "CANCELLED" },
            startsAt: { lte: now },
            endsAt: { gte: now },
          },
        }),
        prisma.user.findFirst({
          where: { companyId, role: "OWNER" },
          orderBy: { createdAt: "asc" },
          select: { name: true, email: true },
        }),
      ]);

    const stageCounts: Record<string, number> = {};
    for (const row of candidatesByStage) {
      stageCounts[row.stage] = row._count._all;
    }

    res.json({
      userCount,
      activeProfiles,
      shiftsThisWeek,
      openRequisitions,
      candidateStageCounts: stageCounts,
      shiftsActiveNow,
      primaryOwner: primaryOwner
        ? { name: primaryOwner.name, email: primaryOwner.email }
        : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load EMS overview" });
  }
});

/** GET /ems/profiles — company users with optional EMS profile */
router.get("/ems/profiles", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const rows = await prisma.user.findMany({
      where: { companyId: user.companyId },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        emsProfile: {
          include: { manager: { select: { id: true, name: true, email: true } } },
        },
      },
    });
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list EMS profiles" });
  }
});

/** PUT /ems/profiles/:userId — upsert profile (same company only) */
router.put("/ems/profiles/:userId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const targetUserId = req.params.userId;
    if (!targetUserId) return res.status(400).json({ message: "userId required" });

    const target = await prisma.user.findFirst({
      where: { id: targetUserId, companyId: user.companyId },
      select: { id: true },
    });
    if (!target) return res.status(404).json({ message: "User not found" });

    const body = req.body || {};
    const jobTitle = typeof body.jobTitle === "string" ? body.jobTitle.trim() || null : null;
    const department = typeof body.department === "string" ? body.department.trim() || null : null;
    const employeeNumber = typeof body.employeeNumber === "string" ? body.employeeNumber.trim() || null : null;
    const employmentStatus =
      body.employmentStatus === "ACTIVE" || body.employmentStatus === "ON_LEAVE" || body.employmentStatus === "TERMINATED"
        ? body.employmentStatus
        : undefined;
    const hireDate = parseIsoDate(body.hireDate);

    let managerUserId: string | null | undefined = undefined;
    if (body.managerUserId === null || body.managerUserId === "") {
      managerUserId = null;
    } else if (typeof body.managerUserId === "string" && body.managerUserId.trim()) {
      const mgr = await prisma.user.findFirst({
        where: { id: body.managerUserId.trim(), companyId: user.companyId },
        select: { id: true },
      });
      if (!mgr) return res.status(400).json({ message: "Manager not found in company" });
      if (mgr.id === targetUserId) return res.status(400).json({ message: "User cannot be their own manager" });
      managerUserId = mgr.id;
    }

    const saved = await prisma.emsEmployeeProfile.upsert({
      where: { userId: targetUserId },
      create: {
        companyId: user.companyId,
        userId: targetUserId,
        jobTitle,
        department,
        employeeNumber,
        employmentStatus: employmentStatus ?? "ACTIVE",
        hireDate,
        managerUserId: managerUserId ?? null,
      },
      update: {
        jobTitle,
        department,
        employeeNumber,
        ...(employmentStatus ? { employmentStatus } : {}),
        hireDate: hireDate === null ? null : hireDate ?? undefined,
        ...(managerUserId !== undefined ? { managerUserId } : {}),
      },
      include: { manager: { select: { id: true, name: true, email: true } } },
    });

    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save EMS profile" });
  }
});

/** GET /ems/shifts?from=ISO&to=ISO */
router.get("/ems/shifts", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const from = parseIsoDate(req.query.from as string);
    const to = parseIsoDate(req.query.to as string);
    if (!from || !to) {
      return res.status(400).json({ message: "Query params from and to (ISO dates) are required" });
    }

    const items = await prisma.emsShiftAssignment.findMany({
      where: {
        companyId: user.companyId,
        startsAt: { gte: from, lte: to },
      },
      orderBy: { startsAt: "asc" },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list shifts" });
  }
});

/** POST /ems/shifts */
router.post("/ems/shifts", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const startsAt = parseIsoDate(body.startsAt);
    const endsAt = parseIsoDate(body.endsAt);
    if (!userId || !startsAt || !endsAt) {
      return res.status(400).json({ message: "userId, startsAt, and endsAt (ISO) are required" });
    }
    if (endsAt <= startsAt) {
      return res.status(400).json({ message: "endsAt must be after startsAt" });
    }

    const assignee = await prisma.user.findFirst({
      where: { id: userId, companyId: user.companyId },
      select: { id: true },
    });
    if (!assignee) return res.status(404).json({ message: "User not found" });

    const notes = typeof body.notes === "string" ? body.notes.trim() || null : null;
    const status = typeof body.status === "string" && body.status.trim() ? body.status.trim() : "SCHEDULED";

    const created = await prisma.emsShiftAssignment.create({
      data: {
        companyId: user.companyId,
        userId,
        startsAt,
        endsAt,
        notes,
        status,
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create shift" });
  }
});

/** PATCH /ems/shifts/:id */
router.patch("/ems/shifts/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id required" });
    const existing = await prisma.emsShiftAssignment.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) return res.status(404).json({ message: "Shift not found" });

    const body = req.body || {};
    let startsAt: Date | undefined;
    if (body.startsAt !== undefined) {
      const d = parseIsoDate(body.startsAt);
      if (!d) return res.status(400).json({ message: "Invalid startsAt" });
      startsAt = d;
    }
    let endsAt: Date | undefined;
    if (body.endsAt !== undefined) {
      const d = parseIsoDate(body.endsAt);
      if (!d) return res.status(400).json({ message: "Invalid endsAt" });
      endsAt = d;
    }
    const notes = body.notes !== undefined ? (typeof body.notes === "string" ? body.notes.trim() || null : null) : undefined;
    const status = typeof body.status === "string" ? body.status.trim() : undefined;

    const nextStart = startsAt ?? existing.startsAt;
    const nextEnd = endsAt ?? existing.endsAt;
    if (nextEnd <= nextStart) {
      return res.status(400).json({ message: "endsAt must be after startsAt" });
    }

    const updated = await prisma.emsShiftAssignment.update({
      where: { id },
      data: {
        ...(startsAt !== undefined ? { startsAt: startsAt } : {}),
        ...(endsAt !== undefined ? { endsAt: endsAt } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(status !== undefined ? { status } : {}),
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update shift" });
  }
});

/** DELETE /ems/shifts/:id */
router.delete("/ems/shifts/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id required" });
    const existing = await prisma.emsShiftAssignment.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) return res.status(404).json({ message: "Shift not found" });

    await prisma.emsShiftAssignment.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete shift" });
  }
});

function parseYmd(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const t = s.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  return t;
}

const CALENDAR_HOLIDAY_TITLE_PREFIX = "[HOLIDAY]";

function isCalendarHolidayTitle(title: string): boolean {
  return title.trim().toUpperCase().startsWith(CALENDAR_HOLIDAY_TITLE_PREFIX);
}

function canManageCompanyCalendarHolidays(user: { role: string }): boolean {
  return user.role === "OWNER" || user.role === "ADMIN";
}

/** GET /ems/calendar-reminders?from=YYYY-MM-DD&to=YYYY-MM-DD */
router.get("/ems/calendar-reminders", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const from = parseYmd(req.query.from);
    const to = parseYmd(req.query.to);
    if (!from || !to) {
      return res.status(400).json({ message: "from and to query params (YYYY-MM-DD) are required" });
    }
    if (from > to) {
      return res.status(400).json({ message: "from must be <= to" });
    }
    const rows = await prisma.emsCalendarReminder.findMany({
      where: {
        companyId: user.companyId,
        dateYmd: { gte: from, lte: to },
      },
      orderBy: [{ dateYmd: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        dateYmd: true,
        title: true,
        note: true,
        createdByUserId: true,
        createdAt: true,
      },
    });
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list calendar reminders" });
  }
});

/** POST /ems/calendar-reminders */
router.post("/ems/calendar-reminders", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const dateYmd = parseYmd(body.dateYmd);
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!dateYmd || !title) {
      return res.status(400).json({ message: "dateYmd (YYYY-MM-DD) and title are required" });
    }
    const note = typeof body.note === "string" ? body.note.trim() || null : null;
    if (isCalendarHolidayTitle(title) && !canManageCompanyCalendarHolidays(user)) {
      return res.status(403).json({ message: "Only an admin can mark company holidays." });
    }
    const created = await prisma.emsCalendarReminder.create({
      data: {
        companyId: user.companyId,
        dateYmd,
        title,
        note,
        createdByUserId: user.id,
      },
      select: {
        id: true,
        dateYmd: true,
        title: true,
        note: true,
        createdByUserId: true,
        createdAt: true,
      },
    });
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create calendar reminder" });
  }
});

/** DELETE /ems/calendar-reminders/:id */
router.delete("/ems/calendar-reminders/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id required" });
    const existing = await prisma.emsCalendarReminder.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) return res.status(404).json({ message: "Reminder not found" });
    if (isCalendarHolidayTitle(existing.title) && !canManageCompanyCalendarHolidays(user)) {
      return res.status(403).json({ message: "Only an admin can remove company holidays." });
    }
    await prisma.emsCalendarReminder.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete calendar reminder" });
  }
});

/** GET /ems/requisitions */
router.get("/ems/requisitions", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const items = await prisma.emsJobRequisition.findMany({
      where: { companyId: user.companyId },
      orderBy: { updatedAt: "desc" },
      include: {
        _count: { select: { candidates: true } },
      },
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list requisitions" });
  }
});

/** POST /ems/requisitions */
router.post("/ems/requisitions", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) return res.status(400).json({ message: "title is required" });

    const department = typeof body.department === "string" ? body.department.trim() || null : null;
    const headcount = typeof body.headcount === "number" && body.headcount > 0 ? Math.floor(body.headcount) : 1;
    const status =
      body.status === "OPEN" || body.status === "ON_HOLD" || body.status === "CLOSED" ? body.status : "OPEN";

    let hiringManagerUserId: string | null = null;
    if (typeof body.hiringManagerUserId === "string" && body.hiringManagerUserId.trim()) {
      const hm = await prisma.user.findFirst({
        where: { id: body.hiringManagerUserId.trim(), companyId: user.companyId },
        select: { id: true },
      });
      if (!hm) return res.status(400).json({ message: "Hiring manager not found" });
      hiringManagerUserId = hm.id;
    }

    const created = await prisma.emsJobRequisition.create({
      data: {
        companyId: user.companyId,
        title,
        department,
        headcount,
        status,
        hiringManagerUserId,
      },
    });
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create requisition" });
  }
});

/** PATCH /ems/requisitions/:id */
router.patch("/ems/requisitions/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id required" });
    const existing = await prisma.emsJobRequisition.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) return res.status(404).json({ message: "Requisition not found" });

    const body = req.body || {};
    const title = typeof body.title === "string" ? body.title.trim() : undefined;
    const department = body.department !== undefined ? (typeof body.department === "string" ? body.department.trim() || null : null) : undefined;
    const headcount =
      typeof body.headcount === "number" && body.headcount > 0 ? Math.floor(body.headcount) : undefined;
    const status =
      body.status === "OPEN" || body.status === "ON_HOLD" || body.status === "CLOSED" ? body.status : undefined;

    const updated = await prisma.emsJobRequisition.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(department !== undefined ? { department } : {}),
        ...(headcount !== undefined ? { headcount } : {}),
        ...(status !== undefined ? { status } : {}),
      },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update requisition" });
  }
});

/** GET /ems/candidates?requisitionId= */
router.get("/ems/candidates", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const reqId = typeof req.query.requisitionId === "string" ? req.query.requisitionId.trim() : "";
    const where: any = { companyId: user.companyId };
    if (reqId) {
      const rq = await prisma.emsJobRequisition.findFirst({
        where: { id: reqId, companyId: user.companyId },
        select: { id: true },
      });
      if (!rq) return res.status(404).json({ message: "Requisition not found" });
      where.requisitionId = reqId;
    }

    const items = await prisma.emsCandidate.findMany({
      where,
      orderBy: [{ stage: "asc" }, { updatedAt: "desc" }],
      include: { requisition: { select: { id: true, title: true } } },
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list candidates" });
  }
});

/** POST /ems/candidates */
router.post("/ems/candidates", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const requisitionId = typeof body.requisitionId === "string" ? body.requisitionId.trim() : "";
    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!requisitionId || !firstName || !lastName || !email) {
      return res.status(400).json({ message: "requisitionId, firstName, lastName, and email are required" });
    }

    const rq = await prisma.emsJobRequisition.findFirst({
      where: { id: requisitionId, companyId: user.companyId },
      select: { id: true },
    });
    if (!rq) return res.status(404).json({ message: "Requisition not found" });

    const phone = typeof body.phone === "string" ? body.phone.trim() || null : null;
    const notes = typeof body.notes === "string" ? body.notes.trim() || null : null;
    const stage =
      typeof body.stage === "string" &&
      ["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED", "REJECTED"].includes(body.stage)
        ? body.stage
        : "APPLIED";

    const created = await prisma.emsCandidate.create({
      data: {
        companyId: user.companyId,
        requisitionId,
        firstName,
        lastName,
        email,
        phone,
        notes,
        stage,
      },
      include: { requisition: { select: { id: true, title: true } } },
    });
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create candidate" });
  }
});

/** PATCH /ems/candidates/:id */
router.patch("/ems/candidates/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id required" });
    const existing = await prisma.emsCandidate.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!existing) return res.status(404).json({ message: "Candidate not found" });

    const body = req.body || {};
    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : undefined;
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : undefined;
    const email = typeof body.email === "string" ? body.email.trim() : undefined;
    const phone = body.phone !== undefined ? (typeof body.phone === "string" ? body.phone.trim() || null : null) : undefined;
    const notes = body.notes !== undefined ? (typeof body.notes === "string" ? body.notes.trim() || null : null) : undefined;
    const stage =
      typeof body.stage === "string" &&
      ["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED", "REJECTED"].includes(body.stage)
        ? body.stage
        : undefined;

    const updated = await prisma.emsCandidate.update({
      where: { id },
      data: {
        ...(firstName !== undefined ? { firstName } : {}),
        ...(lastName !== undefined ? { lastName } : {}),
        ...(email !== undefined ? { email } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(stage !== undefined ? { stage } : {}),
      },
      include: { requisition: { select: { id: true, title: true } } },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update candidate" });
  }
});

export default router;
