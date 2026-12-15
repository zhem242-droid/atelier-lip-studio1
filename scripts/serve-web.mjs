import { exec } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const rawArgs = process.argv.slice(2);
const shouldOpen = rawArgs.includes('--open');
const positional = rawArgs.filter((a) => !a.startsWith('--'));
const isLipOnlyFlag = rawArgs.includes('--lip-only');

const targetArg = isLipOnlyFlag
  ? path.join(ROOT, '初版app', '网页版')
  : positional[0] || 'dist-web';
const port = Number((isLipOnlyFlag ? positional[0] : positional[1]) || 4173);
const rootDir = path.isAbsolute(targetArg) ? targetArg : path.resolve(ROOT, targetArg);

if (!fs.existsSync(rootDir)) {
  console.error(`[web-serve] Directory not found: ${rootDir}`);
  console.error('[web-serve] Run `node scripts/build-mobile-editions.mjs` first.');
  process.exit(1);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream'
};

function resolveSafePath(urlPath) {
  const cleanUrl = decodeURIComponent(String(urlPath || '/').split('?')[0]);
  const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  const candidate = path.resolve(rootDir, rel);
  if (!candidate.startsWith(rootDir)) return null;
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  const indexFile = path.join(rootDir, 'index.html');
  if (!path.extname(rel) && fs.existsSync(indexFile)) {
    return indexFile;
  }
  return null;
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const filePath = resolveSafePath(req.url);
  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl =
    ext === '.html' || path.basename(filePath) === 'sw.js'
      ? 'no-store'
      : 'public, max-age=3600';

  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff'
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`\n[Atelier Web Server] Serving: ${rootDir}`);
  console.log(`  本机访问：http://127.0.0.1:${port}`);
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const info of list || []) {
      if (info.family === 'IPv4' && !info.internal) {
        console.log(`  同 Wi-Fi 手机访问：http://${info.address}:${port}`);
      }
    }
  }
  console.log('\n提示：iPhone 在同一 Wi-Fi 下用 Safari 打开上方局域网地址即可体验（支持离线卡密激活）。\n');
  if (shouldOpen) {
    const url = `http://127.0.0.1:${port}`;
    const cmd =
      process.platform === 'win32'
        ? `start "" "${url}"`
        : process.platform === 'darwin'
        ? `open "${url}"`
        : `xdg-open "${url}"`;
    exec(cmd, () => {});
  }
});
