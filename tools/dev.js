// Local preview with rebuild on save
// npm run dev  ->  http://localhost:8080

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, '.preview');
const PORT = Number(process.env.PORT) || 8080;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json', '.pdf': 'application/pdf',
};
const RELOAD = `<script>new EventSource("/__reload").onmessage=()=>location.reload()</script>`;

// rebuilds

const clients = new Set();
let building = false;
let again = false;

function runBuild() {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(ROOT, 'tools/build.js'), '--preview'], { stdio: 'inherit' });
    p.on('exit', resolve);
  });
}

async function rebuild() {
  if (building) { again = true; return; }
  building = true;
  do { again = false; await runBuild(); } while (again);
  building = false;
  for (const res of clients) res.write('data: reload\n\n');
}

let timer;
for (const dir of ['posts', 'content', 'assets', 'tools']) {
  fs.watch(path.join(ROOT, dir), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => { console.log('\n-- change detected, rebuilding'); rebuild(); }, 120);
  });
}

// server

function resolveFile(urlPath) {
  let p = path.join(OUT, decodeURIComponent(urlPath));
  if (!p.startsWith(OUT)) return null;
  try {
    if (fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  } catch {
    if (!path.extname(p)) p += '.html';
  }
  return fs.existsSync(p) ? p : null;
}

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');

  if (pathname === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write('\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  let file = resolveFile(pathname);
  let status = 200;
  if (!file) { file = path.join(OUT, '404.html'); status = 404; }
  if (!fs.existsSync(file)) { res.writeHead(404); res.end('not built yet'); return; }

  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  let body = fs.readFileSync(file);
  if (type.startsWith('text/html')) body = body.toString().replace('</body>', `${RELOAD}</body>`);
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
});

await rebuild();
server.listen(PORT, () => {
  console.log(`\npreview: http://localhost:${PORT}  (drafts shown, ctrl+c to stop)`);
});
