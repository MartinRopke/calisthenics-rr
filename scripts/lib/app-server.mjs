import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const freePort = () => {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// WHY: e2e tests and the verify-ui skill both need the real server with an empty history,
// so neither touches data/ and each run starts from the same state.
export const startServer = async () => {
  const port = await freePort();
  const dataDir = mkdtempSync(join(tmpdir(), 'rr-e2e-'));
  const proc = spawn('node', ['server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dataDir },
    stdio: 'ignore',
  });
  const url = `http://127.0.0.1:${port}/`;
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) {
    try {
      const res = await fetch(url);
      await res.arrayBuffer();
      ready = true;
    } catch {
      await sleep(100);
    }
  }
  const stop = async () => {
    const exited = new Promise((r) => proc.once('exit', r));
    proc.kill();
    await exited;
    rmSync(dataDir, { recursive: true, force: true });
  };
  if (!ready) {
    await stop();
    throw new Error('server did not start');
  }
  return { url, stop };
};
