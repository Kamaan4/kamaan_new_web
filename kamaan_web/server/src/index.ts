import express from 'express';
import { assertProductionSecrets, config } from './config.js';
import { pool } from './db.js';
import { sessionMiddleware } from './sessionMiddleware.js';
import { installMiscRoutes } from './routesMisc.js';
import { installCaseStudyRoutes } from './routesCaseStudy.js';
import { installContentRoutes } from './routesContent.js';
import { installSiteSettingsRoutes } from './routesSiteSettings.js';
import { installServicesRoutes } from './routesServices.js';
import { installFormRoutes } from './routesForms.js';
import { installSitemapRoute } from './routesSitemap.js';
import { runMigrationsOnStartup } from './ensureMigrations.js';
const app = express();
app.set('trust proxy', config.trustProxy);

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', config.corsOrigin);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  next();
});

app.use(sessionMiddleware);

app.get('/healthz', (_req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.json({ ok: true });
});

app.get('/healthz/db', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    const admin = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM admin_users WHERE is_active = 1`
    );
    const sess = await pool.query<{ ok: string | null }>(
      `SELECT to_regclass('public.session')::text AS ok`
    );
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.json({
      ok: true,
      db: true,
      adminUsers: Number(admin.rows[0]?.n ?? 0),
      sessionTable: Boolean(sess.rows[0]?.ok),
    });
  } catch (e) {
    res.status(500).json({ ok: false, db: false, error: String(e) });
  }
});

installMiscRoutes(app);
installCaseStudyRoutes(app);
installContentRoutes(app);
installSiteSettingsRoutes(app);
installServicesRoutes(app);
installFormRoutes(app);
installSitemapRoute(app);

app.use((_req, res) => {
  res.status(404).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.json({ error: 'Not found.' });
});

async function start(): Promise<void> {
  assertProductionSecrets();

  app.listen(config.port, config.listenHost, () => {
    const host = config.listenHost === '0.0.0.0' ? '0.0.0.0 (all interfaces)' : config.listenHost;
    console.info(`Kamaan API (PostgreSQL) on ${host} port ${config.port}`);
    console.info(`Media root: ${config.mediaRoot}`);
  });

  try {
    await runMigrationsOnStartup();
  } catch (e) {
    console.error('[kamaan] SQL migrations failed:', e);
    process.exit(1);
  }
}

start().catch((e) => {
  console.error(e);
  process.exit(1);
});
