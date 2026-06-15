import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import sirv from 'sirv';

const ADMIN_JS_ASSETS = ['js/admin.js', 'js/blog-articles-admin.js', 'js/confession-reviews-store.js'] as const;

/**
 * Repo-root static assets: `admin.html` (vanilla admin), `css/`, `media/`, `js/`.
 * Vite root is `frontend/`, so these paths are not on disk under the dev root without this plugin.
 */
function repoRootStatics(siteRoot: string, opts: { logApiHint: boolean }): Plugin {
  function attachMiddlewares(server: ViteDevServer | PreviewServer) {
    const adminPath = path.join(siteRoot, 'admin.html');

    server.middlewares.use((req, res, next) => {
      try {
        const clean = (req.url || '').split('?')[0];
        if (clean === '/admin' && fs.existsSync(adminPath)) {
          res.statusCode = 302;
          res.setHeader('Location', '/admin.html');
          res.end();
          return;
        }
        if (clean === '/admin.html' && fs.existsSync(adminPath)) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          fs.createReadStream(adminPath).pipe(res);
          return;
        }
      } catch {
        /* fall through */
      }
      next();
    });

    const cssDir = path.join(siteRoot, 'css');
    if (fs.existsSync(cssDir)) {
      server.middlewares.use('/css', sirv(cssDir, { dev: true, etag: true, maxAge: 0 }));
    }

    const mediaDir = path.join(siteRoot, 'media');
    if (fs.existsSync(mediaDir)) {
      server.middlewares.use('/media', sirv(mediaDir, { dev: true, etag: true, maxAge: 0 }));
    }

    const jsDir = path.join(siteRoot, 'js');
    if (fs.existsSync(jsDir)) {
      server.middlewares.use('/js', sirv(jsDir, { dev: true, etag: true, maxAge: 0 }));
    }

    if (opts.logApiHint) {
      console.info(
        '[vite] /api is not proxied — browser requests to /api/* will 404. Add to frontend/.env.local:\n' +
          '  VITE_DEV_PROXY=http://127.0.0.1:3000   (Node API in server/)\n' +
          '  or your Apache/PHP origin, then restart Vite.'
      );
    }
  }

  return {
    name: 'repo-root-statics',
    configureServer(server) {
      attachMiddlewares(server);
    },
    configurePreviewServer(server) {
      attachMiddlewares(server);
    },
    closeBundle() {
      const adminHtml = path.join(siteRoot, 'admin.html');
      const distDir = path.join(siteRoot, 'dist');
      if (!fs.existsSync(adminHtml) || !fs.existsSync(distDir)) return;
      try {
        fs.copyFileSync(adminHtml, path.join(distDir, 'admin.html'));
        const adminCss = path.join(siteRoot, 'css', 'admin.css');
        if (fs.existsSync(adminCss)) {
          fs.mkdirSync(path.join(distDir, 'css'), { recursive: true });
          fs.copyFileSync(adminCss, path.join(distDir, 'css', 'admin.css'));
        }
        fs.mkdirSync(path.join(distDir, 'js'), { recursive: true });
        for (const rel of ADMIN_JS_ASSETS) {
          const src = path.join(siteRoot, rel);
          if (fs.existsSync(src)) {
            fs.copyFileSync(src, path.join(distDir, rel));
          }
        }
      } catch (e) {
        console.warn('[vite] Could not copy legacy admin assets into dist:', e);
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const explicitProxy = (env.VITE_DEV_PROXY || '').trim();
  /** Dev: forward /api to Node on 3000 when unset. Set VITE_DEV_PROXY=0 to disable proxying. */
  const proxyTarget =
    explicitProxy === '0' || explicitProxy.toLowerCase() === 'false'
      ? ''
      : explicitProxy || (mode === 'development' ? 'http://127.0.0.1:3000' : '');
  const siteRoot = path.resolve(__dirname, '..');

  if (!fs.existsSync(path.join(siteRoot, 'media'))) {
    console.warn('[vite] Expected media/ at', path.join(siteRoot, 'media'));
  }

  const logApiHint = mode === 'development' && !proxyTarget;

  if (mode === 'development' && proxyTarget && !explicitProxy) {
    console.info(
      `[vite] Proxying /api → ${proxyTarget} (set VITE_DEV_PROXY in .env.local to override; VITE_DEV_PROXY=0 to disable)`
    );
  }

  /** Single-origin dev: open only http://localhost:5173 — /billing → CRA, /billing/api → billing API. */
  const billingProxyEnabled =
    mode === 'development' &&
    !['0', 'false', 'no'].includes((env.VITE_BILLING_DEV_PROXY || '').toLowerCase());
  const billingApiTarget = (env.VITE_BILLING_API_DEV_PROXY || 'http://127.0.0.1:4000').trim();
  const billingWebTarget = (env.VITE_BILLING_WEB_DEV_PROXY || 'http://127.0.0.1:3001').trim();

  const serverProxy: Record<string, { target: string; changeOrigin: boolean; ws?: boolean; rewrite?: (p: string) => string }> = {};
  if (billingProxyEnabled) {
    /** CRA HMR: client uses page port (5173); forward /billing/ws → webpack-dev-server /ws on CRA. */
    serverProxy['/billing/ws'] = {
      target: billingWebTarget,
      changeOrigin: true,
      ws: true,
      rewrite: () => '/ws',
    };
    serverProxy['/billing/api'] = {
      target: billingApiTarget,
      changeOrigin: true,
      rewrite: (fullPath) => {
        const [pathname, query] = fullPath.split('?');
        if (pathname !== '/billing' && !pathname.startsWith('/billing/')) return fullPath;
        const rest = pathname.slice('/billing'.length) || '/';
        return query ? `${rest}?${query}` : rest;
      },
    };
    serverProxy['/billing'] = {
      target: billingWebTarget,
      changeOrigin: true,
      ws: true,
    };
    console.info(
      `[vite] Billing dev proxy: /billing → ${billingWebTarget}, /billing/api → ${billingApiTarget}, /billing/ws → CRA /ws (VITE_BILLING_DEV_PROXY=0 to disable)`
    );
  }
  if (proxyTarget) {
    serverProxy['/api'] = { target: proxyTarget, changeOrigin: true };
  }

  const devHostRaw = (env.VITE_DEV_HOST || '').trim().toLowerCase();
  let serverHost: boolean | string = true;
  if (devHostRaw === '127.0.0.1' || devHostRaw === 'localhost') serverHost = devHostRaw;
  else if (devHostRaw === 'false' || devHostRaw === '0' || devHostRaw === 'no') serverHost = false;

  const devPort = Number.parseInt(env.VITE_DEV_PORT || '5173', 10);
  const vitePort = Number.isFinite(devPort) && devPort > 0 ? devPort : 5173;

  return {
    plugins: [react(), repoRootStatics(siteRoot, { logApiHint })],
    root: '.',
    publicDir: 'public',
    build: {
      outDir: '../dist',
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-query': ['@tanstack/react-query', 'react-helmet-async'],
          },
        },
      },
    },
    server: {
      port: vitePort,
      /** true = 0.0.0.0 (LAN). Override: VITE_DEV_HOST=127.0.0.1 | localhost | false */
      host: mode === 'development' ? serverHost : false,
      fs: { allow: ['..'] },
      proxy: serverProxy,
    },
    resolve: {
      alias: { '@': path.resolve(__dirname, 'src') },
    },
  };
});
