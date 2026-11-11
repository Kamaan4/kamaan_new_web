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
const mcpTarget = process.env.MCP_INTERNAL_URL || 'http://127.0.0.1:4101';

// --- Per-page SEO / social meta (rendered at the edge for crawlers) -----------
// The SPA sets <title>/description/OG tags with JS after load, but social
// scrapers (LinkedIn, WhatsApp, Facebook, Slack) and first-pass crawlers do NOT
// run JS — so without this every share shows the bare index.html title and no
// image. Below we inject the correct title/description/OG image into the HTML
// before sending it, fetching per-slug values from the Kamaan API for blog
// posts, case studies, and service pages.
const SITE_URL = (process.env.PUBLIC_SITE_URL || 'https://kamaansolutions.com').replace(/\/+$/, '');
const DEFAULT_TITLE = 'Kamaan | Your Creative Partner';
const DEFAULT_DESCRIPTION =
  'Kamaan is your on-demand creative partner — brand identity, design, web and app development, and paid growth, delivered by one senior team.';
const DEFAULT_OG_IMAGE = `${SITE_URL}/apple-touch-icon.png`;

const STATIC_META = {
  '/': { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION },
  '/works': {
    title: 'Our Work · Kamaan',
    description: 'Selected case studies — the strategy, design, and build behind brands we have partnered with.',
  },
  '/services': {
    title: 'Services · Kamaan',
    description: 'Brand identity, design, web and app development, paid growth, and ongoing management — under one senior team.',
  },
  '/blog': {
    title: 'Blog · Kamaan',
    description: 'Playbooks and perspective on brand, design, development, and growth from the Kamaan team.',
  },
  '/contact': {
    title: 'Contact · Kamaan',
    description: 'Tell us about your project. Kamaan replies fast and gets you a clear next step.',
  },
  '/booking': {
    title: 'Book a Call · Kamaan',
    description: 'Book a call with Kamaan to scope your brand, website, app, or growth project.',
  },
  '/team': {
    title: 'Team · Kamaan',
    description: 'Meet the senior designers, developers, and strategists behind Kamaan.',
  },
  '/team/aubi': {
    title: 'Aubi · Kamaan',
    description: 'The story and work behind Kamaan — from the founder.',
  },
  // Digital business card for events. Hidden: no nav links, not in sitemap, noindex.
  '/aubi': {
    title: 'Aubi Khan · Kamaan',
    description: 'Aubi Khan, founder of Kamaan Solutions. Save my contact, message me on WhatsApp, or book a call.',
    image: `${SITE_URL}/team-marketing/images/hero-photo.png`,
    noindex: true,
  },
  '/white-label': {
    title: 'White-Label Partnerships · Kamaan',
    description: 'Resell Kamaan design and development under your own brand. A senior team behind your agency, invisibly.',
  },
  '/resources/website-launch-checklist': {
    title: 'Website Launch Checklist · Kamaan',
    description: 'The free checklist we run before every website goes live — performance, SEO, analytics, and QA.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Website Launch Checklist', path: '/resources/website-launch-checklist' },
    ],
  },
  '/privacy': {
    title: 'Privacy Policy · Kamaan',
    description:
      'How Kamaan Solutions collects, uses, and protects personal data on kamaansolutions.com, our forms, and connected client tools.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Privacy Policy', path: '/privacy' },
    ],
  },
};

/**
 * German site (/de), reached by QR code. Same pages, German text. Only these
 * paths exist; anything else under /de is redirected to /de by the app.
 */
