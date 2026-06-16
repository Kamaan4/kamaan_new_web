import type { Express, Request, Response } from 'express';
import express from 'express';
import { pool } from './db.js';
import { applyJsonCors, handleOptions } from './cors.js';
import { requireAdminSession } from './auth.js';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings } from './defaults/siteSettings.js';

export function installSiteSettingsRoutes(app: Express): void {
  app.all('/api/site-settings.php', express.json({ limit: '256kb' }), siteSettingsHandler);
}

async function loadSettings(): Promise<ReturnType<typeof mergeSiteSettings>> {
  try {
    const { rows } = await pool.query<{ payload: unknown }>(
      `SELECT payload FROM site_settings WHERE id = 1 LIMIT 1`
    );
    return mergeSiteSettings(rows[0]?.payload);
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

async function siteSettingsHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, PUT, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, PUT, OPTIONS')) return;

  if (req.method === 'GET') {
    res.json(await loadSettings());
    return;
  }

  if (req.method === 'PUT') {
    if (!requireAdminSession(req, res)) return;
    const merged = mergeSiteSettings(req.body);
    try {
      await pool.query(
        `INSERT INTO site_settings (id, payload, updated_at)
         VALUES (1, $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        [JSON.stringify(merged)]
      );
      res.json(merged);
    } catch (e) {
      res.status(500).json({ error: 'Could not save site settings.', detail: String(e) });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}
