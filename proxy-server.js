import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';

const app = express();
const PORT = 3000;

// Proxy middleware with bypass header
const proxyMiddleware = createProxyMiddleware({
  target: 'https://strong-bears-relax.loca.lt', // Your localtunnel URL
  changeOrigin: true,
  headers: {
    'bypass-tunnel-reminder': 'true'
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('bypass-tunnel-reminder', 'true');
  }
});

app.use('/', proxyMiddleware);

app.listen(PORT, () => {
  console.log(`Proxy server running on http://localhost:${PORT}`);
  console.log(`Access your app without reminder page at http://localhost:${PORT}`);
});