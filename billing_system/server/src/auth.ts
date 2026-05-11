import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "./prisma";
import { getUserDisplayId } from "./user-display-id";
import { verifyGoogleIdToken } from "./google-auth";

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

export interface AuthRequest extends Request {
  user?: { id: string; companyId: string; role: string; email: string };
}

function createToken(user: { id: string; companyId: string; role: string; email: string }) {
  return jwt.sign(
    { sub: user.id, companyId: user.companyId, role: user.role, email: user.email },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

/** Copy ?token= to Authorization header so simple GET (e.g. PDF download) avoids CORS preflight */
export function authQueryToken(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const queryToken = req.query?.token;
  if (!authHeader?.startsWith("Bearer ") && typeof queryToken === "string" && queryToken) {
    req.headers.authorization = `Bearer ${queryToken}`;
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Missing token" });
  }

  const token = authHeader.substring("Bearer ".length);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    req.user = {
      id: decoded.sub,
      companyId: decoded.companyId,
      role: decoded.role,
      email: decoded.email,
    };
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

// POST /api/auth/signup
router.post("/signup", async (req: Request, res: Response) => {
  try {
    const {
      name,
      email,
      password,
      companyName,
      currency = "USD",
      timezone = "UTC",
    } = req.body;

    if (!email || !password || !companyName) {
      return res
        .status(400)
        .json({ message: "email, password, companyName are required" });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: "Email already in use" });
    }

    const planId = "FREE";
    const plan = await prisma.plan.upsert({
      where: { id: planId },
      update: {},
      create: {
        id: planId,
        name: "Free",
        monthlyPriceCents: 0,
        maxInvoicesPerMonth: 50,
      },
    });

    const company = await prisma.company.create({
      data: {
        name: companyName,
        currency,
        timezone,
        planId: plan.id,
      },
    });

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: "OWNER",
        companyId: company.id,
      },
    });

    const token = createToken({
      id: user.id,
      companyId: company.id,
      role: user.role,
      email: user.email,
    });

    res.status(201).json({
      token,
      user: {
        id: user.id,
        displayId: getUserDisplayId(user.id),
        email: user.email,
        name: user.name ?? undefined,
        role: user.role,
      },
      company,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Signup failed" });
  }
});

// POST /api/auth/login
router.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "email and password are required" });
    }

    const user = await prisma.user.findUnique({ include: { company: true }, where: { email } });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    if (!user.passwordHash) {
      return res.status(401).json({ message: "This account uses Google sign-in" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = createToken({
      id: user.id,
      companyId: user.companyId,
      role: user.role,
      email: user.email,
    });

    res.json({
      token,
      user: {
        id: user.id,
        displayId: getUserDisplayId(user.id),
        email: user.email,
        name: user.name ?? undefined,
        role: user.role,
      },
      company: user.company,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Login failed" });
  }
});

// POST /api/auth/google/signup — new company + owner via Google
router.post("/google/signup", async (req: Request, res: Response) => {
  try {
    const idToken = typeof req.body?.idToken === "string" ? req.body.idToken.trim() : "";
    const companyName =
      typeof req.body?.companyName === "string" ? req.body.companyName.trim() : "";
    const currency = typeof req.body?.currency === "string" ? req.body.currency.trim() || "USD" : "USD";
    const timezone =
      typeof req.body?.timezone === "string" ? req.body.timezone.trim() || "UTC" : "UTC";

    if (!idToken || !companyName) {
      return res.status(400).json({ message: "idToken and companyName are required" });
    }

    let g;
    try {
      g = await verifyGoogleIdToken(idToken);
    } catch (e: any) {
      return res.status(401).json({ message: e?.message || "Invalid Google token" });
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: g.email }, { googleSub: g.sub }] },
    });
    if (existing) {
      return res.status(409).json({ message: "Account already exists; sign in with Google instead" });
    }

    const planId = "FREE";
    const plan = await prisma.plan.upsert({
      where: { id: planId },
      update: {},
      create: {
        id: planId,
        name: "Free",
        monthlyPriceCents: 0,
        maxInvoicesPerMonth: 50,
      },
    });

    const company = await prisma.company.create({
      data: {
        name: companyName,
        currency,
        timezone,
        planId: plan.id,
      },
    });

    const user = await prisma.user.create({
      data: {
        email: g.email,
        googleSub: g.sub,
        name: g.name ?? null,
        passwordHash: null,
        role: "OWNER",
        companyId: company.id,
      },
    });

    const token = createToken({
      id: user.id,
      companyId: company.id,
      role: user.role,
      email: user.email,
    });

    const fullCompany = await prisma.company.findUnique({ where: { id: company.id } });
    res.status(201).json({
      token,
      user: {
        id: user.id,
        displayId: getUserDisplayId(user.id),
        email: user.email,
        name: user.name ?? undefined,
        role: user.role,
      },
      company: fullCompany,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Google signup failed" });
  }
});

// POST /api/auth/google/login
router.post("/google/login", async (req: Request, res: Response) => {
  try {
    const idToken = typeof req.body?.idToken === "string" ? req.body.idToken.trim() : "";
    if (!idToken) {
      return res.status(400).json({ message: "idToken is required" });
    }

    let g;
    try {
      g = await verifyGoogleIdToken(idToken);
    } catch (e: any) {
      return res.status(401).json({ message: e?.message || "Invalid Google token" });
    }

    let user = await prisma.user.findFirst({
      where: { OR: [{ googleSub: g.sub }, { email: g.email }] },
      include: { company: true },
    });

    if (!user) {
      return res.status(401).json({ message: "No account for this Google user" });
    }

    if (user.companyId == null || !user.company) {
      return res.status(500).json({ message: "User has no company" });
    }

    if (user.googleSub && user.googleSub !== g.sub) {
      return res.status(401).json({ message: "Google account does not match this user" });
    }

    if (!user.googleSub) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleSub: g.sub,
          name: user.name ?? g.name ?? null,
        },
        include: { company: true },
      });
    }

    const token = createToken({
      id: user.id,
      companyId: user.companyId,
      role: user.role,
      email: user.email,
    });

    const company = user.company;
    if (!company) {
      return res.status(500).json({ message: "User has no company" });
    }

    res.json({
      token,
      user: {
        id: user.id,
        displayId: getUserDisplayId(user.id),
        email: user.email,
        name: user.name ?? undefined,
        role: user.role,
      },
      company,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Google login failed" });
  }
});

export default router;