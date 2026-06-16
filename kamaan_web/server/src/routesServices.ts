import type { Express, Request, Response } from 'express';
import express from 'express';
import { pool } from './db.js';
import { applyJsonCors, handleOptions } from './cors.js';
import { requireAdminSession } from './auth.js';

type OfferingRow = {
  id: number;
  category: string;
  slug: string;
  title: string;
  summary: string;
  intro: string;
  body_json: unknown;
  deliverables_json: unknown;
  page_json: unknown;
  sort_order: number;
  is_published: number;
};

function rowToOffering(row: OfferingRow, admin = false): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: row.id,
    category: row.category,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    intro: row.intro,
    body: Array.isArray(row.body_json) ? row.body_json : [],
    deliverables: Array.isArray(row.deliverables_json) ? row.deliverables_json : [],
    sort_order: row.sort_order,
  };
  if (row.page_json && typeof row.page_json === 'object') out.page = row.page_json;
  if (admin) out.is_published = row.is_published;
  return out;
}

export function installServicesRoutes(app: Express): void {
  app.all('/api/services-landing.php', express.json({ limit: '2mb' }), servicesLandingHandler);
  app.all('/api/service-offerings.php', express.json({ limit: '2mb' }), serviceOfferingsHandler);
}

async function servicesLandingHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, PUT, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, PUT, OPTIONS')) return;

  if (req.method === 'GET') {
    try {
      const { rows } = await pool.query<{ html_content: string }>(
        `SELECT html_content FROM services_landing WHERE id = 1 LIMIT 1`
      );
      res.json({ html_content: rows[0]?.html_content ?? '' });
    } catch {
      res.json({ html_content: '' });
    }
    return;
  }

  if (req.method === 'PUT') {
    if (!requireAdminSession(req, res)) return;
    const html = String((req.body as { html_content?: string }).html_content ?? '');
    try {
      await pool.query(
        `INSERT INTO services_landing (id, html_content, updated_at)
         VALUES (1, $1, NOW())
         ON CONFLICT (id) DO UPDATE SET html_content = EXCLUDED.html_content, updated_at = NOW()`,
        [html]
      );
      res.json({ ok: true, html_content: html });
    } catch (e) {
      res.status(500).json({ error: 'Could not save services landing.', detail: String(e) });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}

async function serviceOfferingsHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, PUT, DELETE, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, PUT, DELETE, OPTIONS')) return;

  if (req.method === 'GET') {
    const admin = String(req.query.admin ?? '') === '1';
    const category = String(req.query.category ?? '').trim();
    const slug = String(req.query.slug ?? '').trim();
    try {
      if (category && slug) {
        const q = admin
          ? `SELECT * FROM service_offerings WHERE category = $1 AND slug = $2 LIMIT 1`
          : `SELECT * FROM service_offerings WHERE category = $1 AND slug = $2 AND is_published = 1 LIMIT 1`;
        const { rows } = await pool.query<OfferingRow>(q, [category, slug]);
        if (!rows[0]) {
          res.status(404).json({ error: 'Offering not found.' });
          return;
        }
        res.json(rowToOffering(rows[0], admin));
        return;
      }
      const q = admin
        ? `SELECT * FROM service_offerings ORDER BY category ASC, sort_order ASC, id ASC`
        : `SELECT * FROM service_offerings WHERE is_published = 1 ORDER BY category ASC, sort_order ASC, id ASC`;
      const { rows } = await pool.query<OfferingRow>(q);
      res.json(rows.map((r) => rowToOffering(r, admin)));
    } catch {
      res.status(500).json({ error: 'Query failed.' });
    }
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSession(req, res)) return;
    const data = req.body as Record<string, unknown>;
    const action = String(data.action ?? '').trim();
    if (action === 'seed-defaults') {
      const items = data.items;
      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'items array required for seed-defaults.' });
        return;
      }
      try {
        for (let i = 0; i < items.length; i++) {
          const item = items[i] as Record<string, unknown>;
          const category = String(item.category ?? '').trim();
          const slug = String(item.slug ?? '').trim();
          if (!category || !slug) continue;
          await pool.query(
            `INSERT INTO service_offerings (
               category, slug, title, summary, intro, body_json, deliverables_json, page_json, sort_order, is_published
             ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9, 1)
             ON CONFLICT (category, slug) DO NOTHING`,
            [
              category,
              slug,
              String(item.title ?? ''),
              String(item.summary ?? ''),
              String(item.intro ?? ''),
              JSON.stringify(Array.isArray(item.body) ? item.body : []),
              JSON.stringify(Array.isArray(item.deliverables) ? item.deliverables : []),
              item.page ? JSON.stringify(item.page) : null,
              Number(item.sort_order ?? i),
            ]
          );
        }
        res.json({ ok: true, seeded: items.length });
      } catch (e) {
        res.status(500).json({ error: 'Seed failed.', detail: String(e) });
      }
      return;
    }

    const category = String(data.category ?? '').trim();
    const slug = String(data.slug ?? '').trim();
    if (!category || !slug) {
      res.status(400).json({ error: 'category and slug are required.' });
      return;
    }
    try {
      const ins = await pool.query<OfferingRow>(
        `INSERT INTO service_offerings (
           category, slug, title, summary, intro, body_json, deliverables_json, page_json, sort_order, is_published
         ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9, $10)
         RETURNING *`,
        [
          category,
          slug,
          String(data.title ?? ''),
          String(data.summary ?? ''),
          String(data.intro ?? ''),
          JSON.stringify(Array.isArray(data.body) ? data.body : []),
          JSON.stringify(Array.isArray(data.deliverables) ? data.deliverables : []),
          data.page ? JSON.stringify(data.page) : null,
          Number(data.sort_order ?? 0),
          Number(data.is_published) === 0 ? 0 : 1,
        ]
      );
      res.status(201).json(rowToOffering(ins.rows[0], true));
    } catch (e) {
      res.status(500).json({ error: 'Could not create offering.', detail: String(e) });
    }
    return;
  }

  if (req.method === 'PUT') {
    if (!requireAdminSession(req, res)) return;
    const data = req.body as Record<string, unknown>;
    const id = Number(data.id);
    if (!id) {
      res.status(400).json({ error: 'id is required.' });
      return;
    }
    try {
      const up = await pool.query<OfferingRow>(
        `UPDATE service_offerings SET
           category = $1, slug = $2, title = $3, summary = $4, intro = $5,
           body_json = $6::jsonb, deliverables_json = $7::jsonb, page_json = $8::jsonb,
           sort_order = $9, is_published = $10, updated_at = NOW()
         WHERE id = $11
         RETURNING *`,
        [
          String(data.category ?? '').trim(),
          String(data.slug ?? '').trim(),
          String(data.title ?? ''),
          String(data.summary ?? ''),
          String(data.intro ?? ''),
          JSON.stringify(Array.isArray(data.body) ? data.body : []),
          JSON.stringify(Array.isArray(data.deliverables) ? data.deliverables : []),
          data.page ? JSON.stringify(data.page) : null,
          Number(data.sort_order ?? 0),
          Number(data.is_published) === 0 ? 0 : 1,
          id,
        ]
      );
      if (!up.rows[0]) {
        res.status(404).json({ error: 'Offering not found.' });
        return;
      }
      res.json(rowToOffering(up.rows[0], true));
    } catch (e) {
      res.status(500).json({ error: 'Could not update offering.', detail: String(e) });
    }
    return;
  }

  if (req.method === 'DELETE') {
    if (!requireAdminSession(req, res)) return;
    const id = Number(req.query.id);
    if (!id) {
      res.status(400).json({ error: 'id query param required.' });
      return;
    }
    try {
      const del = await pool.query(`DELETE FROM service_offerings WHERE id = $1`, [id]);
      if (del.rowCount === 0) {
        res.status(404).json({ error: 'Offering not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: 'Could not delete offering.', detail: String(e) });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}
