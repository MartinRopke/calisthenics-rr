import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const installer = join(root, 'scripts', 'install-hooks.mjs');

// WHY: inside a git hook, git exports GIT_DIR and GIT_INDEX_FILE, which would point the
// temporary repositories below at this one.
const cleanEnv = () =>
  Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));

const withTempDir = (fn) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'rr-hooks-')));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test('the installer points git at the versioned hooks folder', () => {
  withTempDir((dir) => {
    execFileSync('git', ['init', '-q'], { cwd: dir, env: cleanEnv() });
    const run = spawnSync('node', [installer], { cwd: dir, env: cleanEnv(), encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const hooksPath = execFileSync('git', ['config', 'core.hooksPath'], {
      cwd: dir,
      env: cleanEnv(),
      encoding: 'utf8',
    });
    assert.equal(hooksPath.trim(), '.githooks');
  });
});

test('the installer skips without failing where there is no git repository', () => {
  withTempDir((dir) => {
    const env = { ...cleanEnv(), GIT_CEILING_DIRECTORIES: dir };
    const run = spawnSync('node', [installer], { cwd: dir, env, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /skip/i);
  });
});

const runCommitMsg = (message) =>
  withTempDir((dir) => {
    const file = join(dir, 'COMMIT_EDITMSG');
    writeFileSync(file, message);
    return spawnSync('sh', [join(root, '.githooks', 'commit-msg'), file], {
      cwd: root,
      env: cleanEnv(),
      encoding: 'utf8',
    });
  });

test('commit-msg accepts a plain English message', () => {
  const run = runCommitMsg('Add versioned git hooks\n\nThey run the same checks as CI.\n');
  assert.equal(run.status, 0, run.stderr);
});

test('commit-msg rejects a message with a dash between sentences', () => {
  const run = runCommitMsg('Add hooks \u2014 they run the checks\n');
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /COMMIT_EDITMSG:1 /);
});

test('commit-msg rejects a message that is not in English', () => {
  // WHY: escaped so this file passes the English check itself.
  const run = runCommitMsg('Corrige a s\u00e9rie\n');
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /COMMIT_EDITMSG:1 /);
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
