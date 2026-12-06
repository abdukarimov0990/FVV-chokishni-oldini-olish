import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoDir = path.resolve(appDir, '..');
const backendPath = path.join(repoDir, 'backend', 'server.js');
const require = createRequire(import.meta.url);
const { startServer } = require(backendPath);

let viteServer;
let backendServer;
let shuttingDown = false;

async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (viteServer) await viteServer.close();
  if (backendServer) await new Promise(resolve => backendServer.close(resolve));
  process.exit(code);
}

try {
  const backend = await startServer();
  backendServer = backend.server;
  viteServer = await createServer({
    root: appDir,
    configFile: path.join(appDir, 'vite.config.js'),
    server: {
      proxy: {
        '/api': { target: `http://127.0.0.1:${backend.port}`, changeOrigin: true },
        '/uploads': { target: `http://127.0.0.1:${backend.port}`, changeOrigin: true }
      }
    }
  });
  await viteServer.listen();
  viteServer.printUrls();
} catch (error) {
  console.error(error);
  await shutdown(1);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
