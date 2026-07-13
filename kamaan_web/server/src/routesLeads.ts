import type { Express, Request, Response } from 'express';
import express from 'express';
import { pool } from './db.js';
import { applyJsonCors, handleOptions } from './cors.js';
import { requireAdminSession } from './auth.js';
import { leadCaptureLimiter } from './rateLimit.js';
import { isEmailConfigured, sendSiteFormEmail, sendLeadAutoReply } from './sendSiteFormEmail.js';
import { clientIp, readMetaCookies, sendMetaEvent } from './metaCapi.js';
import { forwardLeadToCrm } from './crmIntake.js';

/**
 * Lead-magnet email capture (e.g. the Website Launch Checklist download).
 * Leads live in our own Postgres — no third-party email tool required.
 */

const LEAD_SOURCES = ['launch_checklist'] as const;
type LeadSource = (typeof LEAD_SOURCES)[number];

/** Idempotent — safe to run on every request that touches the table. */
let schemaReady = false;
async function ensureLeadsSchema(): Promise<void> {
  if (schemaReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS site_leads (
      id BIGSERIAL PRIMARY KEY,
      email VARCHAR(320) NOT NULL,
      name VARCHAR(160) NOT NULL DEFAULT '',
      source VARCHAR(40) NOT NULL,
      page_path VARCHAR(512) NOT NULL DEFAULT '',
      utm_source VARCHAR(120) NOT NULL DEFAULT '',
      utm_medium VARCHAR(120) NOT NULL DEFAULT '',
      utm_campaign VARCHAR(120) NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (email, source)
    )
  `);
  schemaReady = true;
}

function str(body: Record<string, unknown>, key: string, max = 512): string {
  return String(body[key] ?? '')
    .trim()
    .slice(0, max);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function installLeadRoutes(app: Express): void {
  const json = express.json({ limit: '16kb' });
  app.post('/api/leads.php', leadCaptureLimiter, json, leadsHandler);
  app.get('/api/leads.php', leadsHandler);
  app.options('/api/leads.php', leadsHandler);
}

async function leadsHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, OPTIONS')) return;

  if (req.method === 'POST') {
    await createLead(req, res);
    return;
  }

  if (req.method === 'GET') {
    if (!requireAdminSession(req, res)) return;
    try {
      await ensureLeadsSchema();
      const { rows } = await pool.query(
        `SELECT id, email, name, source, page_path, utm_source, utm_medium, utm_campaign, created_at
         FROM site_leads ORDER BY created_at DESC LIMIT 2000`
      );
      res.json({ leads: rows });
    } catch (e) {
      console.error('[leads:list]', e);
      res.status(500).json({ error: 'Could not load leads.' });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}

async function createLead(req: Request, res: Response): Promise<void> {
  const body = (req.body ?? {}) as Record<string, unknown>;

  // Honeypot — bots fill every field; humans never see this one.
  if (str(body, 'website')) {
    res.json({ ok: true });
    return;
  }

  const email = str(body, 'email', 320).toLowerCase();
  const name = str(body, 'name', 160);
  const source = str(body, 'source', 40) as LeadSource;

  if (!LEAD_SOURCES.includes(source)) {
    res.status(400).json({ error: 'Invalid lead source.' });
    return;
  }
  if (!email || !isValidEmail(email)) {
    res.status(400).json({ error: 'A valid email is required.' });
    return;
  }

  let leadId: number | undefined;
  try {
    await ensureLeadsSchema();
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO site_leads (email, name, source, page_path, utm_source, utm_medium, utm_campaign)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (email, source) DO UPDATE
         SET name = CASE WHEN EXCLUDED.name <> '' THEN EXCLUDED.name ELSE site_leads.name END
       RETURNING id`,
      [
        email,
        name,
        source,
        str(body, 'page_path'),
        str(body, 'utm_source', 120),
        str(body, 'utm_medium', 120),
        str(body, 'utm_campaign', 120),
      ]
    );
    leadId = rows[0]?.id;
  } catch (e) {
    console.error('[leads:create]', e);
    res.status(500).json({ error: 'Could not save your email. Please try again.' });
    return;
  }

  // Server-side mirror of the browser Pixel's Lead event — same event_id, so Meta dedupes them.
  const eventId = str(body, 'meta_event_id', 128);
  if (eventId) {
    const { fbc, fbp } = readMetaCookies(req);
    void sendMetaEvent({
      eventName: 'Lead',
      eventId,
      eventSourceUrl: str(body, 'page_path') ? `https://kamaansolutions.com${str(body, 'page_path')}` : 'https://kamaansolutions.com/',
      user: {
        email,
        firstName: name,
        externalId: leadId ? String(leadId) : undefined,
        fbc,
        fbp,
        clientIp: clientIp(req),
        userAgent: req.headers['user-agent']?.toString(),
      },
    });
  }

  // Forward into the CRM (Contact + Sales-board Deal) and auto-reply to the
  // lead. Both best-effort — the lead is already saved in site_leads above.
  void forwardLeadToCrm({
    source,
    email,
    name,
    pagePath: str(body, 'page_path'),
    utm: {
      source: str(body, 'utm_source', 120),
      medium: str(body, 'utm_medium', 120),
      campaign: str(body, 'utm_campaign', 120),
    },
  });
  void sendLeadAutoReply({ to: email, name }).catch((e) =>
    console.error('[leads:auto-reply]', e instanceof Error ? e.message : e),
  );

  // Heads-up email is best-effort — the lead is already saved.
  if (isEmailConfigured()) {
    try {
      await sendSiteFormEmail({
        subject: `[Checklist Lead] ${name || email}`,
        sourceLabel: 'Website Launch Checklist download',
        gmailLabel: 'Contact Forms/Checklist Lead',
        fields: { Name: name, Email: email },
        replyTo: email,
      });
    } catch (e) {
      console.error('[leads:notify]', e);
    }
  }

  res.json({ ok: true });
}
