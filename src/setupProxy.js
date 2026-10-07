// Dev only: forwards /api/* from the CRA dev server to the backend, so the
// browser only ever talks to localhost (no CORS, no LAN access from the browser).
const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function setupProxy(app) {
  const target = process.env.API_PROXY_TARGET;
  if (!target) return;
  app.use(
    '/api',
    createProxyMiddleware({ target, changeOrigin: true })
  );
};
