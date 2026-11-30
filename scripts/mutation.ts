import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { filesToMutate } from './lib/mutation.ts';

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

// WHY: the Stryker config stays plain JavaScript at the root, so its patterns are read at runtime
// and checked here instead of through a type.
const mutatePatterns = async (): Promise<string[]> => {
  const url = pathToFileURL(join(process.cwd(), 'stryker.config.mjs')).href;
  const module: unknown = await import(url);
  const config: unknown =
    typeof module === 'object' && module !== null && 'default' in module ? module.default : null;
  const mutate: unknown =
    typeof config === 'object' && config !== null && 'mutate' in config ? config.mutate : null;
  if (!isStringArray(mutate)) throw new Error('stryker.config.mjs has no "mutate" list.');
  return mutate;
};

// WHY: Stryker stops with an error when it finds no tests for the files it mutates, and until the
// first pure module converts to TypeScript there are none. Skipping only that case keeps Stryker
// strict once there is something to mutate.
const files = filesToMutate(await mutatePatterns(), process.cwd());

if (files.length === 0) {
  console.log('mutation: no pure TypeScript files to mutate yet.');
} else {
  const { status } = spawnSync('stryker', ['run', ...process.argv.slice(2)], {
    stdio: 'inherit',
    shell: true,
  });
  process.exitCode = status ?? 1;
}
