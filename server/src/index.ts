import express from 'express';
import { config } from './config.js';
import { pool } from './db.js';
import { sessionMiddleware } from './sessionMiddleware.js';
import { installMiscRoutes } from './routesMisc.js';
import { installCaseStudyRoutes } from './routesCaseStudy.js';
import { installContentRoutes } from './routesContent.js';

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
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.json({ ok: true, db: true });
  } catch (e) {
    res.status(500).json({ ok: false, db: false, error: String(e) });
  }
});

installMiscRoutes(app);
installCaseStudyRoutes(app);
installContentRoutes(app);

app.use((_req, res) => {
  res.status(404).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.json({ error: 'Not found.' });
});

app.listen(config.port, config.listenHost, () => {
  const host = config.listenHost === '0.0.0.0' ? '0.0.0.0 (all interfaces)' : config.listenHost;
  console.info(`Kamaan API (PostgreSQL) on ${host} port ${config.port}`);
  console.info(`Media root: ${config.mediaRoot}`);
});
