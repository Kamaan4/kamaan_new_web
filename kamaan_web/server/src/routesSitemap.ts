import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Express, Request, Response } from 'express';
import { pool } from './db.js';

type CatalogService = { category: string; slug: string; title: string; summary: string };

function loadCatalogServices(): CatalogService[] {
  try {
    const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'service-routes.json');
    const rows = JSON.parse(readFileSync(file, 'utf8')) as CatalogService[];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/** Canonical public host — must match the frontend SITE_URL and robots.txt. */
const SITE_URL = (process.env.PUBLIC_SITE_URL || 'https://kamaansolutions.com').replace(/\/+$/, '');

/** Static marketing routes that always exist. */
const STATIC_PATHS = [
  '/',
  '/works',
  '/services',
  '/blog',
  '/contact',
  '/booking',
  '/team',
  '/team/aubi',
  '/white-label',
  '/resources/website-launch-checklist',
  '/privacy',
  // German site (hand-translated pages only).
  '/de',
  '/de/services',
  '/de/works',
  '/de/contact',
  '/de/booking',
  '/de/impressum',
  '/de/datenschutz',
];

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function urlEntry(path: string, lastmod?: string | null): string {
  const loc = xmlEscape(`${SITE_URL}${path}`);
  const lm = lastmod ? `\n    <lastmod>${xmlEscape(lastmod)}</lastmod>` : '';
  return `  <url>\n    <loc>${loc}</loc>${lm}\n  </url>`;
}

function toIsoDate(value: unknown): string | null {
  if (!value) return null;
  try {
    const d = value instanceof Date ? value : new Date(String(value));
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString().slice(0, 10);
  } catch {
    return null;
  }
}

export function installSitemapRoute(app: Express): void {
  app.get('/sitemap.xml', sitemapHandler);
}

async function sitemapHandler(_req: Request, res: Response): Promise<void> {
  const entries: string[] = STATIC_PATHS.map((p) => urlEntry(p));

  // Published case studies → /works/:slug
  try {
    const { rows } = await pool.query(
      `SELECT slug, updated_at FROM works_projects WHERE is_published = 1 ORDER BY sort_order ASC, id ASC`
    );
    for (const r of rows) {
      const slug = String(r.slug ?? '').trim();
      if (slug) entries.push(urlEntry(`/works/${encodeURIComponent(slug)}`, toIsoDate(r.updated_at)));
    }
  } catch {
    /* table may be missing in a fresh DB — skip */
  }

  // Published blog posts → /blog/:slug
  try {
    const { rows } = await pool.query(
      `SELECT slug, COALESCE(updated_at, published_at) AS lastmod FROM blog_posts WHERE is_published = 1 ORDER BY id DESC`
    );
    for (const r of rows) {
      const slug = String(r.slug ?? '').trim();
      if (slug) entries.push(urlEntry(`/blog/${encodeURIComponent(slug)}`, toIsoDate(r.lastmod)));
    }
  } catch {
    /* skip */
  }

  // All 25 catalog service pages, plus any extra published CMS rows.
  const seenServices = new Set<string>();
  const addService = (category: string, slug: string) => {
    const key = `${category}/${slug}`;
    if (!category || !slug || seenServices.has(key)) return;
    seenServices.add(key);
    entries.push(urlEntry(`/services/${encodeURIComponent(category)}/${encodeURIComponent(slug)}`));
  };
  for (const r of loadCatalogServices()) addService(r.category, r.slug);
  try {
    const { rows } = await pool.query(
      `SELECT category, slug FROM service_offerings WHERE is_published = 1 ORDER BY category ASC, sort_order ASC, id ASC`
    );
    for (const r of rows) addService(String(r.category ?? '').trim(), String(r.slug ?? '').trim());
  } catch {
    /* table may be missing — catalog URLs above still go out */
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(xml);
}
