import type { Express, Request, Response } from 'express';
import express from 'express';
import { applyJsonCors, handleOptions } from './cors.js';
import { isEmailConfigured, sendSiteFormEmail } from './sendSiteFormEmail.js';

type FormSource = 'contact' | 'footer' | 'partner';

const SUBJECT_BY_SOURCE: Record<FormSource, string> = {
  contact: 'Contact us form',
  footer: 'Contact us form',
  partner: 'Partner inquiry',
};

const SOURCE_LABEL: Record<FormSource, string> = {
  contact: 'Contact page (/contact)',
  footer: 'Footer contact form',
  partner: 'White-label partner page',
};

function str(body: Record<string, unknown>, key: string): string {
  return String(body[key] ?? '').trim();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function installFormRoutes(app: Express): void {
  const json = express.json({ limit: '32kb' });
  app.post('/api/contact-form.php', json, contactFormHandler);
  app.options('/api/contact-form.php', contactFormHandler);
}

async function contactFormHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'POST, OPTIONS', 'Content-Type');
  if (handleOptions(req, res, 'POST, OPTIONS')) return;

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const source = str(body, 'source') as FormSource;

  if (!['contact', 'footer', 'partner'].includes(source)) {
    res.status(400).json({ error: 'Invalid form source.' });
    return;
  }

  if (str(body, 'website')) {
    res.json({ ok: true });
    return;
  }

  const name = str(body, 'name');
  const email = str(body, 'email');
  const message = str(body, 'message');

  if (!name || !email || !isValidEmail(email)) {
    res.status(400).json({ error: 'Name and a valid email are required.' });
    return;
  }

  const fields: Record<string, string> = { Name: name, Email: email };

  if (source === 'contact') {
    const company = str(body, 'company');
    const service = str(body, 'service');
    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }
    if (company) fields['Company / project'] = company;
    if (service) fields['Service needed'] = service;
    fields.Message = message;
  } else if (source === 'footer') {
    const phone = str(body, 'phone');
    const subject = str(body, 'subject');
    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }
    if (phone) fields.Phone = phone;
    if (subject) fields.Subject = subject;
    fields.Message = message;
  } else {
    const company = str(body, 'company');
    const need = str(body, 'need');
    if (!company) {
      res.status(400).json({ error: 'Agency / company is required.' });
      return;
    }
    fields['Agency / company'] = company;
    if (need) fields['What they need'] = need;
    if (message) fields['Additional details'] = message;
  }

  if (process.env.NODE_ENV === 'production' && !isEmailConfigured()) {
    res.status(503).json({ error: 'Contact form email is not configured yet (set RESEND_API_KEY on the server).' });
    return;
  }

  try {
    await sendSiteFormEmail({
      subject: SUBJECT_BY_SOURCE[source],
      sourceLabel: SOURCE_LABEL[source],
      fields,
      replyTo: email,
    });
    res.json({ ok: true });
  } catch (e) {
    console.error('[contact-form]', e);
    res.status(500).json({ error: 'Could not send your message. Please try again or email us directly.' });
  }
}
