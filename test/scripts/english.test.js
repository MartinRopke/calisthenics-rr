import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPortuguese } from '../../scripts/checks/lib/english.mjs';
import { COMMIT_MESSAGE } from '../../scripts/checks/lib/prose.mjs';

const lines = (text, path = 'src/app.js') => findPortuguese(text, path).map((f) => f.line);

// WHY: accented letters are escaped so this file passes the check it tests.
test('an accented letter fails, but symbols such as the times sign pass', () => {
  const text = [
    '3 \u00d7 5 reps',
    "throw new Error('formato inv\u00e1lido');",
    'a\u00e7\u00e3o',
  ].join('\n');
  assert.deepEqual(lines(text), [2, 3]);
});

test('a common Portuguese word fails as a whole word, in any case', () => {
  const text = [
    'Fazer o treino de hoje',
    'Mais uma vez',
    'Paragraph about a parameter',
    'const nao = 1;',
  ].join('\n');
  assert.deepEqual(lines(text), [1, 2, 4]);
  assert.deepEqual(lines(text, 'src/workout/timer.ts'), [1, 2, 4]);
  assert.deepEqual(lines(text, 'src/workout/WorkoutScreen.tsx'), [1, 2, 4]);
});

test('proper names and file names on the allowlist pass', () => {
  const text = [
    'Martin updates "Plano de treino RR" in Claude Docs.',
    'History lives in data/treino.json and treino.bak.json.',
    "const KEY = 'treinoRR.v1';",
  ].join('\n');
  assert.deepEqual(lines(text), []);
  assert.deepEqual(lines('Plano de treino RR, e mais nada.'), [1]);
});

test('the scratch folder, the pt dictionary and the word list itself are excluded', () => {
  const text = 'Fazer o treino de hoje';
  assert.deepEqual(lines(text, '.scratch/notes/plan.md'), []);
  assert.deepEqual(lines(text, 'src/i18n/pt.ts'), []);
  assert.deepEqual(lines(text, 'src/locales/pt/app.json'), []);
  assert.deepEqual(lines(text, 'scripts/checks/lib/portuguese-words.mjs'), []);
  assert.deepEqual(lines(text, 'src/i18n/en.ts'), [1]);
  assert.deepEqual(lines(text, 'src/script.ts'), [1]);
});

test('a commit message is checked without its comment lines and diff', () => {
  const msg = [
    'Add the English check',
    '',
    'Fixes a treino bug.',
    '# Isso fica de fora',
    '# ------------------------ >8 ------------------------',
    '+ const treino = 1;',
  ].join('\n');
  assert.deepEqual(lines(msg, COMMIT_MESSAGE), [3]);
});
