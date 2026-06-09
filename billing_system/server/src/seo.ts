import { Router, Request, Response } from "express";
import prisma from "./prisma";
import { requireAuth } from "./auth";

/**
 * Marketing › SEO.
 *
 * Today this serves the keyword watchlist (fully working) and an SEO summary that
 * reports "not connected" until Google Search Console is wired in. The summary
 * shape is stable so the dashboard + future Search Console sync can fill it without
 * changing the front end.
 */
const router = Router();

type SeoSummary = {
  connected: boolean;
  provider: "google-search-console";
  range: { from: string | null; to: string | null };
  metrics: {
    clicks: number | null;
    impressions: number | null;
    ctr: number | null; // 0..1
    avgPosition: number | null;
  };
  topQueries: Array<{ query: string; clicks: number; impressions: number; position: number }>;
  topPages: Array<{ page: string; clicks: number; impressions: number }>;
  note: string;
};

/** GET /seo/summary — channel KPIs (placeholder until Search Console is connected). */
router.get("/seo/summary", requireAuth, async (_req: Request, res: Response) => {
  const summary: SeoSummary = {
    connected: false,
    provider: "google-search-console",
    range: { from: null, to: null },
    metrics: { clicks: null, impressions: null, ctr: null, avgPosition: null },
    topQueries: [],
    topPages: [],
    note: "Connect Google Search Console to see live rankings, clicks, and impressions.",
  };
  res.json(summary);
});

/** GET /seo/keywords — the company's tracked keyword watchlist. */
router.get("/seo/keywords", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const items = await prisma.seoKeyword.findMany({
      where: { companyId: user.companyId },
      orderBy: [{ keyword: "asc" }],
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list SEO keywords" });
  }
});

/** POST /seo/keywords — add a keyword to track. Body: { keyword, market? } */
router.post("/seo/keywords", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const body = req.body || {};
    const keyword = typeof body.keyword === "string" ? body.keyword.trim() : "";
    if (!keyword) return res.status(400).json({ message: "keyword is required" });
    const market = typeof body.market === "string" ? body.market.trim() || null : null;

    const existing = await prisma.seoKeyword.findFirst({
      where: { companyId: user.companyId, keyword },
      select: { id: true },
    });
    if (existing) {
      return res.status(409).json({ message: "You're already tracking this keyword", code: "SEO_KEYWORD_DUPLICATE" });
    }

    const created = await prisma.seoKeyword.create({
      data: { companyId: user.companyId, keyword, market },
    });
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add SEO keyword" });
  }
});

/** DELETE /seo/keywords/:id — stop tracking a keyword. */
router.delete("/seo/keywords/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const id = req.params.id;
    if (!id) return res.status(400).json({ message: "id is required" });
    const existing = await prisma.seoKeyword.findFirst({
      where: { id, companyId: user.companyId },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ message: "Keyword not found" });
    await prisma.seoKeyword.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete SEO keyword" });
  }
});

export default router;
