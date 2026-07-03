import type { Express, Request, Response } from 'express';
import express from 'express';
import { applyJsonCors, handleOptions } from './cors.js';
import { metaEventLimiter } from './rateLimit.js';
import { clientIp, readMetaCookies, sendMetaEvent } from './metaCapi.js';

/**
 * Beacon for anonymous ad-tracking click events that have no accompanying
 * form POST (book-a-call clicks, WhatsApp clicks, booking-page engagement).
 * No PII is accepted here on purpose — see docs/utm-links.md companion notes
 * in routesLeads.ts / routesForms.ts for the events that do carry PII.
 */
const ALLOWED_EVENTS = new Set(['Schedule', 'Contact', 'CompleteRegistration']);

export function installMetaEventRoutes(app: Express): void {
  const json = express.json({ limit: '8kb' });
  app.post('/api/meta-events.php', metaEventLimiter, json, metaEventsHandler);
  app.options('/api/meta-events.php', metaEventsHandler);
}

async function metaEventsHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'POST, OPTIONS', 'Content-Type');
  if (handleOptions(req, res, 'POST, OPTIONS')) return;

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const eventName = String(body.event_name ?? '');
  const eventId = String(body.event_id ?? '').slice(0, 128);
  const eventSourceUrl = String(body.event_source_url ?? '').slice(0, 1024);

  if (!ALLOWED_EVENTS.has(eventName) || !eventId || !eventSourceUrl) {
    res.status(400).json({ error: 'Invalid event.' });
    return;
  }

  const { fbc, fbp } = readMetaCookies(req);

  // Fire-and-forget — never block the response on Meta's API.
  void sendMetaEvent({
    eventName,
    eventId,
    eventSourceUrl,
    user: {
      fbc,
      fbp,
      clientIp: clientIp(req),
      userAgent: req.headers['user-agent']?.toString(),
    },
  });

  res.json({ ok: true });
}
