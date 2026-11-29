import { spawnSync } from 'node:child_process';
import config from '../stryker.config.mjs';
import { filesToMutate } from './lib/mutation.mjs';

// WHY: Stryker stops with an error when it finds no tests for the files it mutates, and until the
// first pure module converts to TypeScript there are none. Skipping only that case keeps Stryker
// strict once there is something to mutate.
const files = filesToMutate(config.mutate, process.cwd());

if (files.length === 0) {
  console.log('mutation: no pure TypeScript files to mutate yet.');
} else {
  const { status } = spawnSync('stryker', ['run', ...process.argv.slice(2)], {
    stdio: 'inherit',
    shell: true,
  });
  process.exitCode = status ?? 1;
}
