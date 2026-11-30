import { test } from 'vitest';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { envWithoutGit, withTempDir, withTempRepo } from './temp-repo.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const installer = join(root, 'scripts', 'install-hooks.ts');

test('the installer points git at the versioned hooks folder', (t) => {
  const repo = withTempRepo(t, 'rr-hooks-');
  const run = spawnSync('node', [installer], {
    cwd: repo.dir,
    env: envWithoutGit(),
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(repo.git('config', 'core.hooksPath').trim(), '.githooks');
});

test('the installer skips without failing where there is no git repository', (t) => {
  const dir = withTempDir(t, 'rr-hooks-');
  const env = envWithoutGit({ GIT_CEILING_DIRECTORIES: dir });
  const run = spawnSync('node', [installer], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /skip/i);
});

const runCommitMsg = (t, message) => {
  const file = join(withTempDir(t, 'rr-hooks-'), 'COMMIT_EDITMSG');
  writeFileSync(file, message);
  return spawnSync('sh', [join(root, '.githooks', 'commit-msg'), file], {
    cwd: root,
    env: envWithoutGit(),
    encoding: 'utf8',
  });
};

test('commit-msg accepts a plain English message', (t) => {
  const run = runCommitMsg(t, 'Add versioned git hooks\n\nThey run the same checks as CI.\n');
  assert.equal(run.status, 0, run.stderr);
});

test('commit-msg rejects a message with a dash between sentences', (t) => {
  const run = runCommitMsg(t, 'Add hooks \u2014 they run the checks\n');
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /COMMIT_EDITMSG:1 /);
});

test('commit-msg rejects a message that is not in English', (t) => {
  // WHY: escaped so this file passes the English check itself.
  const run = runCommitMsg(t, 'Corrige a s\u00e9rie\n');
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /COMMIT_EDITMSG:1 /);
});

test('commit-msg rejects a message that names an internal ticket', (t) => {
  const run = runCommitMsg(t, 'Add the tests\n\nCloses ticket 13.\n');
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /COMMIT_EDITMSG:3 internal reference/);
});

test('every hook is versioned as executable', () => {
  const index = execFileSync('git', ['ls-files', '-s', '.githooks'], {
    cwd: root,
    encoding: 'utf8',
  });
  const modes = Object.fromEntries(
    index
      .trim()
      .split('\n')
      .map((line) => [line.split('\t')[1], line.split(' ')[0]])
  );
  assert.deepEqual(modes, {
    '.githooks/commit-msg': '100755',
    '.githooks/pre-commit': '100755',
  });
});
