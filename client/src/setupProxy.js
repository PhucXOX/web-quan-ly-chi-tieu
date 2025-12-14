const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  app.use(
    '/api', // Tất cả yêu cầu bắt đầu bằng '/api' (vd: /api/transactions)
    createProxyMiddleware({
      target: 'http://localhost:5265', // Chuyển hướng đến Server Backend
      changeOrigin: true,
    })
  );
};