const DE_STATIC_META = {
  '/de': {
    title: 'Kamaan | Ihr Kreativpartner',
    description:
      'Ihr Kreativpartner für strategisches Design, Entwicklung und Marketing – ein Team, vom Briefing bis zum fertigen Ergebnis.',
  },
  '/de/services': {
    title: 'Leistungen · Kamaan',
    description:
      'Design, Entwicklung, Marketing und Management aus einer Hand – strategische Arbeit vom Briefing bis zum fertigen Ergebnis.',
  },
  '/de/works': {
    title: 'Unsere Projekte · Kamaan',
    description: 'Ausgewählte Fallstudien aus Branding, Produktdesign, Entwicklung und Marketing.',
  },
  '/de/contact': {
    title: 'Kontakt · Kamaan',
    description: 'Erzählen Sie uns von Ihrem Projekt. Wir melden uns innerhalb von 24 Stunden.',
  },
  '/de/booking': {
    title: 'Gespräch buchen · Kamaan',
    description: 'Buchen Sie ein Gespräch mit Kamaan zu Ihrem Marken-, Website-, App- oder Marketingprojekt.',
  },
  '/de/impressum': {
    title: 'Impressum · Kamaan',
    description: 'Anbieterkennzeichnung von Kamaan Solutions nach § 5 DDG.',
  },
  '/de/datenschutz': {
    title: 'Datenschutzerklärung · Kamaan',
    description: 'Wie Kamaan Solutions personenbezogene Daten auf dieser Website erhebt, nutzt und schützt.',
  },
};

function isGermanPath(pathname) {
  return pathname === '/de' || pathname.startsWith('/de/');
}

/** Real SPA routes that intentionally have no custom per-page meta above. */
const KNOWN_ROUTES_WITHOUT_META = new Set(['/team/founder']);

/** The 25 catalog service pages. Googlebot must get 200 even if the CMS table is empty. */
const SERVICE_ROUTES = require('./kamaan_web/service-routes.json');
const SERVICE_ROUTE_MAP = new Map(
  SERVICE_ROUTES.map((r) => [`${r.category}/${r.slug}`, r])
);

// --- Legacy URL redirects (301) -----------------------------------------------
// Google Search Console flagged a batch of pre-redesign URLs still showing up in
// Coverage ("crawled - not indexed", "duplicate, Google chose different
// canonical"). The old site used full category words (development/marketing/
// design/management); the current one uses short codes (develop/market/design/
// manage) with different slugs. Redirecting tells Google (and any inbound links)
// where the content actually lives now instead of silently 200-ing to the SPA
// shell, which is what caused the duplicate/canonical confusion.
const EXACT_REDIRECTS = {
  '/services/marketing/social-media-marketing-agency': '/services/market/social-media-marketing',
  '/services/design/ui-ux-design-and-development': '/services/design/ui-ux-design',
  '/services/marketing/ppc-advertising-agency': '/services/market/ppc-advertising',
  '/services/development/custom-web-application-developers': '/services/develop/web-app-development',
  '/services/marketing/search-engine-optimization-agency': '/services/market/seo-content',
  '/services/marketing/conversion-rate-optimization-services': '/services/market/performance-marketing',
  // No current equivalent for these — send to the services hub rather than 404.
  '/services/development/backend-development-company': '/services',
  '/services/design/quality-print-design': '/services',
  '/services/management/project-management': '/services',
  '/services/development': '/services',
  '/services/digital-marketing': '/services',
  '/privacy-policy': '/privacy',
};

function resolveLegacyRedirect(pathname, search) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (EXACT_REDIRECTS[clean]) return EXACT_REDIRECTS[clean];

  const blogPost = clean.match(/^\/blog\/post\/([^/]+)$/);
  if (blogPost) return `/blog/${blogPost[1]}`;

  const caseStudySlug = clean.match(/^\/case-study\/([^/]+)$/);
  if (caseStudySlug) return `/works/${caseStudySlug[1]}`;

  if (clean === '/case-study') {
    const params = new URLSearchParams(search || '');
    const slug = (params.get('slug') || '').trim();
    return slug ? `/works/${encodeURIComponent(slug)}` : '/works';
  }

  return null;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Resolve a CMS media path/filename to an absolute URL for social cards. */
function absMedia(src) {
  const s = String(src || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('//')) return `https:${s}`;
  if (s.startsWith('./media/')) return `${SITE_URL}/media/${s.slice('./media/'.length)}`;
  if (s.startsWith('/')) return `${SITE_URL}${s}`;
  if (s.startsWith('media/')) return `${SITE_URL}/${s}`;
  return `${SITE_URL}/media/${s}`;
}

