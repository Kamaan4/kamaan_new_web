/**
 * Dev-only: forward /api → API server (default http://127.0.0.1:4000).
 * Uses explicit middleware so SSE streams (/api/.../stream) stay stable; the
 * package.json "proxy" field can reset long-lived connections.
 *
 * Override target: set REACT_APP_DEV_API_PROXY_TARGET (e.g. http://127.0.0.1:4000).
 */
const { createProxyMiddleware } = require("http-proxy-middleware");

module.exports = function setupProxy(app) {
  const target = process.env.REACT_APP_DEV_API_PROXY_TARGET || "http://127.0.0.1:4000";

  app.use(
    "/billing/api",
    createProxyMiddleware({
      target,
      changeOrigin: true,
      pathRewrite: { "^/billing": "" },
      proxyTimeout: 0,
      timeout: 0,
    })
  );

  app.use(
    "/api",
    createProxyMiddleware({
      target,
      changeOrigin: true,
      // Avoid proxy closing SSE / long polls early
      proxyTimeout: 0,
      timeout: 0,
    })
  );
};
