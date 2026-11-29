import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSynonyms, isScanned, parseAvoid, synonymFinder } from '../../scripts/lib/glossary.mjs';

const GLOSSARY = `# Glossary

- **Workout**: the one in progress.

  _Avoid_: training session, workout session.

- **Draft**: a workout saved in the browser.

- **Level**: one variation in a ladder.

  _Avoid_: Rung, tier
`;

test('reads each term with the synonyms on its Avoid line', () => {
  assert.deepEqual(parseAvoid(GLOSSARY), [
    { term: 'Workout', avoid: ['training session', 'workout session'] },
    { term: 'Level', avoid: ['rung', 'tier'] },
  ]);
});

const ENTRIES = parseAvoid(GLOSSARY);

test('reports each synonym with its line and the term to use, ignoring case', () => {
  const text = 'Start the day.\nThe Training Session ends.\nPick a rung.';
  assert.deepEqual(findSynonyms(text, ENTRIES), [
    { line: 2, word: 'Training Session', term: 'Workout' },
    { line: 3, word: 'rung', term: 'Level' },
  ]);
});

test('also matches the plural', () => {
  assert.deepEqual(
    findSynonyms('rungs and tiers', ENTRIES).map((f) => f.word),
    ['rungs', 'tiers']
  );
});

test('matches whole words only', () => {
  const text = 'frontier, tiered, rung_x, rung2';
  assert.deepEqual(findSynonyms(text, ENTRIES), []);
});

test('matches a phrase across any spacing, hyphen or underscore', () => {
  const text = 'a training  session, a workout-session, training_session';
  assert.deepEqual(
    findSynonyms(text, ENTRIES).map((f) => f.word),
    ['training  session', 'workout-session', 'training_session']
  );
});

test('scans code and docs but not the glossary, its own test or .scratch', () => {
  const paths = [
    'src/app.js',
    'src/workout/timer.ts',
    'src/workout/WorkoutScreen.tsx',
    'README.md',
    'GLOSSARY.md',
    'test/scripts/glossary.test.js',
    '.scratch/rearchitecture/spec.md',
  ];
  assert.deepEqual(paths.filter(isScanned), [
    'src/app.js',
    'src/workout/timer.ts',
    'src/workout/WorkoutScreen.tsx',
    'README.md',
  ]);
});

test('as a text check, gives each synonym as a finding and skips the files it does not scan', () => {
  const find = synonymFinder(ENTRIES);
  assert.deepEqual(find('ok\nPick a rung.', 'src/app.js'), [
    { line: 2, message: '"rung" is a synonym to avoid, use "Level" (GLOSSARY.md)' },
  ]);
  assert.deepEqual(find('Pick a rung.', 'GLOSSARY.md'), []);
});
