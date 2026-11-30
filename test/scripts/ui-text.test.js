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

test('a sentence passed to any prop of a component fails', () => {
  const tsx = [
    'export const A = () => (',
    '  <div>',
    '    <Choice label="Leave workout" />',
    '    <Video videoKey="pushup.dia" query="Diamond push-up tutorial" />',
    '    <Head label="Rest" />',
    '  </div>',
    ');',
  ].join('\n');
  assert.deepEqual(lines(tsx), [3, 4, 5]);
});

test('a sentence picked inside a prop or a child expression fails', () => {
  const tsx = [
    'export const A = () => (',
    "  <Head label={done ? 'Workout complete' : words.next} />",
    "  <p>{busy && 'Saving'}</p>",
    '  <p>{`Set ${n}`}</p>',
    ');',
  ].join('\n');
  assert.deepEqual(lines(tsx), [2, 3, 4]);
});

test('class names, ids, keys, URLs, enum values and SVG attributes passed as props pass', () => {
  const tsx = [
    'export const A = () => (',
    '  <div className="btn ghost" id="restTime" key="Video">',
    '    <a href="https://www.youtube.com/watch?v=x" target="_blank" rel="noopener">{w.x}</a>',
    '    <Sheet ctx="home" kind="warm" className={on ? \'pathsel on\' : \'pathsel\'} />',
    '    <text textAnchor="middle" y="0" />',
    '    <path d="M16 2v4M8 2v4M3 10h18" />',
    '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" />',
    '    <Head label="" />',
    '    <img src="/icons/Logo.png" alt={w.logo} />',
    '  </div>',
    ');',
  ].join('\n');
  assert.deepEqual(lines(tsx), []);
});

test('a toast or a confirmation of the app shell written as a string fails', () => {
  const ts = [
    "toast('Workout saved');",
    'toast(en.progress.delete.done);',
    "dispatch({ type: 'toast', text: 'Backup copied' });",
    "dispatch({ type: 'sheet', sheet: { kind: 'confirm', ask: { kind: 'startOver' } } });",
    'toast(`Saved ${n} workouts`);',
    "window.confirm('Delete everything?');",
  ].join('\n');
  assert.deepEqual(lines(ts, 'src/app/shell.ts'), [1, 3, 5, 6]);
});

test('the app shell may use strings that are not shown', () => {
  const ts = [
    "dispatch({ type: 'tab', tab: 'today' });",
    "document.getElementById('app');",
    "throw new Error('index.html has no #app');",
    "sounds.play('chime');",
  ].join('\n');
  assert.deepEqual(lines(ts, 'src/app/main.tsx'), []);
  assert.deepEqual(lines(ts, 'src/app/shell.ts'), []);
});
