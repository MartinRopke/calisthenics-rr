import { createServer, type ServerResponse } from 'node:http';
import {
  readFileSync,
  writeFileSync,
  renameSync,
  copyFileSync,
  mkdirSync,
  existsSync,
  statSync,
} from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : join(root, 'data');
const dataFile = join(dataDir, 'treino.json');
const port = Number(process.env.PORT) || 8000;
// WHY: listen on all interfaces by default so the iPhone can reach the server over Wi-Fi.
// HOST=127.0.0.1 keeps it local-only.
const host = process.env.HOST || '0.0.0.0';

// WHY: only the Vite build in dist/ is served, so src/, data/, package.json, test/ and
// node_modules answer 404. DIST_DIR lets the server tests use a small stand-in build.
const distDir = process.env.DIST_DIR ? resolve(process.env.DIST_DIR) : join(root, 'dist');
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
};

const MAX_BODY_BYTES = 5e6;

const staticFile = (urlPath: string): { file: string; type: string } | null => {
  let rel;
  try {
    rel = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (rel.includes('\0') || rel.includes('\\')) return null;
  if (rel.endsWith('/')) rel += 'index.html';
  const file = resolve(distDir, '.' + rel);
  if (!file.startsWith(distDir + sep)) return null;
  const type = TYPES[extname(file)];
  if (!type || !existsSync(file) || !statSync(file).isFile()) return null;
  return { file, type };
};

const send = (res: ServerResponse, code: number, type: string, body: string | Buffer): void => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
};

const isHistory = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  'sessions' in value &&
  Array.isArray(value.sessions);

const saveHistory = (body: string): void => {
  mkdirSync(dataDir, { recursive: true });
  if (existsSync(dataFile)) copyFileSync(dataFile, join(dataDir, 'treino.bak.json'));
  writeFileSync(dataFile + '.tmp', body);
  renameSync(dataFile + '.tmp', dataFile);
};

const printAddresses = (): void => {
  console.log('Calisthenics RR running (data in data/treino.json)');
  console.log(`  Local:   http://localhost:${String(port)}`);
  if (host === '127.0.0.1' || host === 'localhost') {
    console.log(`  Local-only mode (HOST=${host})`);
    return;
  }
  const addresses = Object.values(networkInterfaces())
    .flatMap((list) => list ?? [])
    .filter((a) => a.family === 'IPv4' && !a.internal);
  for (const a of addresses) console.log(`  Network: http://${a.address}:${String(port)}`);
  if (addresses.length === 0) console.log('  Network: no LAN address found');
};

createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0] ?? '/';
  if (path === '/api/state' && req.method === 'GET') {
    send(res, 200, 'application/json', existsSync(dataFile) ? readFileSync(dataFile) : '{}');
    return;
  }
  if (path === '/api/state' && req.method === 'PUT') {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) req.destroy();
      else chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const body = Buffer.concat(chunks).toString('utf8');
        const parsed: unknown = JSON.parse(body);
        if (!isHistory(parsed)) throw new Error('invalid format');
        saveHistory(body);
        send(res, 200, 'application/json', '{"ok":true}');
      } catch {
        send(res, 400, 'application/json', '{"ok":false}');
      }
    });
    return;
  }
  if (req.method === 'GET' || req.method === 'HEAD') {
    const found = staticFile(path);
    if (found) {
      send(res, 200, found.type, req.method === 'HEAD' ? '' : readFileSync(found.file));
      return;
    }
  }
  send(res, 404, 'text/plain', 'Not found');
}).listen(port, host, printAddresses);
