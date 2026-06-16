/**
 * Dev-only: forward /kamaan_ops/api → ops API server (default http://127.0.0.1:4000).
 * Uses explicit middleware so SSE streams (/api/.../stream) stay stable; the
 * package.json "proxy" field can reset long-lived connections.
 *
 * Override target: set REACT_APP_DEV_API_PROXY_TARGET (e.g. http://127.0.0.1:4000).
 */
const { createProxyMiddleware } = require("http-proxy-middleware");

const OPS_PUBLIC_PATH = "/kamaan_ops";

module.exports = function setupProxy(app) {
  const target = process.env.REACT_APP_DEV_API_PROXY_TARGET || "http://127.0.0.1:4000";

  app.use(
    `${OPS_PUBLIC_PATH}/api`,
    createProxyMiddleware({
      target,
      changeOrigin: true,
      pathRewrite: { [`^${OPS_PUBLIC_PATH}`]: "" },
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
