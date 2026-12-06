const http = require('http');
const fs = require('fs');
const path = require('path');
const { startServer } = require('./server');

const ROOT_DIR = path.join(__dirname, '..');
const FRONTEND_HOST = '127.0.0.1';
const FRONTEND_PORT_START = Number(process.env.FRONTEND_PORT || 5175);
const BACKEND_PORT_START = Number(process.env.PORT || 5500);
const MAX_PORT_ATTEMPTS = 10;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function findFreePort(startPort, maxAttempts = MAX_PORT_ATTEMPTS) {
  return new Promise((resolve, reject) => {
    const tryPort = (port, attempt) => {
      const tester = http.createServer();
      tester.once('error', error => {
        tester.close(() => {});
        if (error.code === 'EADDRINUSE' && attempt < maxAttempts) {
          tryPort(port + 1, attempt + 1);
          return;
        }
        reject(error);
      });
      tester.once('listening', () => {
        tester.close(() => resolve(port));
      });
      tester.listen(port, FRONTEND_HOST);
    };
    tryPort(startPort, 0);
  });
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const safePath = url.pathname === '/' ? '/index.html' : url.pathname;
  const filePath = path.join(ROOT_DIR, safePath);

  if (!filePath.startsWith(ROOT_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

function proxyApi(req, res, backendPort) {
  const proxyReq = http.request({
    hostname: '127.0.0.1',
    port: backendPort,
    path: req.url,
    method: req.method,
    headers: req.headers
  }, proxyRes => {
    res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
    proxyRes.pipe(res);
  });

  proxyReq.on('error', error => {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: `Backend bilan ulanishda xatolik: ${error.message}` }));
  });

  req.pipe(proxyReq);
}

async function main() {
  const frontendPort = await findFreePort(FRONTEND_PORT_START);
  const { server: backendServer, port: backendPort } = await startServer(BACKEND_PORT_START);
  console.log(`FVV backend running on http://127.0.0.1:${backendPort}`);

  const devServer = http.createServer((req, res) => {
    if ((req.url || '').startsWith('/api/')) {
      proxyApi(req, res, backendPort);
      return;
    }
    serveStatic(req, res);
  });

  devServer.on('error', error => {
    console.error(error);
    backendServer.close(() => process.exit(1));
  });

  devServer.listen(frontendPort, FRONTEND_HOST, () => {
    console.log();
    console.log(`  ➜  Local:   http://localhost:${frontendPort}/`);
    console.log(`  ➜  API:     http://localhost:${backendPort}/api/health`);
    console.log();
  });

  const shutdown = () => {
    devServer.close(() => {
      backendServer.close(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 1000).unref();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch(error => {
  console.error(error.message);
  process.exit(1);
});
