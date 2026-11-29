import { test } from 'vitest';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { filesToMutate } from '../../scripts/lib/mutation.mjs';
import { withTempDir } from './temp-repo.js';

const MUTATE = ['src/**/*.ts', '!src/**/*.d.ts'];

test('lists the files the mutate globs match, leaving out the negated ones', (t) => {
  const dir = withTempDir(t);
  mkdirSync(join(dir, 'src', 'shared'), { recursive: true });
  writeFileSync(join(dir, 'src', 'shared', 'dates.ts'), '');
  writeFileSync(join(dir, 'src', 'env.d.ts'), '');
  writeFileSync(join(dir, 'src', 'app.js'), '');
  assert.deepEqual(filesToMutate(MUTATE, dir), ['src/shared/dates.ts']);
});

test('lists nothing while the app has no TypeScript', (t) => {
  const dir = withTempDir(t);
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'app.js'), '');
  assert.deepEqual(filesToMutate(MUTATE, dir), []);
});
