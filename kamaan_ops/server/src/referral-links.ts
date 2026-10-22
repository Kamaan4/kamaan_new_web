import { Router, Request, Response } from "express";
import crypto from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "./prisma";
import { guardArea } from "./permission-middleware";

/**
 * Marketing › Referral links.
 *
 * We place short tracking links on other websites (e.g. a partner's footer):
 *   https://kamaansolutions.com/ref/<code>
 * The gateway forwards /ref/* here. Each visit is logged (country from
 * Cloudflare, the site it came from, device), then the visitor is sent on to
 * the link's destination on our own site with UTM tags so GA4 sees it too.
 *
 * Two routers:
 *  - publicRouter: GET /ref/:code — no login, mounted at the app root.
 *  - default router: /api/referral-links — the Marketing tab (login required).
 */

const router = Router();
export const referralPublicRouter = Router();

router.use("/referral-links", ...guardArea(["marketing.view"], ["marketing.manage"]));

/** Daily charts are bucketed in the owner's local time. */
const REPORT_TZ = "Asia/Karachi";
const CODE_RE = /^[a-z0-9][a-z0-9-]{1,59}$/;
const BOT_RE =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|slack|discord|embedly|headless|lighthouse|curl|wget|python-requests|axios|node-fetch|go-http|okhttp|java\//i;

