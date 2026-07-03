import { rateLimit } from 'express-rate-limit';
import type { Request } from 'express';

/**
 * Brute-force protection for /api/admin-auth.php.
 * Counts only credential attempts (POST login, PUT recovery-code reset);
 * GET session checks and DELETE logout stay unlimited. Successful logins
 * do not count against the limit (skipSuccessfulRequests).
 */
export const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: (req: Request) => req.method !== 'POST' && req.method !== 'PUT',
  message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' },
});

/** Spam protection for the lead-magnet email capture (POST only). */
export const leadCaptureLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req: Request) => req.method !== 'POST',
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

/** Loose limiter for anonymous ad-tracking click events (book-call, WhatsApp, booking-page). */
export const metaEventLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req: Request) => req.method !== 'POST',
});

/** Spam protection for the public contact / partner forms (POST only). */
export const contactFormLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req: Request) => req.method !== 'POST',
  message: { error: 'Too many messages sent. Please wait a few minutes and try again.' },
});
