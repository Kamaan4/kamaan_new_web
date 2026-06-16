import { Router, Request, Response, NextFunction } from "express";
import crypto from "crypto";
import path from "path";
import fs from "fs";
import multer from "multer";
import bcrypt from "bcryptjs";
import prisma from "./prisma";
import { AuthRequest, requireAuth } from "./auth";
import { verifyGoogleIdToken } from "./google-auth";

const router = Router();
const HOLIDAY_REMINDER_PREFIX = "[HOLIDAY]";

interface AgentRequest extends Request {
  agent?: { deviceId: string; companyId: string; userId: string | null };
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function generatePairingCode(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += alphabet[(bytes[i] ?? 0) % alphabet.length];
  }
  return out;
}

function getAgentToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.substring("Bearer ".length).trim();
  }
  const xAgentToken = req.headers["x-agent-token"];
  if (typeof xAgentToken === "string" && xAgentToken.trim()) {
    return xAgentToken.trim();
  }
  return null;
}

function localServerYmd(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function requireAgentAuth(req: AgentRequest, res: Response, next: NextFunction) {
  try {
    const token = getAgentToken(req);
    if (!token) {
      return res.status(401).json({ message: "Missing agent token" });
    }
    const tokenHash = hashToken(token);
    const device = await prisma.trackedDevice.findFirst({
      where: { authTokenHash: tokenHash },
      select: { id: true, companyId: true, userId: true },
    });
    if (!device) {
      return res.status(401).json({ message: "Invalid agent token" });
    }
    req.agent = { deviceId: device.id, companyId: device.companyId, userId: device.userId };
    next();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Agent auth failed" });
  }
}

router.post("/agent/pairing-codes", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ message: "Unauthorized" });

    const expiresInMinutesRaw = Number(req.body?.expiresInMinutes ?? 10);
    const expiresInMinutes = Number.isFinite(expiresInMinutesRaw)
      ? Math.max(1, Math.min(60, Math.floor(expiresInMinutesRaw)))
      : 10;

    let created = null as null | { id: string; code: string; expiresAt: Date };
    for (let i = 0; i < 6 && !created; i += 1) {
      const code = generatePairingCode(8);
      try {
        created = await prisma.pairingCode.create({
          data: {
            code,
            companyId: authUser.companyId,
            createdByUserId: authUser.id,
            expiresAt: new Date(Date.now() + expiresInMinutes * 60 * 1000),
          },
          select: { id: true, code: true, expiresAt: true },
        });
      } catch (err: any) {
        if (err?.code !== "P2002") throw err;
      }
    }

    if (!created) {
      return res.status(500).json({ message: "Could not generate pairing code" });
    }

    return res.status(201).json(created);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Failed to create pairing code" });
  }
});

