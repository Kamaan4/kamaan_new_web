import type { Express, Request, Response } from 'express';
import express from 'express';
import { applyJsonCors, handleOptions } from './cors.js';
import { isEmailConfigured, sendSiteFormEmail, sendLeadAutoReply } from './sendSiteFormEmail.js';
import { contactFormLimiter } from './rateLimit.js';
import { clientIp, readMetaCookies, sendMetaEvent } from './metaCapi.js';
import { forwardLeadToCrm } from './crmIntake.js';

type FormSource = 'contact' | 'footer' | 'partner';

/** Contact-form sources map to Meta's generic Lead event; the partner form maps to SubmitApplication. */
const META_EVENT_BY_SOURCE: Record<FormSource, string> = {
  contact: 'Lead',
  footer: 'Lead',
  partner: 'SubmitApplication',
};

/** Gmail label paths — must match labels in your inbox (filters apply them automatically). */
const FORM_META: Record<
  FormSource,
  { gmailLabel: string; subjectTag: string; sourceLabel: string }
> = {
  contact: {
    gmailLabel: 'Contact Forms/Contact us Form Submission',
    subjectTag: '[Contact us Form Submission]',
    sourceLabel: 'Contact page (/contact)',
  },
  footer: {
    gmailLabel: 'Contact Forms/Contact Form Submission',
    subjectTag: '[Contact Form Submission]',
    sourceLabel: 'Footer contact form',
  },
  partner: {
    gmailLabel: 'Contact Forms/Partner Inquiry',
    subjectTag: '[Partner Inquiry]',
    sourceLabel: 'White-label partner page',
  },
};

function buildSubject(source: FormSource, name: string, extra?: string): string {
  const tag = FORM_META[source].subjectTag;
  const who = name.trim() || 'Unknown';
  const tail = extra?.trim() ? ` — ${extra.trim()}` : '';
  return `${tag} ${who}${tail}`;
}

function str(body: Record<string, unknown>, key: string): string {
  return String(body[key] ?? '').trim();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function installFormRoutes(app: Express): void {
  const json = express.json({ limit: '32kb' });
  app.post('/api/contact-form.php', contactFormLimiter, json, contactFormHandler);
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
    const meta = FORM_META[source];
    let subjectExtra = '';
    if (source === 'contact' || source === 'partner') {
      subjectExtra = str(body, 'company');
    } else {
      subjectExtra = str(body, 'subject');
    }

    await sendSiteFormEmail({
      subject: buildSubject(source, name, subjectExtra),
      sourceLabel: meta.sourceLabel,
      gmailLabel: meta.gmailLabel,
      fields,
      replyTo: email,
    });

    // Server-side mirror of the browser Pixel's Lead/SubmitApplication event — same event_id, so Meta dedupes.
    const eventId = str(body, 'meta_event_id');
    if (eventId) {
      const { fbc, fbp } = readMetaCookies(req);
      const referer = req.headers.referer?.toString();
      void sendMetaEvent({
        eventName: META_EVENT_BY_SOURCE[source],
        eventId,
        eventSourceUrl: referer && referer.startsWith('https://kamaansolutions.com') ? referer : 'https://kamaansolutions.com/',
        user: {
          email,
          firstName: name,
          fbc,
          fbp,
          clientIp: clientIp(req),
          userAgent: req.headers['user-agent']?.toString(),
        },
      });
    }

    // Forward to the CRM (Contact + Sales-board Deal) and send the lead an
    // auto-reply. Both are best-effort — the enquiry is already emailed above.
    void forwardLeadToCrm({
      source,
      email,
      name,
      phone: str(body, 'phone'),
      company: str(body, 'company'),
      service: str(body, 'service'),
      message: str(body, 'message') || str(body, 'need'),
      pagePath: req.headers.referer?.toString().replace(/^https?:\/\/[^/]+/, '') || '',
      utm: {
        source: str(body, 'utm_source'),
        medium: str(body, 'utm_medium'),
        campaign: str(body, 'utm_campaign'),
      },
    });
    void sendLeadAutoReply({ to: email, name }).catch((e) =>
      console.error('[contact-form:auto-reply]', e instanceof Error ? e.message : e),
    );

    res.json({ ok: true });
  } catch (e) {
    console.error('[contact-form]', e);
    res.status(500).json({ error: 'Could not send your message. Please try again or email us directly.' });
  }
}
