import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { shouldCheck } from '../../.claude/hooks/lib/turn-state.mjs';
import { envWithoutGit, runHook } from './hook-helpers.js';

test('checks when the files changed during the turn', () => {
  assert.equal(shouldCheck({ stopHookActive: false, before: 'a', after: 'b' }), true);
});

test('skips when nothing changed during the turn', () => {
  assert.equal(shouldCheck({ stopHookActive: false, before: 'a', after: 'a' }), false);
});

test('checks when the turn left no fingerprint', () => {
  assert.equal(shouldCheck({ stopHookActive: false, before: null, after: 'a' }), true);
});

test('never blocks twice in a row, so a failing check cannot loop', () => {
  assert.equal(shouldCheck({ stopHookActive: true, before: 'a', after: 'b' }), false);
});

const FAKE_CHECK = `import { existsSync } from 'node:fs';
if (existsSync('fail')) { console.error('fake check failed: lint'); process.exit(1); }
`;

const tempProject = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'hook-stop-'));
  const state = join(dir, '.state');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'scripts'));
  writeFileSync(join(dir, 'scripts', 'check.mjs'), FAKE_CHECK);
  writeFileSync(join(dir, '.gitignore'), '.state/\n');
  writeFileSync(join(dir, 'a.txt'), 'one\n');
  const git = (...args) =>
    execFileSync('git', args, { cwd: dir, stdio: 'ignore', env: envWithoutGit() });
  git('init', '-q');
  git('add', '.');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init');
  const env = { CLAUDE_PROJECT_DIR: dir, CLAUDE_HOOK_STATE_DIR: state };
  const input = { session_id: 'abc/../123', cwd: dir };
  return {
    dir,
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