router.post("/agent/pair", async (req: Request, res: Response) => {
  try {
    const code = typeof req.body?.code === "string" ? req.body.code.trim().toUpperCase() : "";
    const externalDeviceId =
      typeof req.body?.deviceId === "string" ? req.body.deviceId.trim() : "";
    const machineName =
      typeof req.body?.machineName === "string" ? req.body.machineName.trim() : null;
    const platform = typeof req.body?.platform === "string" ? req.body.platform.trim() : null;
    const appVersion =
      typeof req.body?.appVersion === "string" ? req.body.appVersion.trim() : null;
    const label = typeof req.body?.label === "string" ? req.body.label.trim() : null;

    if (!code || !externalDeviceId) {
      return res.status(400).json({ message: "code and deviceId are required" });
    }

    const pairing = await prisma.pairingCode.findFirst({
      where: { code, usedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, companyId: true },
    });
    if (!pairing) {
      return res.status(400).json({ message: "Pairing code is invalid or expired" });
    }

    const plainToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(plainToken);
    const now = new Date();

    const linkedDevice = await prisma.$transaction(async (tx) => {
      const marked = await tx.pairingCode.updateMany({
        where: { id: pairing.id, usedAt: null },
        data: { usedAt: now },
      });
      if (marked.count === 0) {
        throw new Error("PAIRING_ALREADY_USED");
      }

      const existing = await tx.trackedDevice.findFirst({
        where: { companyId: pairing.companyId, externalDeviceId },
        select: { id: true },
      });

      const device = existing
        ? await tx.trackedDevice.update({
            where: { id: existing.id },
            data: {
              machineName,
              platform,
              appVersion,
              label,
              authTokenHash: tokenHash,
              lastSeenAt: now,
            },
            select: { id: true, companyId: true, machineName: true, platform: true },
          })
        : await tx.trackedDevice.create({
            data: {
              companyId: pairing.companyId,
              externalDeviceId,
              machineName,
              platform,
              appVersion,
              label,
              authTokenHash: tokenHash,
              lastSeenAt: now,
            },
            select: { id: true, companyId: true, machineName: true, platform: true },
          });

      await tx.pairingCode.update({
        where: { id: pairing.id },
        data: { usedByDeviceId: device.id },
      });
      return device;
    });

    return res.status(201).json({
      token: plainToken,
      device: linkedDevice,
    });
  } catch (err: any) {
    if (err?.message === "PAIRING_ALREADY_USED") {
      return res.status(409).json({ message: "Pairing code has already been used" });
    }
    console.error(err);
    return res.status(500).json({ message: "Pairing failed" });
  }
});

/** Google ID token + pairing code: binds device to company User matching Google email. */
router.post("/agent/register", async (req: Request, res: Response) => {
  try {
    const idToken = typeof req.body?.idToken === "string" ? req.body.idToken.trim() : "";
    const code = typeof req.body?.code === "string" ? req.body.code.trim().toUpperCase() : "";
    const externalDeviceId =
      typeof req.body?.deviceId === "string" ? req.body.deviceId.trim() : "";
    const machineName =
      typeof req.body?.machineName === "string" ? req.body.machineName.trim() : null;
    const platform = typeof req.body?.platform === "string" ? req.body.platform.trim() : null;
    const appVersion =
      typeof req.body?.appVersion === "string" ? req.body.appVersion.trim() : null;
    const label = typeof req.body?.label === "string" ? req.body.label.trim() : null;

    if (!idToken || !code || !externalDeviceId) {
      return res.status(400).json({ message: "idToken, code, and deviceId are required" });
    }

    let g;
    try {
      g = await verifyGoogleIdToken(idToken);
    } catch (e: any) {
      return res.status(401).json({ message: e?.message || "Invalid Google token" });
    }

    const pairing = await prisma.pairingCode.findFirst({
      where: { code, usedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, companyId: true },
    });
    if (!pairing) {
      return res.status(400).json({ message: "Pairing code is invalid or expired" });
    }

    const companyUser = await prisma.user.findFirst({
      where: { companyId: pairing.companyId, email: g.email },
      select: { id: true },
    });
    if (!companyUser) {
      return res.status(403).json({
        message:
          "No company account matches your Google email. Ask an admin to invite you with this email.",
      });
    }

    const plainToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(plainToken);
    const now = new Date();

    const linkedDevice = await prisma.$transaction(async (tx) => {
      const marked = await tx.pairingCode.updateMany({
        where: { id: pairing.id, usedAt: null },
        data: { usedAt: now },
      });
      if (marked.count === 0) {
        throw new Error("PAIRING_ALREADY_USED");
      }

      const existing = await tx.trackedDevice.findFirst({
        where: { companyId: pairing.companyId, externalDeviceId },
        select: { id: true },
      });

      const device = existing
        ? await tx.trackedDevice.update({
            where: { id: existing.id },
            data: {
              userId: companyUser.id,
              machineName,
              platform,
              appVersion,
              label,
              authTokenHash: tokenHash,
              lastSeenAt: now,
            },
            select: { id: true, companyId: true, machineName: true, platform: true, userId: true },
          })
        : await tx.trackedDevice.create({
            data: {
              companyId: pairing.companyId,
              userId: companyUser.id,
              externalDeviceId,
              machineName,
              platform,
              appVersion,
              label,
              authTokenHash: tokenHash,
              lastSeenAt: now,
            },
            select: { id: true, companyId: true, machineName: true, platform: true, userId: true },
          });

      await tx.pairingCode.update({
        where: { id: pairing.id },
        data: { usedByDeviceId: device.id },
      });
      return device;
    });

    return res.status(201).json({
      token: plainToken,
      device: linkedDevice,
    });
  } catch (err: any) {
    if (err?.message === "PAIRING_ALREADY_USED") {
      return res.status(409).json({ message: "Pairing code has already been used" });
    }
    console.error(err);
    return res.status(500).json({ message: "Registration failed" });
  }
});

