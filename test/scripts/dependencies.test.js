import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findUnallowedDependencies } from '../../scripts/checks/lib/dependencies.mjs';

test('passes when there are no runtime dependencies', () => {
  assert.deepEqual(findUnallowedDependencies({ devDependencies: { eslint: '9.0.0' } }, []), []);
});

test('reports each runtime dependency that is not on the allowlist', () => {
  const pkg = { dependencies: { express: '5.0.0', lodash: '4.0.0', archivo: '1.0.0' } };
  assert.deepEqual(findUnallowedDependencies(pkg, ['archivo']), ['express', 'lodash']);
});

test('ignores dev dependencies even when they are not on the allowlist', () => {
  const pkg = { dependencies: {}, devDependencies: { playwright: '1.0.0' } };
  assert.deepEqual(findUnallowedDependencies(pkg, []), []);
});

const root = fileURLToPath(new URL('../..', import.meta.url));

test('the check script passes on this repository', () => {
  const run = spawnSync(process.execPath, [join(root, 'scripts', 'checks', 'dependencies.mjs')], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
});
