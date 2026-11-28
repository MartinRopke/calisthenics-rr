import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { shouldCheck } from '../../.claude/hooks/lib/turn-state.mjs';
import { runHook } from './hook-helpers.js';
import { withTempDir, withTempRepo } from './temp-repo.js';

test('checks when the files changed during the turn', () => {
  assert.equal(shouldCheck({ stopHookActive: false, before: 'a', after: 'b' }), true);
});

test('skips when nothing changed during the turn', () => {
  assert.equal(shouldCheck({ stopHookActive: false, before: 'a', after: 'a' }), false);
});

test('checks when the turn left no fingerprint', () => {
  assert.equal(shouldCheck({ stopHookActive: false, before: null, after: 'a' }), true);
});

test('checks when git could not fingerprint the tree at either end of the turn', () => {
  assert.equal(shouldCheck({ stopHookActive: false, before: null, after: null }), true);
});

test('never blocks twice in a row, so a failing check cannot loop', () => {
  assert.equal(shouldCheck({ stopHookActive: true, before: 'a', after: 'b' }), false);
});

const FAKE_CHECK = `import { existsSync } from 'node:fs';
if (existsSync('fail')) { console.error('fake check failed: lint'); process.exit(1); }
`;

const addFakeCheck = (dir) => {
  mkdirSync(join(dir, 'scripts'));
  writeFileSync(join(dir, 'scripts', 'check.mjs'), FAKE_CHECK);
  writeFileSync(join(dir, '.gitignore'), '.state/\n');
  writeFileSync(join(dir, 'a.txt'), 'one\n');
};

const hooksFor = (dir) => {
  const env = { CLAUDE_PROJECT_DIR: dir, CLAUDE_HOOK_STATE_DIR: join(dir, '.state') };
  const input = { session_id: 'abc/../123', cwd: dir };
  return {
    startTurn: () =>
      runHook('turn-start.mjs', { ...input, hook_event_name: 'UserPromptSubmit' }, env),
    stop: (active = false) =>
      runHook(
        'check-on-stop.mjs',
        { ...input, hook_event_name: 'Stop', stop_hook_active: active },
        env
      ),
  };
};

const tempProject = (t) => {
  const repo = withTempRepo(t, 'hook-stop-');
  addFakeCheck(repo.dir);
  repo.commitAll();
  return { dir: repo.dir, ...hooksFor(repo.dir) };
};

test('the Stop hook exits 0 without checking when the turn changed nothing', (t) => {
  const p = tempProject(t);
  writeFileSync(join(p.dir, 'fail'), '');
  assert.equal(p.startTurn().status, 0);
  assert.equal(p.stop().status, 0);
});

test('the Stop hook exits 2 with the check output when a changed tree fails', (t) => {
  const p = tempProject(t);
  writeFileSync(join(p.dir, 'fail'), '');
  p.startTurn();
  writeFileSync(join(p.dir, 'a.txt'), 'two\n');
  const result = p.stop();
  assert.equal(result.status, 2);
  assert.match(result.stderr, /check:fast/);
  assert.match(result.stderr, /fake check failed: lint/);
});

test('the Stop hook notices a second edit to a file that was already modified', (t) => {
  const p = tempProject(t);
  writeFileSync(join(p.dir, 'fail'), '');
  writeFileSync(join(p.dir, 'a.txt'), 'two\n');
  p.startTurn();
  writeFileSync(join(p.dir, 'a.txt'), 'three\n');
  assert.equal(p.stop().status, 2);
});

test('the Stop hook exits 0 when a changed tree passes the check', (t) => {
  const p = tempProject(t);
  p.startTurn();
  writeFileSync(join(p.dir, 'new.txt'), 'x\n');
  assert.equal(p.stop().status, 0);
});

test('the Stop hook lets Claude stop when it is already continuing from a block', (t) => {
  const p = tempProject(t);
  writeFileSync(join(p.dir, 'fail'), '');
  p.startTurn();
  writeFileSync(join(p.dir, 'a.txt'), 'two\n');
  assert.equal(p.stop(true).status, 0);
});

test('the Stop hook runs the check when git cannot fingerprint the tree', (t) => {
  const dir = withTempDir(t, 'hook-stop-');
  addFakeCheck(dir);
  writeFileSync(join(dir, 'fail'), '');
  const result = hooksFor(dir).stop();
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /fake check failed: lint/);
});