/**
 * Pairing code + company user email/password (owner-created account).
 * Binds device to that User so EMS can attribute activity without Google.
 */
router.post("/agent/register-password", async (req: Request, res: Response) => {
  try {
    const email =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const code = typeof req.body?.code === "string" ? req.body.code.trim().toUpperCase() : "";
    const externalDeviceId =
      typeof req.body?.deviceId === "string" ? req.body.deviceId.trim() : "";
    const machineName =
      typeof req.body?.machineName === "string" ? req.body.machineName.trim() : null;
    const platform = typeof req.body?.platform === "string" ? req.body.platform.trim() : null;
    const appVersion =
      typeof req.body?.appVersion === "string" ? req.body.appVersion.trim() : null;
    const label = typeof req.body?.label === "string" ? req.body.label.trim() : null;

    if (!email || !password || !code || !externalDeviceId) {
      return res.status(400).json({ message: "email, password, code, and deviceId are required" });
    }

    const pairing = await prisma.pairingCode.findFirst({
      where: { code, usedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, companyId: true },
    });
    if (!pairing) {
      return res.status(400).json({ message: "Pairing code is invalid or expired" });
    }

    const companyUser = await prisma.user.findFirst({
      where: { companyId: pairing.companyId, email },
      select: { id: true, passwordHash: true },
    });
    if (!companyUser) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (!companyUser.passwordHash) {
      return res.status(403).json({
        message:
          "This account has no password (e.g. Google-only). Ask your admin to set a password, or use Google registration.",
      });
    }

    const valid = await bcrypt.compare(password, companyUser.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const plainToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(plainToken);
    const now = new Date();

    const linkedDevice = await prisma.$transaction(async (tx) => {
      const marked = await tx.pairingCode.updateMany({
        where: { id: pairing.id, usedAt: null },
        data: { usedAt: now },
      });
      if (marked.count === 0) {
        throw new Error("PAIRING_ALREADY_USED");
      }

      const existing = await tx.trackedDevice.findFirst({
        where: { companyId: pairing.companyId, externalDeviceId },
        select: { id: true },
      });

      const device = existing
        ? await tx.trackedDevice.update({
            where: { id: existing.id },
            data: {
              userId: companyUser.id,
              machineName,
              platform,
              appVersion,
              label,
              authTokenHash: tokenHash,
              lastSeenAt: now,
            },
            select: { id: true, companyId: true, machineName: true, platform: true, userId: true },
          })
        : await tx.trackedDevice.create({
            data: {
              companyId: pairing.companyId,
              userId: companyUser.id,
              externalDeviceId,
              machineName,
              platform,
              appVersion,
              label,
              authTokenHash: tokenHash,
              lastSeenAt: now,
            },
            select: { id: true, companyId: true, machineName: true, platform: true, userId: true },
          });

      await tx.pairingCode.update({
        where: { id: pairing.id },
        data: { usedByDeviceId: device.id },
      });
      return device;
    });

    return res.status(201).json({
      token: plainToken,
      device: linkedDevice,
    });
  } catch (err: any) {
    if (err?.message === "PAIRING_ALREADY_USED") {
      return res.status(409).json({ message: "Pairing code has already been used" });
    }
    console.error(err);
    return res.status(500).json({ message: "Registration failed" });
  }
});

router.post("/agent/heartbeat", requireAgentAuth, async (req: AgentRequest, res: Response) => {
  try {
    const agent = req.agent;
    if (!agent) return res.status(401).json({ message: "Unauthorized" });

    const machineName =
      typeof req.body?.machineName === "string" ? req.body.machineName.trim() : undefined;
    const platform = typeof req.body?.platform === "string" ? req.body.platform.trim() : undefined;
    const appVersion =
      typeof req.body?.appVersion === "string" ? req.body.appVersion.trim() : undefined;

    await prisma.trackedDevice.update({
      where: { id: agent.deviceId },
      data: {
        lastSeenAt: new Date(),
        machineName,
        platform,
        appVersion,
      },
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Failed to save heartbeat" });
  }
});

const agentScreenshotsDir = path.join(__dirname, "..", "uploads", "agent-screenshots");
if (!fs.existsSync(agentScreenshotsDir)) {
  fs.mkdirSync(agentScreenshotsDir, { recursive: true });
}

const screenshotUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, agentScreenshotsDir),
    filename: (_req, _file, cb) => {
      cb(null, `${crypto.randomBytes(16).toString("hex")}.jpg`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
});

/** Server-driven agent policy + upcoming shifts for the logged-in employee (if device has userId). */
router.get("/agent/config", requireAgentAuth, async (req: AgentRequest, res: Response) => {
  try {
    const agent = req.agent;
    if (!agent) return res.status(401).json({ message: "Unauthorized" });

    const userId = agent.userId;
    const from = new Date();
    from.setDate(from.getDate() - 1);
    const to = new Date();
    to.setDate(to.getDate() + 14);

    let shifts: {
      id: string;
      startsAt: string;
      endsAt: string;
      status: string;
      notes: string | null;
    }[] = [];

    if (userId) {
      const rows = await prisma.emsShiftAssignment.findMany({
        where: {
          companyId: agent.companyId,
          userId,
          startsAt: { gte: from, lte: to },
          status: { not: "CANCELLED" },
        },
        orderBy: { startsAt: "asc" },
        select: { id: true, startsAt: true, endsAt: true, status: true, notes: true },
      });
      shifts = rows.map((s) => ({
        id: s.id,
        startsAt: s.startsAt.toISOString(),
        endsAt: s.endsAt.toISOString(),
        status: s.status,
        notes: s.notes,
      }));
    }

    const screenshotIntervalMinutes = Number(process.env.AGENT_SCREENSHOT_INTERVAL_MINUTES || 10);
    const focusPollSeconds = Number(process.env.AGENT_FOCUS_POLL_SECONDS || 1);

    return res.json({
      screenshotIntervalMinutes: Number.isFinite(screenshotIntervalMinutes)
        ? Math.max(1, Math.min(120, screenshotIntervalMinutes))
        : 10,
      focusPollSeconds: Number.isFinite(focusPollSeconds)
        ? Math.max(0.25, Math.min(5, focusPollSeconds))
        : 1,
      ecoModeSuggested: false,
      shifts,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Failed to load agent config" });
  }
});

router.post(
  "/agent/screenshot",
  requireAgentAuth,
  screenshotUpload.single("file"),
  async (req: AgentRequest, res: Response) => {
    try {
      const agent = req.agent;
      if (!agent) return res.status(401).json({ message: "Unauthorized" });

      const file = req.file;
      if (!file) {
        return res.status(400).json({ message: "file field (multipart) is required" });
      }

      const capturedAtRaw = req.body?.capturedAt;
      const capturedAt =
        typeof capturedAtRaw === "string" && capturedAtRaw.trim()
          ? new Date(capturedAtRaw.trim())
          : new Date();
      if (Number.isNaN(capturedAt.getTime())) {
        return res.status(400).json({ message: "invalid capturedAt" });
      }

      const widthRaw = req.body?.width;
      const heightRaw = req.body?.height;
      const width = Number(widthRaw);
      const height = Number(heightRaw);

      const relativePath = `agent-screenshots/${file.filename}`;

      const row = await prisma.agentScreenshot.create({
        data: {
          companyId: agent.companyId,
          deviceId: agent.deviceId,
          capturedAt,
          filePath: relativePath,
          width: Number.isFinite(width) ? Math.floor(width) : null,
          height: Number.isFinite(height) ? Math.floor(height) : null,
        },
        select: { id: true },
      });

      await prisma.trackedDevice.update({
        where: { id: agent.deviceId },
        data: { lastSeenAt: new Date() },
      });

      return res.status(201).json({ ok: true, id: row.id });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: "Screenshot upload failed" });
    }
  }
);

router.post("/agent/activity", requireAgentAuth, async (req: AgentRequest, res: Response) => {
  try {
    const agent = req.agent;
    if (!agent) return res.status(401).json({ message: "Unauthorized" });

    const type = typeof req.body?.type === "string" ? req.body.type.trim() : "";
    const startedAtRaw = req.body?.startedAt;
    const endedAtRaw = req.body?.endedAt;
    const payload = req.body?.payload;

    if (!type) {
      return res.status(400).json({ message: "type is required" });
    }

    // Hard-stop holiday check-ins: any manual/automatic shift_state in_shift=true is blocked.
    if (type === "shift_state" && payload && typeof payload === "object" && !Array.isArray(payload)) {
      const inShiftRaw = (payload as Record<string, unknown>).in_shift;
      if (inShiftRaw === true) {
        const todayYmd = localServerYmd();
        const holiday = await prisma.emsCalendarReminder.findFirst({
          where: {
            companyId: agent.companyId,
            dateYmd: todayYmd,
            title: { startsWith: HOLIDAY_REMINDER_PREFIX },
          },
          select: { id: true },
        });
        if (holiday) {
          return res.status(403).json({ message: "Today is holiday. Check-in is disabled." });
        }
      }
    }

    const startedAt =
      typeof startedAtRaw === "string" && startedAtRaw.trim() ? new Date(startedAtRaw) : null;
    const endedAt =
      typeof endedAtRaw === "string" && endedAtRaw.trim() ? new Date(endedAtRaw) : null;

    await prisma.employeeActivity.create({
      data: {
        companyId: agent.companyId,
        deviceId: agent.deviceId,
        type,
        startedAt: startedAt && !Number.isNaN(startedAt.getTime()) ? startedAt : null,
        endedAt: endedAt && !Number.isNaN(endedAt.getTime()) ? endedAt : null,
        payload: payload && typeof payload === "object" ? payload : undefined,
      },
    });

    await prisma.trackedDevice.update({
      where: { id: agent.deviceId },
      data: { lastSeenAt: new Date() },
    });

    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Failed to save activity" });
  }
});

router.get("/agent/devices", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ message: "Unauthorized" });

    const devices = await prisma.trackedDevice.findMany({
      where: { companyId: authUser.companyId },
      orderBy: [{ lastSeenAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        employeeActivities: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { type: true, createdAt: true },
        },
      },
    });

    return res.json(
      devices.map((d: (typeof devices)[number]) => ({
        id: d.id,
        userId: d.userId,
        label: d.label,
        machineName: d.machineName,
        platform: d.platform,
        appVersion: d.appVersion,
        externalDeviceId: d.externalDeviceId,
        lastSeenAt: d.lastSeenAt,
        createdAt: d.createdAt,
        lastActivity: d.employeeActivities[0] ?? null,
      }))
    );
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Failed to fetch devices" });
  }
});

export default router;
