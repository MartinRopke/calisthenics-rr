import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { LADDERS, ladderOf, currentLevel, namesItsExercise } from '../../../src/exercises/index.ts';
import type { LevelChoice } from '../../../src/exercises/index.ts';

const PATH = LADDERS.pushup.defaultPath;
const LEVELS = LADDERS.pushup.paths[PATH].levels;
const stateAt = (level: LevelChoice) => ({ levels: { pushup: level } });

describe('levels', () => {
  it('reads the ladder of the chosen path', () => {
    assert.equal(ladderOf(stateAt({ path: PATH, idx: 0 }), 'pushup'), LEVELS);
  });

  it('falls back to the default path when the saved path no longer exists', () => {
    assert.equal(ladderOf(stateAt({ path: 'gone', idx: 0 }), 'pushup'), LEVELS);
  });

  it('stops at the last level when the index runs past the ladder', () => {
    assert.equal(currentLevel(stateAt({ path: PATH, idx: 99 }), 'pushup'), LEVELS.at(-1));
  });

  it('stops at the first level when the index is below zero', () => {
    assert.equal(currentLevel(stateAt({ path: PATH, idx: -1 }), 'pushup'), LEVELS[0]);
  });
});

describe('a level named after its exercise', () => {
  it('is one whose name is the exercise, in any case', () => {
    assert.equal(namesItsExercise('squat', 'squat'), true);
  });

  it('is not one with a name of its own', () => {
    assert.equal(namesItsExercise('pushup', 'Diamond push-up'), false);
  });
});
