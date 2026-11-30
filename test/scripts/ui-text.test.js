import { test } from 'vitest';
import assert from 'node:assert/strict';
import { findUiText } from '../../scripts/checks/lib/ui-text.ts';

const lines = (text, path = 'src/workout/WorkoutScreen.tsx') =>
  findUiText(text, path).map((f) => f.line);

test('text written between the tags of a component fails, with its line number', () => {
  const tsx = [
    'export const A = () => (',
    '  <div>',
    '    <p>Rest</p>',
    '    <p>{words.rest}</p>',
    '  </div>',
    ');',
  ].join('\n');
  assert.deepEqual(lines(tsx), [3]);
});

test('an accessible name, title or placeholder written as a string fails', () => {
  const tsx = [
    'export const A = () => (',
    '  <div>',
    '    <button aria-label="Leave workout">{words.x}</button>',
    "    <input title='Backup' placeholder={words.box} />",
    '    <img alt="Plank" src="a.png" />',
    '  </div>',
    ');',
  ].join('\n');
  assert.deepEqual(lines(tsx), [3, 4, 5]);
});

test('a string written as a child expression fails', () => {
  const tsx = ['export const A = () => (', "  <p>{'Workout complete'}</p>", ');'].join('\n');
  assert.deepEqual(lines(tsx), [2]);
});

test('class names, keys, symbols and whitespace pass', () => {
  const tsx = [
    'export const A = () => (',
    '  <div className="w-head" key="video" role="region">',
    '    <span> · </span>',
    "    {' '}",
    '    <i className="done"></i>',
    '  </div>',
    ');',
  ].join('\n');
  assert.deepEqual(lines(tsx), []);
});

test('the check reads only the components under src', () => {
  const tsx = 'export const A = () => <p>Rest</p>;';
  assert.deepEqual(lines(tsx, 'src/workout/workout.ts'), []);
  assert.deepEqual(lines(tsx, 'test/unit/workout/WorkoutScreen.test.tsx'), []);
  assert.deepEqual(lines(tsx, 'src/workout/Rest.tsx'), [1]);
});
