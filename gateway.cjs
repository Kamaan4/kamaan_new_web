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
const compression = require('compression');
const { createProxyMiddleware } = require('http-proxy-middleware');

const OPS_PUBLIC_PATH = '/kamaan_ops';

const kamaanWebRoot = path.join(__dirname, 'kamaan_web');
const distDir = path.join(kamaanWebRoot, 'dist');
const publicDir = path.join(kamaanWebRoot, 'frontend', 'public');
const uploadMediaDir = path.join(kamaanWebRoot, 'media');
const PORT = Number.parseInt(process.env.PORT || '8080', 10);
const kamaanTarget = process.env.KAMAAN_INTERNAL_URL || 'http://127.0.0.1:3001';
const opsTarget = process.env.BILLING_INTERNAL_URL || process.env.OPS_INTERNAL_URL || 'http://127.0.0.1:4001';

const app = express();
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);

// Gzip/brotli-style compression for all text responses (HTML, JS, CSS, JSON, SVG).
// Hashed assets are large and highly compressible — this cuts transfer ~70%.
app.use(compression());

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

/** Crawlers must never receive SPA HTML for these paths (GSC rejects HTML as robots.txt). */
function sendSeoFile(res, filename, contentType) {
  const fromDist = path.join(distDir, filename);
  if (fs.existsSync(fromDist)) {
    res.type(contentType);
    res.sendFile(fromDist);
    return;
  }
  const fromPublic = path.join(publicDir, filename);
  if (fs.existsSync(fromPublic)) {
    res.type(contentType);
    res.sendFile(fromPublic);
    return;
  }
  res.status(404).type('text/plain').send('Not found');
}

app.get('/robots.txt', (_req, res) => {
  sendSeoFile(res, 'robots.txt', 'text/plain; charset=utf-8');
});

// Sitemap is generated dynamically from the database by the Kamaan API so it
// always reflects published case studies, blog posts, and service pages.
app.use(
  '/sitemap.xml',
  createProxyMiddleware({
    target: kamaanTarget,
    changeOrigin: true,
  })
);

/** Google and browsers probe /favicon.ico — must be an image, not SPA HTML. */
app.get('/favicon.ico', (_req, res) => {
  sendSeoFile(res, 'favicon-48.png', 'image/png');
});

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
  if (
    req.path.startsWith('/assets/') ||
    req.path === '/robots.txt' ||
    req.path === '/sitemap.xml' ||
    req.path === '/favicon.ico'
  ) {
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
