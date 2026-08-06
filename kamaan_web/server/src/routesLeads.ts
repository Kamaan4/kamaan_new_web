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

const LEAD_SOURCES = ['launch_checklist', 'free_audit'] as const;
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
  // Added for the free-audit landing page, which collects a WhatsApp number
  // and a website link instead of an email — additive, so existing rows are unaffected.
  await pool.query(`ALTER TABLE site_leads ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(40) NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE site_leads ADD COLUMN IF NOT EXISTS website_url VARCHAR(512) NOT NULL DEFAULT ''`);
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

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

function isValidWebsite(url: string): boolean {
  return /^[^\s.]+\.[^\s]{2,}$/.test(url.replace(/^https?:\/\//i, ''));
}

/** No email is collected for `free_audit` — derive a stable, unique key from the WhatsApp number instead. */
function syntheticEmail(whatsapp: string): string {
  return `${whatsapp.replace(/[^\d]/g, '')}@whatsapp.kamaan.lead`;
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
        `SELECT id, email, name, source, whatsapp, website_url, page_path, utm_source, utm_medium, utm_campaign, created_at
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

  // Honeypot — bots fill every field; humans never see this one. `website` is the
  // legacy field name (checklist/contact forms); `hp_field` is used by forms — like
  // the free-audit page — that have a real, user-facing `website_url` field instead.
  if (str(body, 'website') || str(body, 'hp_field')) {
    res.json({ ok: true });
    return;
  }

  const name = str(body, 'name', 160);
  const source = str(body, 'source', 40) as LeadSource;

  if (!LEAD_SOURCES.includes(source)) {
    res.status(400).json({ error: 'Invalid lead source.' });
    return;
  }

  let email: string;
  let whatsapp = '';
  let websiteUrl = '';

  if (source === 'free_audit') {
    whatsapp = str(body, 'whatsapp', 40);
    websiteUrl = str(body, 'website_url', 512);
    if (!whatsapp || !isValidPhone(whatsapp)) {
      res.status(400).json({ error: 'A valid WhatsApp number is required.' });
      return;
    }
    if (!websiteUrl || !isValidWebsite(websiteUrl)) {
      res.status(400).json({ error: 'A valid website address is required.' });
      return;
    }
    email = syntheticEmail(whatsapp);
  } else {
    email = str(body, 'email', 320).toLowerCase();
    if (!email || !isValidEmail(email)) {
      res.status(400).json({ error: 'A valid email is required.' });
      return;
    }
  }

  let leadId: number | undefined;
  try {
    await ensureLeadsSchema();
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO site_leads (email, name, source, whatsapp, website_url, page_path, utm_source, utm_medium, utm_campaign)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (email, source) DO UPDATE
         SET name = CASE WHEN EXCLUDED.name <> '' THEN EXCLUDED.name ELSE site_leads.name END,
             whatsapp = EXCLUDED.whatsapp,
             website_url = EXCLUDED.website_url
       RETURNING id`,
      [
        email,
        name,
        source,
        whatsapp,
        websiteUrl,
        str(body, 'page_path'),
        str(body, 'utm_source', 120),
        str(body, 'utm_medium', 120),
        str(body, 'utm_campaign', 120),
      ]
    );
    leadId = rows[0]?.id;
  } catch (e) {
    console.error('[leads:create]', e);
    res.status(500).json({ error: 'Could not save your submission. Please try again.' });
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

  // Forward into the CRM (Contact + Sales-board Deal) — best-effort, the lead
  // is already saved in site_leads above.
  void forwardLeadToCrm({
    source,
    email,
    name,
    phone: whatsapp || undefined,
    company: websiteUrl || undefined,
    pagePath: str(body, 'page_path'),
    utm: {
      source: str(body, 'utm_source', 120),
      medium: str(body, 'utm_medium', 120),
      campaign: str(body, 'utm_campaign', 120),
    },
  });

  // free_audit doesn't collect a real email (delivery is via WhatsApp), so a
  // reply-style auto-reply to the lead would just bounce against a synthetic address.
  if (source !== 'free_audit') {
    void sendLeadAutoReply({ to: email, name }).catch((e) =>
      console.error('[leads:auto-reply]', e instanceof Error ? e.message : e),
    );
  }

  // Heads-up email to the team's inbox — best-effort, the lead is already saved.
  // Unlike the auto-reply above, this doesn't depend on a real lead email, so it
  // fires for free_audit too (that's the only notification you get for that source).
  if (isEmailConfigured()) {
    try {
      if (source === 'free_audit') {
        await sendSiteFormEmail({
          subject: `[Free Audit] ${name || whatsapp}`,
          sourceLabel: 'Free Website Audit (billboard campaign)',
          gmailLabel: 'Contact Forms/Free Audit Lead',
          fields: { Name: name, WhatsApp: whatsapp, Website: websiteUrl },
        });
      } else {
        await sendSiteFormEmail({
          subject: `[Checklist Lead] ${name || email}`,
          sourceLabel: 'Website Launch Checklist download',
          gmailLabel: 'Contact Forms/Checklist Lead',
          fields: { Name: name, Email: email },
          replyTo: email,
        });
      }
    } catch (e) {
      console.error('[leads:notify]', e);
    }
  }

  res.json({ ok: true });
}