/**
 * GET JSON from the internal Kamaan API with a short timeout.
 *  - object    → success
 *  - null      → API answered but said no (4xx/5xx) → the resource genuinely does not exist
 *  - undefined → API unreachable/timed out → status unknown, callers must not treat as 404
 */
async function fetchApiJson(pathAndQuery) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const r = await fetch(`${kamaanTarget}${pathAndQuery}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Decide the meta for a route. Returns { status, meta }.
 * status 404 is returned only for content routes whose slug does not exist
 * (blog posts, case studies) — this turns "soft 404s" into real ones so Google
 * stops wasting crawl budget on deleted pages.
 */
async function resolveRouteMeta(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';

  if (isGermanPath(clean)) {
    if (DE_STATIC_META[clean]) return { status: 200, meta: { ...DE_STATIC_META[clean], locale: 'de' } };
    // Deeper German pages (one service, one case study) still show English
    // content inside the German frame: reuse the English meta, keep them out of
    // Google so they don't compete with the English originals.
    if (/^\/de\/(services\/[^/]+\/[^/]+|works\/[^/]+)$/.test(clean)) {
      const english = await resolveRouteMeta(clean.slice(3));
      return { status: english.status, meta: { ...(english.meta || {}), noindex: true, breadcrumb: undefined, locale: 'de' } };
    }
    // Unknown /de address: the app sends visitors to /de.
    return { status: 404, meta: { ...DE_STATIC_META['/de'], noindex: true, locale: 'de' } };
  }

  const blog = clean.match(/^\/blog\/([^/]+)$/);
  if (blog) {
    const slug = decodeURIComponent(blog[1]);
    const post = await fetchApiJson(`/api/blog-posts.php?slug=${encodeURIComponent(slug)}`);
    if (post && (post.title || post.meta_title)) {
      const title = post.meta_title || post.title;
      return {
        status: 200,
        meta: {
          title: `${title} · Kamaan`,
          description: post.meta_excerpt || post.preview_text || post.meta_title || post.title || DEFAULT_DESCRIPTION,
          image: absMedia(post.image_url) || DEFAULT_OG_IMAGE,
          type: 'article',
          breadcrumb: [
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
            { name: title, path: clean },
          ],
        },
      };
    }
    // null → API said this post does not exist (real 404). undefined → API
    // unreachable, so don't 404 a page that may well be valid; serve defaults.
    return post === null ? { status: 404, meta: null } : { status: 200, meta: null };
  }

  const works = clean.match(/^\/works\/([^/]+)$/);
  if (works) {
    const slug = decodeURIComponent(works[1]);
    const cs = await fetchApiJson(`/api/case-study.php?slug=${encodeURIComponent(slug)}`);
    if (cs && cs.title) {
      return {
        status: 200,
        meta: {
          title: `${cs.title} · Case Study · Kamaan`,
          description:
            cs.tagline || cs.hero_intro || 'A Kamaan case study — the strategy, design, and build behind the work.',
          type: 'article',
          breadcrumb: [
            { name: 'Home', path: '/' },
            { name: 'Works', path: '/works' },
            { name: cs.title, path: clean },
          ],
        },
      };
    }
    return cs === null ? { status: 404, meta: null } : { status: 200, meta: null };
  }

  const svc = clean.match(/^\/services\/([^/]+)\/([^/]+)$/);
  if (svc) {
    const category = decodeURIComponent(svc[1]);
    const slug = decodeURIComponent(svc[2]);
    const catalog = SERVICE_ROUTE_MAP.get(`${category}/${slug}`);
    const off = await fetchApiJson(
      `/api/service-offerings.php?category=${encodeURIComponent(category)}&slug=${encodeURIComponent(slug)}`
    );
    const title = (off && off.title) || (catalog && catalog.title);
    if (title) {
      return {
        status: 200,
        meta: {
          title: `${title} · Kamaan`,
          description: (off && off.summary) || (catalog && catalog.summary) || DEFAULT_DESCRIPTION,
          breadcrumb: [
            { name: 'Home', path: '/' },
            { name: 'Services', path: '/services' },
            { name: title, path: clean },
          ],
        },
      };
    }
    // Unknown service URL: API said no and it is not in the catalog.
    return off === null ? { status: 404, meta: null } : { status: 200, meta: null };
  }

  if (STATIC_META[clean]) return { status: 200, meta: STATIC_META[clean] };
  if (KNOWN_ROUTES_WITHOUT_META.has(clean)) return { status: 200, meta: null };
  // Anything else is not a route this site serves — real 404 instead of a false
  // 200, so Google stops indexing/duplicating pages that never existed.
  return { status: 404, meta: null };
}

/**
 * BreadcrumbList JSON-LD, rendered server-side. The SPA also renders this same
 * schema client-side via react-helmet-async, but that only lands in the DOM
 * after JS executes — Googlebot's initial crawl indexes the raw HTML and only
 * picks up JS-injected tags on a slower second rendering pass (if at all).
 * Emitting it here guarantees Google sees it on the very first fetch.
 */
function buildBreadcrumbJsonLd(items) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path === '/' ? '/' : item.path.replace(/\/+$/, '')}`,
    })),
  };
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

