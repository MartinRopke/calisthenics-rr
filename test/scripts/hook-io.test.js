import { test } from 'vitest';
import assert from 'node:assert/strict';
import { parseInput } from '../../.claude/hooks/lib/hook-io.ts';

test('keeps the fields the hooks read from the JSON Claude Code sends', () => {
  const raw = JSON.stringify({
    session_id: 'abc',
    cwd: '/repo',
    stop_hook_active: true,
    tool_input: { file_path: 'src/app.js', command: 'git status' },
  });
  assert.deepEqual(parseInput(raw), {
    sessionId: 'abc',
    cwd: '/repo',
    stopHookActive: true,
    filePath: 'src/app.js',
    command: 'git status',
  });
});

test('reads empty input as no fields', () => {
  assert.deepEqual(parseInput('  \n'), {
    sessionId: undefined,
    cwd: undefined,
    stopHookActive: false,
    filePath: undefined,
    command: undefined,
  });
});

test('drops fields of the wrong type instead of passing them on', () => {
  const raw = JSON.stringify({ session_id: 7, stop_hook_active: 'yes', tool_input: 'x' });
  assert.deepEqual(parseInput(raw), {
    sessionId: undefined,
    cwd: undefined,
    stopHookActive: false,
    filePath: undefined,
    command: undefined,
  });
});
