import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDashes } from '../../scripts/checks/lib/dashes.mjs';
import { COMMIT_MESSAGE } from '../../scripts/checks/lib/prose.mjs';

// WHY: the dash characters are escaped so this file passes the check it tests.
const EM = '\u2014';
const EN = '\u2013';

const lines = (text, path) => findDashes(text, path).map((f) => f.line);

test('an em dash or an en dash fails in any file, with its line number', () => {
  const text = ['ok line', `const a = 'x ${EM} y';`, `pages 1${EN}3`].join('\n');
  assert.deepEqual(lines(text, 'src/app.js'), [2, 3]);
  assert.deepEqual(lines(`{"a": "${EM}"}`, 'package.json'), [1]);
});

test('a spaced double hyphen fails in Markdown prose but not in code blocks or code spans', () => {
  const md = [
    'Run the tests -- then commit.',
    'Use `npm test -- --watch` here.',
    '```sh',
    'npm test -- --watch',
    '```',
    'A well-known flag is --verbose.',
  ].join('\n');
  assert.deepEqual(lines(md, 'docs/notes.md'), [1]);
});

test('a spaced double hyphen passes in code comments and config files', () => {
  const js = '// eslint-disable-next-line no-console -- WHY: a reason.';
  assert.deepEqual(lines(js, 'scripts/check.mjs'), []);
  assert.deepEqual(lines(js, 'src/app.js'), []);
  assert.deepEqual(lines('a -- b', '.gitignore'), []);
});

test('a spaced double hyphen fails in app texts: strings in src scripts and HTML text', () => {
  const js = [
    "const a = 'Rest -- then go';",
    'const b = "Rest -- then go";',
    'const c = `Rest -- then go`;',
    'const d = x -- y; // a -- b',
  ].join('\n');
  assert.deepEqual(lines(js, 'src/ui/views.js'), [1, 2, 3]);
  assert.deepEqual(lines(js, 'src/workout/timer.ts'), [1, 2, 3]);
  assert.deepEqual(lines(js, 'src/workout/WorkoutScreen.tsx'), [1, 2, 3]);
  assert.deepEqual(lines('<p>Rest -- then go</p>\n<!-- note -->', 'src/index.html'), [1]);
});

test('a commit message is prose, without its comment lines or the diff below the scissors', () => {
  const msg = [
    'Add the checks -- finally',
    '',
    '# Please enter the commit message -- lines here are ignored',
    '# ------------------------ >8 ------------------------',
    '+ a -- b',
    `- old ${EM} line`,
  ].join('\n');
  assert.deepEqual(lines(msg, COMMIT_MESSAGE), [1]);
  assert.deepEqual(lines(`Fix\n\nWhy ${EM} because`, COMMIT_MESSAGE), [3]);
});
