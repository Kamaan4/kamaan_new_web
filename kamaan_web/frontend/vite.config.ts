import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const explicitProxy = (env.VITE_DEV_PROXY || '').trim();
  /** Dev: forward /api to Node on 3000 when unset. Set VITE_DEV_PROXY=0 to disable proxying. */
  const proxyTarget =
    explicitProxy === '0' || explicitProxy.toLowerCase() === 'false'
      ? ''
      : explicitProxy || (mode === 'development' ? 'http://127.0.0.1:3000' : '');
  const kamaanWebRoot = path.resolve(__dirname, '..');
  const uploadMediaDir = path.join(kamaanWebRoot, 'media');

  if (mode === 'development' && fs.existsSync(uploadMediaDir)) {
    console.info(`[vite] Dev upload media: ${uploadMediaDir} (also served at /media when not in public/)`);
  }

  const logApiHint = mode === 'development' && !proxyTarget;

  if (logApiHint) {
    console.info(
      '[vite] /api is not proxied — browser requests to /api/* will 404. Add to frontend/.env.local:\n' +
        '  VITE_DEV_PROXY=http://127.0.0.1:3000   (Node API in kamaan_web/server/)\n' +
        '  then restart Vite.'
    );
  }

  if (mode === 'development' && proxyTarget && !explicitProxy) {
    console.info(
      `[vite] Proxying /api → ${proxyTarget} (set VITE_DEV_PROXY in .env.local to override; VITE_DEV_PROXY=0 to disable)`
    );
  }

  /** Single-origin dev: open only http://localhost:5173 — /kamaan_ops → CRA, /kamaan_ops/api → ops API. */
  const opsPublicPath = '/kamaan_ops';
  const billingProxyEnabled =
    mode === 'development' &&
    !['0', 'false', 'no'].includes((env.VITE_BILLING_DEV_PROXY || '').toLowerCase());
  const billingApiTarget = (env.VITE_BILLING_API_DEV_PROXY || 'http://127.0.0.1:4000').trim();
  const billingWebTarget = (env.VITE_BILLING_WEB_DEV_PROXY || 'http://127.0.0.1:3001').trim();

  const serverProxy: Record<string, { target: string; changeOrigin: boolean; ws?: boolean; rewrite?: (p: string) => string }> = {};
  if (billingProxyEnabled) {
    serverProxy[`${opsPublicPath}/ws`] = {
      target: billingWebTarget,
      changeOrigin: true,
      ws: true,
      rewrite: () => '/ws',
    };
    serverProxy[`${opsPublicPath}/api`] = {
      target: billingApiTarget,
      changeOrigin: true,
      rewrite: (fullPath) => {
        const [pathname, query] = fullPath.split('?');
        if (pathname !== opsPublicPath && !pathname.startsWith(`${opsPublicPath}/`)) return fullPath;
        const rest = pathname.slice(opsPublicPath.length) || '/';
        return query ? `${rest}?${query}` : rest;
      },
    };
    serverProxy[opsPublicPath] = {
      target: billingWebTarget,
      changeOrigin: true,
      ws: true,
    };
    console.info(
      `[vite] Ops dev proxy: ${opsPublicPath} → ${billingWebTarget}, ${opsPublicPath}/api → ${billingApiTarget}, ${opsPublicPath}/ws → CRA /ws (VITE_BILLING_DEV_PROXY=0 to disable)`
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
    plugins: [
      react(),
      {
        name: 'kamaan-upload-media-dev',
        configureServer(server) {
          if (!fs.existsSync(uploadMediaDir)) return;
          const publicRoot = path.resolve(server.config.root, server.config.publicDir || 'public');
          server.middlewares.use('/media', (req, res, next) => {
            const clean = (req.url || '').split('?')[0];
            const rel = clean.replace(/^\//, '');
            const fromPublic = path.join(publicRoot, rel);
            if (fs.existsSync(fromPublic) && fs.statSync(fromPublic).isFile()) {
              next();
              return;
            }
            const fromUploads = path.join(uploadMediaDir, rel);
            if (fs.existsSync(fromUploads) && fs.statSync(fromUploads).isFile()) {
              fs.createReadStream(fromUploads).pipe(res);
              return;
            }
            next();
          });
        },
      },
    ],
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
      host: mode === 'development' ? serverHost : false,
      fs: { allow: ['..'] },
      proxy: serverProxy,
    },
    resolve: {
      alias: { '@': path.resolve(__dirname, 'src') },
      dedupe: ['gsap'],
    },
  };
});
