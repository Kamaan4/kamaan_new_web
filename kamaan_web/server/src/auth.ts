import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { config } from './config.js';

export function requireAdminSession(req: Request, res: Response): boolean {
  if (!req.session || !(req.session as { adminUserId?: number }).adminUserId) {
    res.status(401).json({ error: 'Admin login required.' });
    return false;
  }
  return true;
}

/** True when the request carries a valid admin bearer token (no response written). */
export function hasAdminBearer(req: Request): boolean {
  const token = config.adminApiToken;
  if (!token || token === 'change-this-to-a-long-random-secret') return false;
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? '');
  const given = m?.[1] ?? '';
  const a = Buffer.from(token, 'utf8');
  const b = Buffer.from(given, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Session OR Bearer admin_api_token (matches PHP team-intro / confessions pattern). */
export function requireAdminSessionOrBearer(req: Request, res: Response): boolean {
  const sid = req.session as { adminUserId?: number } | undefined;
  if (sid?.adminUserId) return true;

  const token = config.adminApiToken;
  if (!token || token === 'change-this-to-a-long-random-secret') {
    res.status(500).json({ error: 'Set a strong admin_api_token in environment.' });
    return false;
  }
  const auth = req.headers.authorization ?? '';
  const m = /^Bearer\s+(.+)$/i.exec(auth);
  const given = m?.[1] ?? '';
  const a = Buffer.from(token, 'utf8');
  const b = Buffer.from(given, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: 'Unauthorized. Send Authorization: Bearer <token>.' });
    return false;
  }
  return true;
}