/** Build the <title> + meta tag block for a resolved route. */
function buildHeadTags(meta, url) {
  const title = (meta && meta.title) || DEFAULT_TITLE;
  const description = (meta && meta.description) || DEFAULT_DESCRIPTION;
  const image = (meta && meta.image) || DEFAULT_OG_IMAGE;
  const type = (meta && meta.type) || 'website';
  const twitterCard = image === DEFAULT_OG_IMAGE ? 'summary' : 'summary_large_image';
  const tags = [
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:type" content="${escapeHtml(type)}" />`,
    `<meta property="og:site_name" content="Kamaan Solutions" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta name="twitter:card" content="${twitterCard}" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
  ];
  if (meta && meta.noindex) {
    tags.push('<meta name="robots" content="noindex, nofollow" />');
  }
  if (meta && Array.isArray(meta.breadcrumb) && meta.breadcrumb.length) {
    tags.push(buildBreadcrumbJsonLd(meta.breadcrumb));
  }
  return { title, tagsHtml: tags.join('\n    ') };
}

/** English page ↔ German page, for hreflang tags (pages that exist in both languages). */
const LANGUAGE_PAIRS = [
  ['/', '/de'],
  ['/services', '/de/services'],
  ['/works', '/de/works'],
  ['/contact', '/de/contact'],
  ['/booking', '/de/booking'],
  ['/privacy', '/de/datenschutz'],
];

function languageAlternateTags(url) {
  const path = url.slice(SITE_URL.length) || '/';
  const pair = LANGUAGE_PAIRS.find(([en, de]) => en === path || de === path);
  if (!pair) return '';
  const [en, de] = pair;
  const abs = (p) => escapeHtml(`${SITE_URL}${p}`);
  return [
    `<link rel="alternate" hreflang="en" href="${abs(en)}" />`,
    `<link rel="alternate" hreflang="de" href="${abs(de)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${abs(en)}" />`,
  ].join('\n    ');
}

function injectMeta(html, meta, url) {
  const { title, tagsHtml } = buildHeadTags(meta, url);
  const german = Boolean(meta && meta.locale === 'de');
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  const extra = [
    `<meta property="og:locale" content="${german ? 'de_DE' : 'en_US'}" />`,
    languageAlternateTags(url),
  ]
    .filter(Boolean)
    .join('\n    ');
  out = out.replace('</head>', `    ${tagsHtml}\n    ${extra}\n  </head>`);
  if (german) out = out.replace(/<html lang="en">/i, '<html lang="de">');
  return out;
}

// index.html is stable for the life of the process (a redeploy restarts it), so
// read it once and reuse the string for every SPA request.
let indexHtmlCache;
function getIndexHtml() {
  if (indexHtmlCache !== undefined) return indexHtmlCache;
  try {
    indexHtmlCache = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  } catch {
    indexHtmlCache = null;
  }
  return indexHtmlCache;
}

const app = express();
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);

// Gzip/brotli-style compression for all text responses (HTML, JS, CSS, JSON, SVG).
// Hashed assets are large and highly compressible — this cuts transfer ~70%.
app.use(compression());

// Baseline security headers on every response (marketing SPA + proxied ops app).
// No Content-Security-Policy is set here on purpose: the site intentionally loads
// GTM, GA4, Clarity, Google Fonts, and three.js, so a strict CSP would break them —
// that needs a nonce-based policy done carefully later. These headers are the
// high-value, zero-risk subset.
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()');
  // HSTS only over HTTPS (we sit behind Render's TLS-terminating proxy).
  if (process.env.TRUST_PROXY === '1') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  next();
});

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

// The CRM lead-intake endpoint is machine-to-machine only (website server →
// ops over loopback). It must never be reachable through the public gateway,
// otherwise its loopback trust would apply to proxied internet traffic.
app.use(`${OPS_PUBLIC_PATH}/api/crm/intake`, (_req, res) => {
  res.status(404).type('text/plain').send('Not found');
});

// Online Claude connector (kamaan-mcp/src/http.ts) and its OAuth sign-in, which
// lives in the ops server (kamaan_ops/server/src/mcp-oauth.ts). OAuth discovery
// expects these at the site root, so they are forwarded as-is (http-proxy-middleware
// v2 sends req.originalUrl, i.e. the full path, not the mount-stripped one).
app.use(
  '/mcp',
  createProxyMiddleware({
    target: mcpTarget,
    changeOrigin: true,
    proxyTimeout: 120000,
    timeout: 120000,
  })
);
// Referral tracking links placed on other websites: /ref/<code>. The ops
// server logs the visit (country, source site) and redirects into the site.
// Cloudflare's visitor headers (cf-ipcountry, cf-connecting-ip) pass through.
app.use('/ref', createProxyMiddleware({ target: opsTarget, changeOrigin: true }));

const opsOAuthProxy = createProxyMiddleware({ target: opsTarget, changeOrigin: true });
for (const p of [
  '/.well-known/oauth-authorization-server',
  '/.well-known/oauth-protected-resource',
  '/authorize',
  '/token',
  '/register',
  '/revoke',
  '/oauth/approve',
]) {
  app.use(p, opsOAuthProxy);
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
    // Don't let static serve index.html for "/" (or any dir) — that would bypass
    // the SPA handler below, and with it the per-page SEO/meta injection. The
    // handler serves index.html for every HTML route instead.
    index: false,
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
  const target = resolveLegacyRedirect(req.path, req.url.split('?')[1]);
  if (target) {
    res.redirect(301, target);
    return;
  }
  next();
});

app.use(async (req, res, next) => {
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

  const html = getIndexHtml();
  if (html == null) {
    // Template unreadable — fall back to streaming the file as-is.
    res.sendFile(path.join(distDir, 'index.html'), (err) => {
      if (err) next(err);
    });
    return;
  }

  let status = 200;
  let meta = null;
  try {
    const resolved = await resolveRouteMeta(req.path);
    status = resolved.status;
    meta = resolved.meta;
  } catch {
    /* fall through to default meta */
  }

  const canonicalPath = req.path === '/' ? '/' : req.path.replace(/\/+$/, '');
  const url = `${SITE_URL}${canonicalPath}`;
  res.status(status).type('html').send(injectMeta(html, meta, url));
});

app.listen(PORT, '0.0.0.0', () => {
  console.info(
    `Gateway listening on ${PORT} (dist → ${distDir}, uploads → ${uploadMediaDir}, kamaan API → ${kamaanTarget}, ops → ${opsTarget} at ${OPS_PUBLIC_PATH})`
  );
});
