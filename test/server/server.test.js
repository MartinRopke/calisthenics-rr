import { afterAll, beforeAll, describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { request } from 'node:http';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

// WHY: a raw request, so paths such as /../x reach the server unnormalized (fetch would clean them up).
const get = (port, path, method = 'GET') =>
  new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () =>
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString(),
        })
      );
    });
    req.on('error', reject);
    req.end();
  });

// WHY: a small stand-in for the Vite build, so the server tests need no build and do not
// depend on the hashed file names Vite picks.
const writeBuild = (dir) => {
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(
    join(dir, 'index.html'),
    '<script type="module" crossorigin src="/assets/index-abc123.js"></script>'
  );
  writeFileSync(join(dir, 'assets', 'index-abc123.js'), 'console.log(1);');
  writeFileSync(join(dir, 'assets', 'index-def456.css'), 'body{}');
};

describe('server', () => {
  let proc;
  let port;
  let dataDir;
  let distDir;

  beforeAll(async () => {
    port = await freePort();
    dataDir = mkdtempSync(join(tmpdir(), 'rr-server-'));
    distDir = mkdtempSync(join(tmpdir(), 'rr-dist-'));
    writeBuild(distDir);
    proc = spawn('node', ['server/main.ts'], {
      cwd: ROOT,
      env: {
        ...process.env,
        PORT: String(port),
        HOST: '127.0.0.1',
        DATA_DIR: dataDir,
        DIST_DIR: distDir,
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    await new Promise((resolve) => proc.stdout.once('data', resolve));
  });

  afterAll(() => {
    proc.kill();
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(distDir, { recursive: true, force: true });
  });

  const HTML = 'text/html; charset=utf-8';
  const JS = 'text/javascript; charset=utf-8';

  it('serves index.html at / and /index.html', async () => {
    for (const p of ['/', '/index.html']) {
      const r = await get(port, p);
      assert.equal(r.status, 200, p);
      assert.equal(r.headers['content-type'], HTML);
      assert.equal(r.headers['cache-control'], 'no-store');
      assert.match(r.body, /src="\/assets\/index-abc123\.js"/);
    }
  });

  it('serves the built script and stylesheet with the right type', async () => {
    const css = await get(port, '/assets/index-def456.css');
    assert.equal(css.status, 200);
    assert.equal(css.headers['content-type'], 'text/css; charset=utf-8');
    const js = await get(port, '/assets/index-abc123.js');
    assert.equal(js.status, 200);
    assert.equal(js.headers['content-type'], JS);
  });

  it('serves only the build, not the source files', async () => {
    for (const p of ['/app.js', '/style.css', '/domain/logic.js', '/ui/views.js']) {
      assert.equal((await get(port, p)).status, 404, p);
    }
  });

  it('ignores the query string and answers HEAD without a body', async () => {
    assert.equal((await get(port, '/assets/index-abc123.js?v=1')).status, 200);
    const head = await get(port, '/assets/index-abc123.js', 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
  });

  it('rejects methods other than GET and HEAD for files', async () => {
    assert.equal((await get(port, '/assets/index-abc123.js', 'POST')).status, 404);
    assert.equal((await get(port, '/assets/index-abc123.js', 'DELETE')).status, 404);
  });

  it('returns 404 for traversal attempts', async () => {
    for (const p of [
      '/../package.json',
      '/../server/main.ts',
      '/assets/../../package.json',
      '/%2e%2e/package.json',
      '/%2E%2E/%2e%2e/package.json',
      '/assets/%2e%2e/%2e%2e/package.json',
      '/..%2fpackage.json',
      '/..%5cpackage.json',
      '/assets%5c..%5c..%5cpackage.json',
      '/assets/index-abc123.js%00.html',
      '/%00',
      '/%',
      '//etc/passwd',
    ]) {
      assert.equal((await get(port, p)).status, 404, p);
    }
  });

  it('keeps tests, repo files and data out of reach', async () => {
    for (const p of [
      '/test/unit/domain/logic.test.js',
      '/test/unit/storage/storage.test.js',
      '/test/unit/ui/views.test.js',
      '/test/server/server.test.js',
      '/test/e2e/helpers.js',
      '/package.json',
      '/server/main.ts',
      '/data/treino.json',
      '/src/app.js',
      '/node_modules/',
      '/.git/config',
    ]) {
      assert.equal((await get(port, p)).status, 404, p);
    }
  });

  it('does not list directories', async () => {
    for (const p of ['/assets', '/assets/']) {
      assert.equal((await get(port, p)).status, 404, p);
    }
  });

  it('keeps /api/state working', async () => {
    const empty = await get(port, '/api/state');
    assert.equal(empty.status, 200);
    assert.equal(empty.headers['content-type'], 'application/json');
    assert.equal(empty.body, '{}');
    const put = await new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, path: '/api/state', method: 'PUT' }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      });
      req.on('error', reject);
      req.end(JSON.stringify({ sessions: [] }));
    });
    assert.equal(put, 200);
    assert.deepEqual(JSON.parse((await get(port, '/api/state')).body), { sessions: [] });
  });
});
