import connectPgSimple from 'connect-pg-simple';
import session from 'express-session';
import { config } from './config.js';
import { pool } from './db.js';

const PgSession = connectPgSimple(session);

/** HTTPS behind Render/proxy: secure cookies unless explicitly disabled. */
function sessionCookieSecure(): boolean {
  if (process.env.SESSION_COOKIE_SECURE === '1') return true;
  if (process.env.SESSION_COOKIE_SECURE === '0') return false;
  return config.trustProxy || process.env.NODE_ENV === 'production';
}

export const sessionMiddleware = session({
  store: new PgSession({
    pool,
    createTableIfMissing: true,
  }),
  name: 'connect.sid',
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  proxy: config.trustProxy,
  cookie: {
    httpOnly: true,
    secure: sessionCookieSecure(),
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  },
});
