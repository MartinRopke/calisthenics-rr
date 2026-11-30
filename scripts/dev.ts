import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_PORT } from '../vite.config.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// WHY: Vite serves src/ with hot reload and proxies /api to the home server, which keeps
// reading and writing data/ as `npm start` does.
const api = spawn(process.execPath, ['server/main.ts'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(API_PORT), HOST: '127.0.0.1' },
  stdio: ['ignore', 'ignore', 'inherit'],
});
const vite = spawn(join(ROOT, 'node_modules', '.bin', 'vite'), [], { cwd: ROOT, stdio: 'inherit' });

const stop = () => {
  api.kill();
  vite.kill();
};
api.on('exit', stop);
vite.on('exit', (code) => {
  stop();
  process.exitCode = code ?? 0;
});
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
