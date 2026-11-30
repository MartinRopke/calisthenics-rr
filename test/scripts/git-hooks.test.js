import { test } from 'vitest';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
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

const Z = '0000000000000000000000000000000000000000';
const SHA = '1111111111111111111111111111111111111111';

const prePush = (repo, refs) =>
  spawnSync('sh', [join(root, '.githooks', 'pre-push'), 'origin', 'url'], {
    cwd: repo.dir,
    env: envWithoutGit(),
    input: refs,
    encoding: 'utf8',
  });

test('pre-push skips the checks when the push only deletes branches', (t) => {
  const repo = withTempRepo(t, 'rr-hooks-');
  const run = prePush(
    repo,
    `(delete) ${Z} refs/heads/a ${SHA}\n(delete) ${Z} refs/heads/b ${SHA}\n`
  );
  assert.equal(run.status, 0, run.stderr);
});

test('pre-push runs the checks when the push sends commits', (t) => {
  const repo = withTempRepo(t, 'rr-hooks-');
  const run = prePush(
    repo,
    `(delete) ${Z} refs/heads/a ${SHA}\nrefs/heads/b ${SHA} refs/heads/b ${Z}\n`
  );
  assert.notEqual(run.status, 0, 'the checks should run and fail in an empty repository');
});

test('pre-push runs only the visual comparison, which CI cannot run', () => {
  const hook = readFileSync(join(root, '.githooks', 'pre-push'), 'utf8');
  const commands = hook.split('\n').filter((line) => /^npm /.test(line));
  assert.deepEqual(commands, ['npm run -s test:visual || {']);
  const scripts = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts;
  assert.equal(scripts['test:visual'], 'vite build && playwright test visual.e2e.js');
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
    '.githooks/pre-push': '100755',
  });
});
