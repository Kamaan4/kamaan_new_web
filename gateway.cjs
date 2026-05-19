'use strict';

/**
 * Production entry for a single host: main marketing site (Vite build in ./dist)
 * plus billing UI + API under /billing (proxied to the billing Express app).
 *
 * Internal URLs default to loopback; override with KAMAAN_INTERNAL_URL / BILLING_INTERNAL_URL.
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const distDir = path.join(__dirname, 'dist');
const mediaDir = path.join(__dirname, 'media');
const PORT = Number.parseInt(process.env.PORT || '8080', 10);
const kamaanTarget = process.env.KAMAAN_INTERNAL_URL || 'http://127.0.0.1:3001';
const billingTarget = process.env.BILLING_INTERNAL_URL || 'http://127.0.0.1:4001';

const app = express();
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);

app.get('/healthz', (_req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.json({ ok: true });
});

app.use(
  '/healthz/db',
  createProxyMiddleware({
    target: kamaanTarget,
    changeOrigin: true,
  })
);

function billingProxy() {
  return createProxyMiddleware({
    target: billingTarget,
    changeOrigin: true,
    pathRewrite: { '^/billing': '' },
    proxyTimeout: 0,
    timeout: 0,
  });
}

app.use('/billing/api', billingProxy());
app.use('/billing', billingProxy());

app.use(
  '/api',
  createProxyMiddleware({
    target: kamaanTarget,
    changeOrigin: true,
    proxyTimeout: 0,
    timeout: 0,
  })
);

if (fs.existsSync(mediaDir)) {
  app.use('/media', express.static(mediaDir));
}

app.use(express.static(distDir));

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next();
    return;
  }
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) next(err);
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.info(`Gateway listening on ${PORT} (kamaan API → ${kamaanTarget}, billing → ${billingTarget})`);
});