function str(v: unknown, max = 500): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function cleanCode(v: unknown): string {
  return str(v, 60)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Destination must be a path on our own site ("/", "/services/...").
 * A full kamaansolutions.com URL is accepted and reduced to its path.
 * Anything pointing elsewhere is refused, so the link can't be abused as an open redirect.
 */
function cleanDestination(v: unknown): string | null {
  let s = str(v, 500);
  if (!s) return "/";
  const full = s.match(/^https?:\/\/(www\.)?kamaansolutions\.com(\/.*)?$/i);
  if (full) s = full[2] || "/";
  else if (/^[a-z][a-z0-9+.-]*:/i.test(s) || /^(www\.)?[a-z0-9-]+\.[a-z]{2,}(\/|$)/i.test(s)) return null;
  if (!s.startsWith("/")) s = `/${s}`;
  if (s.startsWith("//") || s.includes("\\") || /[\s<>"]/.test(s)) return null;
  return s;
}

function cleanPlacedOn(v: unknown): string {
  return str(v, 200)
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");
}

function hostOf(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

function deviceOf(ua: string): string {
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobi|android|iphone/i.test(ua)) return "mobile";
  return ua ? "desktop" : "";
}

function visitorIp(req: Request): string {
  const cf = req.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const fwd = req.get("x-forwarded-for");
  if (fwd) return (fwd.split(",")[0] ?? "").trim();
  return req.socket.remoteAddress || "";
}

/** Where to send the visitor: destination + UTM tags (unless the destination already has its own). */
function redirectTarget(link: { code: string; placedOn: string; destination: string }): string {
  const dest = link.destination || "/";
  if (/[?&]utm_source=/.test(dest)) return dest;
  const [pathAndQuery = "/", hash = ""] = dest.split("#");
  const params = new URLSearchParams({
    utm_source: link.placedOn || link.code,
    utm_medium: "referral",
    utm_campaign: link.code,
  });
  const sep = pathAndQuery.includes("?") ? "&" : "?";
  return `${pathAndQuery}${sep}${params.toString()}${hash ? `#${hash}` : ""}`;
}

// ---------------------------------------------------------------------------
// Public redirect
// ---------------------------------------------------------------------------

referralPublicRouter.get("/ref/:code", async (req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  const code = cleanCode(req.params.code);
  try {
    const link = code
      ? await prisma.referralLink.findUnique({
          where: { code },
          select: { id: true, code: true, placedOn: true, destination: true, isActive: true },
        })
      : null;
    if (!link || !link.isActive) {
      res.redirect(302, "/");
      return;
    }

    if (req.method === "GET") {
      const ua = str(req.get("user-agent"), 400);
      const country = str(req.get("cf-ipcountry"), 2).toUpperCase();
      const city = str(req.get("cf-ipcity"), 100);
      const visitorHash = crypto
        .createHash("sha256")
        .update(`${process.env.JWT_SECRET || ""}|${visitorIp(req)}|${ua}`)
        .digest("hex")
        .slice(0, 32);
      // Logging must never block or break the visitor's redirect.
      prisma.referralClick
        .create({
          data: {
            linkId: link.id,
            country: country === "XX" || country === "T1" ? "" : country,
            city,
            referrerHost: hostOf(req.get("referer")),
            device: deviceOf(ua),
            userAgent: ua,
            visitorHash,
            isBot: !ua || BOT_RE.test(ua),
          },
        })
        .catch((e) => console.error("[referral] could not log click", e));
    }

    res.redirect(302, redirectTarget(link));
  } catch (e) {
    console.error("[referral] redirect failed", e);
    res.redirect(302, "/");
  }
});

// ---------------------------------------------------------------------------
// Marketing tab API
// ---------------------------------------------------------------------------

/** ?days=7|30|90|365, 0 = all time. Returns the start date (or null for all time). */
function rangeStart(v: unknown): Date | null {
  const n = parseInt(String(v ?? "30"), 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Date(Date.now() - Math.min(n, 3650) * 24 * 60 * 60 * 1000);
}

const num = (v: unknown) => Number(v ?? 0);

/** GET /referral-links?days=30 — every link with its click totals. */
router.get("/referral-links", async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const since = rangeStart(req.query.days);
    const links = await prisma.referralLink.findMany({
      where: { companyId: user.companyId },
      orderBy: { createdAt: "desc" },
    });
    const ids = links.map((l) => l.id);
    if (ids.length === 0) {
      res.json([]);
      return;
    }
    const sinceSql = since ? Prisma.sql`AND "createdAt" >= ${since}` : Prisma.empty;
    const totals = await prisma.$queryRaw<Array<{ linkId: string; all: bigint; clicks: bigint; unique: bigint; last: Date | null }>>`
      SELECT "linkId",
             COUNT(*) AS "all",
             COUNT(*) FILTER (WHERE "createdAt" >= ${since ?? new Date(0)}) AS clicks,
             COUNT(DISTINCT "visitorHash") FILTER (WHERE "createdAt" >= ${since ?? new Date(0)}) AS "unique",
             MAX("createdAt") AS last
      FROM "ReferralClick"
      WHERE "linkId" IN (${Prisma.join(ids)}) AND "isBot" = false
      GROUP BY "linkId"`;
    const countries = await prisma.$queryRaw<Array<{ linkId: string; country: string; clicks: bigint }>>`
      SELECT "linkId", country, COUNT(*) AS clicks
      FROM "ReferralClick"
      WHERE "linkId" IN (${Prisma.join(ids)}) AND "isBot" = false ${sinceSql}
      GROUP BY "linkId", country
      ORDER BY clicks DESC`;

    const byId = new Map(totals.map((t) => [t.linkId, t]));
    res.json(
      links.map((l) => {
        const t = byId.get(l.id);
        return {
          ...l,
          totalClicks: num(t?.all),
          clicks: num(t?.clicks),
          uniqueVisitors: num(t?.unique),
          lastClickAt: t?.last ?? null,
          topCountries: countries
            .filter((c) => c.linkId === l.id)
            .slice(0, 3)
            .map((c) => ({ country: c.country, clicks: num(c.clicks) })),
        };
      })
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load referral links" });
  }
});

/** GET /referral-links/:id/stats?days=30&country=PK — breakdown for one link. */
router.get("/referral-links/:id/stats", async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const link = await prisma.referralLink.findFirst({
      where: { id: String(req.params.id), companyId: user.companyId },
    });
    if (!link) {
      res.status(404).json({ message: "Link not found" });
      return;
    }
    const since = rangeStart(req.query.days);
    const country = str(req.query.country, 2).toUpperCase();

    const where = Prisma.sql`"linkId" = ${link.id} AND "isBot" = false
      ${since ? Prisma.sql`AND "createdAt" >= ${since}` : Prisma.empty}`;
    // The country filter narrows everything except the country table itself.
    const whereC = Prisma.sql`${where} ${country ? Prisma.sql`AND country = ${country}` : Prisma.empty}`;

    const [totals, byCountry, byDay, byReferrer, byDevice, recent, bots] = await Promise.all([
      prisma.$queryRaw<Array<{ clicks: bigint; unique: bigint }>>`
        SELECT COUNT(*) AS clicks, COUNT(DISTINCT "visitorHash") AS "unique" FROM "ReferralClick" WHERE ${whereC}`,
      prisma.$queryRaw<Array<{ country: string; clicks: bigint; unique: bigint }>>`
        SELECT country, COUNT(*) AS clicks, COUNT(DISTINCT "visitorHash") AS "unique"
        FROM "ReferralClick" WHERE ${where} GROUP BY country ORDER BY clicks DESC LIMIT 50`,
      prisma.$queryRaw<Array<{ day: string; clicks: bigint }>>`
        SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${REPORT_TZ}, 'YYYY-MM-DD') AS day, COUNT(*) AS clicks
        FROM "ReferralClick" WHERE ${whereC} GROUP BY day ORDER BY day`,
      prisma.$queryRaw<Array<{ host: string; clicks: bigint }>>`
        SELECT "referrerHost" AS host, COUNT(*) AS clicks
        FROM "ReferralClick" WHERE ${whereC} GROUP BY "referrerHost" ORDER BY clicks DESC LIMIT 20`,
      prisma.$queryRaw<Array<{ device: string; clicks: bigint }>>`
        SELECT device, COUNT(*) AS clicks FROM "ReferralClick" WHERE ${whereC} GROUP BY device ORDER BY clicks DESC`,
      prisma.referralClick.findMany({
        where: {
          linkId: link.id,
          isBot: false,
          ...(since ? { createdAt: { gte: since } } : {}),
          ...(country ? { country } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, createdAt: true, country: true, city: true, referrerHost: true, device: true },
      }),
      prisma.referralClick.count({
        where: { linkId: link.id, isBot: true, ...(since ? { createdAt: { gte: since } } : {}) },
      }),
    ]);

    res.json({
      link,
      country: country || null,
      clicks: num(totals[0]?.clicks),
      uniqueVisitors: num(totals[0]?.unique),
      botsIgnored: bots,
      byCountry: byCountry.map((r) => ({ country: r.country, clicks: num(r.clicks), unique: num(r.unique) })),
      byDay: byDay.map((r) => ({ day: r.day, clicks: num(r.clicks) })),
      byReferrer: byReferrer.map((r) => ({ host: r.host, clicks: num(r.clicks) })),
      byDevice: byDevice.map((r) => ({ device: r.device, clicks: num(r.clicks) })),
      recent,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load link stats" });
  }
});

function readLinkBody(body: any, partial: boolean) {
  const out: Record<string, unknown> = {};
  if (!partial || body.name !== undefined) {
    const name = str(body.name, 120);
    if (!name) return { error: "Give the link a name, e.g. \"Safe Beauty footer\"." };
    out.name = name;
  }
  if (!partial || body.code !== undefined) {
    const code = cleanCode(body.code || body.name);
    if (!CODE_RE.test(code)) return { error: "The link code needs 2–60 letters, numbers or dashes." };
    out.code = code;
  }
  if (!partial || body.destination !== undefined) {
    const destination = cleanDestination(body.destination);
    if (destination === null) return { error: "The destination must be a page on kamaansolutions.com, e.g. / or /services." };
    out.destination = destination;
  }
  if (!partial || body.placedOn !== undefined) out.placedOn = cleanPlacedOn(body.placedOn);
  if (!partial || body.notes !== undefined) out.notes = str(body.notes, 2000) || null;
  if (body.isActive !== undefined) out.isActive = Boolean(body.isActive);
  return { data: out };
}

function isDuplicateCode(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

/** POST /referral-links — body: { name, code?, placedOn?, destination?, notes? } */
router.post("/referral-links", async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const parsed = readLinkBody(req.body || {}, false);
    if ("error" in parsed) {
      res.status(400).json({ message: parsed.error });
      return;
    }
    const created = await prisma.referralLink.create({
      data: { ...(parsed.data as any), companyId: user.companyId },
    });
    res.status(201).json(created);
  } catch (err) {
    if (isDuplicateCode(err)) {
      res.status(409).json({ message: "That link code is already used. Pick another one." });
      return;
    }
    console.error(err);
    res.status(500).json({ message: "Failed to create referral link" });
  }
});

/** PATCH /referral-links/:id */
router.patch("/referral-links/:id", async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const existing = await prisma.referralLink.findFirst({
      where: { id: String(req.params.id), companyId: user.companyId },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ message: "Link not found" });
      return;
    }
    const parsed = readLinkBody(req.body || {}, true);
    if ("error" in parsed) {
      res.status(400).json({ message: parsed.error });
      return;
    }
    const updated = await prisma.referralLink.update({ where: { id: existing.id }, data: parsed.data as any });
    res.json(updated);
  } catch (err) {
    if (isDuplicateCode(err)) {
      res.status(409).json({ message: "That link code is already used. Pick another one." });
      return;
    }
    console.error(err);
    res.status(500).json({ message: "Failed to update referral link" });
  }
});

/** DELETE /referral-links/:id — removes the link and its click history. */
router.delete("/referral-links/:id", async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const existing = await prisma.referralLink.findFirst({
      where: { id: String(req.params.id), companyId: user.companyId },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ message: "Link not found" });
      return;
    }
    await prisma.referralLink.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete referral link" });
  }
});

export default router;
