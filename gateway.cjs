'use strict';

/**
 * Production entry for a single host: Kamaan marketing site (Vite build in kamaan_web/dist)
 * plus ops UI + API under /kamaan_ops (proxied to the ops Express app).
 *
 * Static marketing assets ship in dist/ (including public/media from the frontend build).
 * Runtime admin uploads are served from kamaan_web/media when present (until Supabase bucket).
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const OPS_PUBLIC_PATH = '/kamaan_ops';

const kamaanWebRoot = path.join(__dirname, 'kamaan_web');
const distDir = path.join(kamaanWebRoot, 'dist');
const uploadMediaDir = path.join(kamaanWebRoot, 'media');
const PORT = Number.parseInt(process.env.PORT || '8080', 10);
const kamaanTarget = process.env.KAMAAN_INTERNAL_URL || 'http://127.0.0.1:3001';
const opsTarget = process.env.BILLING_INTERNAL_URL || process.env.OPS_INTERNAL_URL || 'http://127.0.0.1:4001';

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

function opsProxy() {
  return createProxyMiddleware({
    target: opsTarget,
    changeOrigin: true,
    pathRewrite: { [`^${OPS_PUBLIC_PATH}`]: '' },
    proxyTimeout: 0,
    timeout: 0,
  });
}

app.use(`${OPS_PUBLIC_PATH}/api`, opsProxy());
app.use(OPS_PUBLIC_PATH, opsProxy());

app.use(
  '/api',
  createProxyMiddleware({
    target: kamaanTarget,
    changeOrigin: true,
    proxyTimeout: 0,
    timeout: 0,
  })
);

/** Admin/API uploads (writable on disk). Checked before dist so new uploads win over stale build copies. */
if (fs.existsSync(uploadMediaDir)) {
  app.use('/media', express.static(uploadMediaDir));
}

app.use(
  express.static(distDir, {
    setHeaders(res, filePath) {
      // Hashed build assets (Vite emits content-hashed names under /assets) never
      // change for a given name, so let browsers/CDNs cache them forever.
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return;
      }
      // The HTML entry point must always be revalidated so a redeploy's new asset
      // hashes are picked up instead of pointing at chunks that no longer exist.
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next();
    return;
  }
  // Never fall back to index.html for missing build assets. Returning the HTML
  // here is what makes the browser reject a stale chunk with a MIME-type error;
  // a real 404 lets the client recover (and our chunk-error handler reload).
  if (req.path.startsWith('/assets/')) {
    res.status(404).type('text/plain').send('Not found');
    return;
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) next(err);
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.info(
    `Gateway listening on ${PORT} (dist → ${distDir}, uploads → ${uploadMediaDir}, kamaan API → ${kamaanTarget}, ops → ${opsTarget} at ${OPS_PUBLIC_PATH})`
  );
});
